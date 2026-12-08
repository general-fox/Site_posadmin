import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CallbackSpecialist } from "@/lib/callback-specialist";

function parseLocalBotEnv(path: string): Record<string, string> {
  try {
    return Object.fromEntries(
      readFileSync(path, "utf8")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#"))
        .map((line) => {
          const separator = line.indexOf("=");
          if (separator < 1) return ["", ""];
          return [
            line.slice(0, separator).trim(),
            line.slice(separator + 1).trim().replace(/^['"]|['"]$/g, ""),
          ];
        })
        .filter(([key]) => key),
    );
  } catch {
    return {};
  }
}

function parseMessageThreadId(topic: string): number | null {
  const messageThreadId = Number(topic);
  return /^[1-9]\d*$/.test(topic) && Number.isSafeInteger(messageThreadId) ? messageThreadId : null;
}

/** Project requests and callbacks that share the standard admin destination. */
export function getTelegramLeadConfig() {
  let token = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN;
  let chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  let topic = process.env.TELEGRAM_ADMIN_TOPIC_ID?.trim();

  if (!chatId) {
    if (topic) return null;
    chatId = process.env.ADMIN_CHAT_ID?.trim();
    topic = process.env.ADMIN_TOPIC_ID?.trim();
  }
  if (!chatId && topic) return null;

  if (!token || !chatId) {
    const localBotEnv = parseLocalBotEnv(join(process.cwd(), "bot", ".env"));
    token ||= localBotEnv.BOT_TOKEN;
    if (!chatId) {
      chatId = localBotEnv.ADMIN_CHAT_ID?.trim();
      topic = localBotEnv.ADMIN_TOPIC_ID?.trim();
    }
  }

  if (!topic) return { token, chatId };
  const messageThreadId = parseMessageThreadId(topic);
  return chatId && messageThreadId !== null ? { token, chatId, messageThreadId } : null;
}

/** Never send a callback to a different destination if its topic is misconfigured. */
export function getTelegramCallbackConfig(specialist: CallbackSpecialist) {
  const serviceChatSetting = process.env.TELEGRAM_SERVICE_CHAT_ID;
  if (!serviceChatSetting) return getTelegramLeadConfig();

  const chatId = serviceChatSetting.trim();
  const topicSetting = specialist === "technical"
    ? process.env.TELEGRAM_RKEEPER_TOPIC_ID
    : process.env.TELEGRAM_MANAGER_TOPIC_ID;
  const messageThreadId = parseMessageThreadId(topicSetting?.trim() ?? "");
  if (!chatId || messageThreadId === null) return null;

  let token = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN;
  if (!token) {
    token = parseLocalBotEnv(join(process.cwd(), "bot", ".env")).BOT_TOKEN;
  }
  return { token, chatId, messageThreadId };
}

export async function deliverTelegramLead(
  config: { token: string; chatId: string; messageThreadId?: number },
  message: string,
) {
  const response = await fetch(`https://api.telegram.org/bot${config.token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: config.chatId,
      ...(config.messageThreadId === undefined ? {} : { message_thread_id: config.messageThreadId }),
      text: message,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const result: unknown = await response.json().catch(() => null);

  if (!response.ok || typeof result !== "object" || result === null || !("ok" in result) || result.ok !== true) {
    // Never propagate the bot URL, Telegram response or user details into logs.
    throw new Error("Telegram delivery failed");
  }
}
