import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { buildProjectRequestMessage, validateProjectRequest } from "@/lib/project-request";
import { deliverTelegramLead, getTelegramCallbackConfig, getTelegramLeadConfig } from "@/lib/telegram-leads";
import { markLeadDelivery, storeAcceptedLead, type LeadDeliveryFailure } from "@/lib/lead-records";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 16 * 1024;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const MAX_RATE_LIMIT_CLIENTS = 10_000;
const requestsByIp = new Map<string, number[]>();

function clearExpiredRateLimits(now: number) {
  for (const [ip, timestamps] of requestsByIp) {
    if (now - timestamps[timestamps.length - 1] >= RATE_LIMIT_WINDOW_MS) requestsByIp.delete(ip);
  }
}
const rateLimitCleanup = setInterval(() => clearExpiredRateLimits(Date.now()), 60_000);
rateLimitCleanup.unref?.();

function isRateLimited(ip: string) {
  const now = Date.now();
  clearExpiredRateLimits(now);
  if (requestsByIp.size >= MAX_RATE_LIMIT_CLIENTS && !requestsByIp.has(ip)) {
    // Keep memory bounded even when many unique addresses hit one instance.
    return true;
  }

  const recent = (requestsByIp.get(ip) || []).filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestsByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  requestsByIp.set(ip, recent);
  return false;
}

function recordDeliveryResult(requestId: string, result: "sent" | LeadDeliveryFailure) {
  try { markLeadDelivery(requestId, result); }
  catch { console.error("Project request delivery state persistence failed."); }
}

class PayloadTooLargeError extends Error {}

async function readBody(request: Request): Promise<unknown> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && Number(declaredLength) > MAX_BODY_BYTES) {
    throw new PayloadTooLargeError();
  }
  if (!request.body) throw new Error("Missing request body");

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let length = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new PayloadTooLargeError();
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text) as unknown;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip") || "local").slice(0, 128);

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Слишком много запросов. Попробуйте немного позже." },
      { status: 429, headers: { "Retry-After": String(RATE_LIMIT_WINDOW_MS / 1000) } },
    );
  }

  let body: unknown;
  try {
    body = await readBody(request);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof PayloadTooLargeError ? "Заявка слишком большая. Сократите описание." : "Некорректные данные заявки." },
      { status: error instanceof PayloadTooLargeError ? 413 : 400 },
    );
  }

  const validation = validateProjectRequest(body);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error, field: validation.field }, { status: 400 });
  }

  if (validation.honeypot) {
    const requestId = `PRJ-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`;
    return NextResponse.json({ ok: true, requestId });
  }

  const { projectStage, task, contactMethod, contact, projectSelection } = validation.data;
  let requestId: string;
  try {
    requestId = storeAcceptedLead({
      source: projectSelection ? "automation-questionnaire" : "project-request",
      payload: { projectStage, task, contactMethod, contact, ...(projectSelection ? { projectSelection } : {}) },
    });
  } catch {
    console.error("Project request primary record persistence failed.");
    return NextResponse.json({ error: "Не удалось сохранить заявку. Попробуйте позже." }, { status: 503 });
  }

  const telegramConfig = validation.data.projectSelection
    ? getTelegramCallbackConfig("manager")
    : getTelegramLeadConfig();
  if (!telegramConfig?.token || !telegramConfig.chatId) {
    recordDeliveryResult(requestId, "telegram_configuration_missing");
    console.error("Telegram project request configuration is missing.");
    return NextResponse.json({ error: "Сервис временно недоступен. Попробуйте позже." }, { status: 503 });
  }

  try {
    const { token, chatId } = telegramConfig;
    const messageThreadId = "messageThreadId" in telegramConfig && typeof telegramConfig.messageThreadId === "number"
      ? telegramConfig.messageThreadId
      : undefined;
    await deliverTelegramLead(
      { token, chatId, messageThreadId },
      buildProjectRequestMessage(validation.data, requestId),
    );
  } catch {
    recordDeliveryResult(requestId, "telegram_delivery_failed");
    // Fetch exceptions can include the token-bearing URL: log only a fixed label.
    console.error("Telegram project request delivery failed.");
    return NextResponse.json({ error: "Не удалось отправить заявку. Попробуйте ещё раз." }, { status: 502 });
  }

  // A successful delivery must not be repeated because its audit update failed.
  recordDeliveryResult(requestId, "sent");

  return NextResponse.json({ ok: true, requestId });
}
