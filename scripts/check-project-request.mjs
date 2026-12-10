// Offline regression checks. No server, credentials, network, or real submissions.
// Usage: node scripts/check-project-request.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const cache = new Map();
const deliveries = [];
const deliveryConfigs = [];
const storedRequestId = "WEB-08.12.2026-01";
let deliveryFails = false;
let configurationAvailable = true;
let managerTopicAvailable = true;
const defaultConfig = { token: "offline-test-token", chatId: "offline-test-chat" };
const managerConfig = { token: "offline-test-token", chatId: "offline-test-service-chat", messageThreadId: 23 };

function load(relativePath) {
  const filename = path.join(root, relativePath);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const code = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const resolve = (id) => {
    // Persistence is covered against a real temporary SQLite DB by check-lead-records.mjs.
    if (id === "@/lib/lead-records") return { storeAcceptedLead: () => storedRequestId, markLeadDelivery() {} };
    if (id === "@/lib/project-request") return load("lib/project-request.ts");
    if (id === "@/lib/telegram-leads") return {
      getTelegramLeadConfig: () => configurationAvailable
        ? defaultConfig
        : { token: "", chatId: "" },
      getTelegramCallbackConfig: (specialist) => {
        assert.equal(specialist, "manager");
        return managerTopicAvailable && configurationAvailable ? managerConfig : null;
      },
      deliverTelegramLead: async (config, message) => {
        if (deliveryFails) throw new Error("Offline delivery failure");
        deliveryConfigs.push(config);
        deliveries.push(message);
      },
    };
    if (id.startsWith("@/lib/")) return load(`${id.slice(2)}.ts`);
    if (id === "next/server") return { NextResponse: { json: (body, init) => Response.json(body, init) } };
    if (id === "node:crypto") return require(id);
    throw new Error(`Unexpected import is blocked in offline tests: ${id}`);
  };
  new Function("require", "module", "exports", "process", "fetch", "console", code)(
    resolve, module, module.exports, { env: {} },
    async () => { throw new Error("Network is disabled in offline tests."); },
    { error() {} },
  );
  return module.exports;
}

const {
  PROJECT_TASK_MAX_LENGTH, PROJECT_CONTACT_MAX_LENGTH,
  validateProjectRequest, normalizeProjectPhone, normalizeTelegramContact, normalizeProjectChatContact,
  normalizeProjectEmail, normalizeProjectMessengerPhone, buildProjectRequestMessage,
} = load("lib/project-request.ts");
const { LAUNCH_CONCEPTS, getLaunchScope, buildLaunchBrief } = load("lib/launch-concepts.ts");
const { PROJECT_REGISTER_MAX, PROJECT_EQUIPMENT, PROJECT_SCOPE_WORKS, PROJECT_CAPABILITIES } = load("lib/project-scope.ts");
const { POST } = load("app/api/project-request/route.ts");
const validRequest = { projectStage: "new", contactMethod: "phone", contact: "+7 (999) 123-45-67", personalDataConsent: true, personalDataConsentVersion: load("lib/privacy-config.ts").PERSONAL_DATA_CONSENT_VERSION };
const questionnaire = {
  ...validRequest,
  contactMethod: "email",
  contact: "sales@example.ru",
  projectSelection: {
    conceptId: "quick-service", registers: 2, waiterStations: 3, receiptPrinters: 4, labelPrinters: 1, kitchenScreens: 0,
    selectedWorkIds: ["equipment", "rkeeper"], selectedCapabilityIds: [],
  },
};
let requestNumber = 0;
const post = (body) => POST(new Request("http://localhost/api/project-request", {
  method: "POST", headers: { "content-type": "application/json", "x-real-ip": `project-test-${++requestNumber}` }, body: JSON.stringify(body),
}));
const dataFrom = (body) => {
  const result = validateProjectRequest(body);
  assert.equal(result.ok, true);
  assert.equal(result.honeypot, false);
  return result.data;
};
const rejectsField = (body, field) => {
  const result = validateProjectRequest(body);
  assert.equal(result.ok, false);
  assert.equal(result.field, field);
};

test("missing and blank tasks are optional; messages distinguish unspecified tasks", () => {
  for (const body of [validRequest, { ...validRequest, task: "" }, { ...validRequest, task: " \n\t " }]) {
    const data = dataFrom(body);
    assert.equal(data.task, "");
    assert.equal(data.contact, "+79991234567");
    assert.match(buildProjectRequestMessage(data, "TEST"), /Не указана — уточнить при связи\./);
  }
  assert.equal(dataFrom({ ...validRequest, task: "  Нужна касса  " }).task, "Нужна касса");
  assert.equal(dataFrom({ ...validRequest, projectStage: "existing" }).projectStage, "existing");
});

test("task limits accept the boundary and reject oversized or non-text input", () => {
  assert.equal(dataFrom({ ...validRequest, task: "я".repeat(PROJECT_TASK_MAX_LENGTH) }).task.length, PROJECT_TASK_MAX_LENGTH);
  for (const task of [null, {}, [], 42, false, "я".repeat(PROJECT_TASK_MAX_LENGTH + 1)]) {
    rejectsField({ ...validRequest, task }, "task");
  }
});

test("phone normalization accepts supported Russian formats and rejects malformed contacts", () => {
  for (const phone of ["+7 (999) 123-45-67", "89991234567", "9991234567", " 7 999 123 45 67 "]) {
    assert.equal(normalizeProjectPhone(phone), "+79991234567");
    assert.equal(dataFrom({ ...validRequest, contact: phone }).contact, "+79991234567");
  }
  assert.equal(normalizeProjectPhone("8 (495) 123-45-67"), "+74951234567");
  for (const phone of ["", "123", "+15551234567", "899912345678", "89991234567<script>", "9".repeat(PROJECT_CONTACT_MAX_LENGTH + 1)]) {
    assert.equal(normalizeProjectPhone(phone), null);
    rejectsField({ ...validRequest, contact: phone }, "contact");
  }
  for (const contact of [null, 89991234567, {}]) rejectsField({ ...validRequest, contact }, "contact");
});

test("Telegram usernames and profile links normalize; invite links and foreign hosts fail", () => {
  for (const contact of ["test_user", "@test_user", "https://t.me/test_user", "t.me/test_user/"]) {
    assert.equal(normalizeTelegramContact(contact), "@test_user");
    assert.equal(dataFrom({ ...validRequest, contactMethod: "telegram", contact }).contact, "@test_user");
  }
  for (const contact of ["@abcd", "@1test_user", "https://example.com/test_user", "https://t.me/+invite", "https://t.me/test_user/12", "https://t.me/test_user?start=abc", "@" + "a".repeat(33)]) {
    assert.equal(normalizeTelegramContact(contact), null);
    rejectsField({ ...validRequest, contactMethod: "telegram", contact }, "contact");
  }
});

test("a preferred chat is carried to the manager and cannot contain control characters", () => {
  const contact = "MAX: +7 999 123-45-67";
  assert.equal(normalizeProjectChatContact(`  ${contact}  `), contact);
  const data = dataFrom({ ...validRequest, contactMethod: "chat", contact });
  assert.equal(data.contactMethod, "chat");
  assert.match(buildProjectRequestMessage(data, "CHAT-TEST"), /Удобный чат — MAX: \+7 999 123-45-67/);
  for (const invalid of ["", "abcd", "чат\n@user", "x".repeat(PROJECT_CONTACT_MAX_LENGTH + 1)]) {
    rejectsField({ ...validRequest, contactMethod: "chat", contact: invalid }, "contact");
  }
  const escaped = dataFrom({ ...validRequest, contactMethod: "chat", contact: "чат: <test&name>" });
  assert.match(buildProjectRequestMessage(escaped, "CHAT-TEST"), /чат: &lt;test&amp;name&gt;/);
});

test("email and messenger phone contacts normalize for use by the manager", () => {
  assert.equal(normalizeProjectEmail("  Sales+site@EXAMPLE.RU  "), "Sales+site@example.ru");
  for (const contact of ["", "sales", "a@b", "a..b@example.ru", "a@-example.ru", "a@example..ru", "a\n@example.ru", "a@b@c.ru"]) {
    assert.equal(normalizeProjectEmail(contact), null);
    rejectsField({ ...validRequest, contactMethod: "email", contact }, "contact");
  }
  for (const contactMethod of ["whatsapp", "max"]) {
    for (const contact of ["8 999 123-45-67", "+7 (999) 123-45-67"]) {
      assert.equal(normalizeProjectMessengerPhone(contact), "+79991234567");
      assert.equal(dataFrom({ ...validRequest, contactMethod, contact }).contact, "+79991234567");
    }
    assert.equal(normalizeProjectMessengerPhone("+44 20 7946 0123"), "+442079460123");
    for (const contact of ["", "+01234567891", "++79991234567", "999\n1234567", "+7 (999) 12-34-56", "@test_user", "https://example.ru/contact"]) {
      assert.equal(normalizeProjectMessengerPhone(contact), null);
      rejectsField({ ...validRequest, contactMethod, contact }, "contact");
    }
  }
});

test("every launch concept produces a complete brief that fits the existing request contract", () => {
  assert.equal(new Set(LAUNCH_CONCEPTS.map(({ id }) => id)).size, LAUNCH_CONCEPTS.length);
  for (const concept of LAUNCH_CONCEPTS) {
    assert.equal(getLaunchScope(concept).length, 6);
    const brief = buildLaunchBrief(concept);
    assert.ok(brief.includes(concept.label));
    assert.ok(brief.length < PROJECT_TASK_MAX_LENGTH - 600, "space remains for client notes");
    const data = dataFrom({ ...validRequest, task: `${brief}\n\nОткрытие в ноябре.` });
    const message = buildProjectRequestMessage(data, "LAUNCH-TEST");
    assert.ok(message.includes(concept.label));
    assert.ok(message.includes("Пусконаладка") || message.includes("пусконаладка"));
    assert.ok(message.includes("Открытие в ноябре."));
  }
});

test("launch requests with a preferred chat reach only the offline delivery stub", async () => {
  const task = buildLaunchBrief(LAUNCH_CONCEPTS[1]);
  const response = await post({ ...validRequest, contactMethod: "chat", contact: "MAX: +7 999 123-45-67", task });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
  assert.match(deliveries.at(-1), /Кафе \/ кофейня/);
  assert.match(deliveries.at(-1), /Удобный чат/);
});

test("malformed payloads, missing stage or method, and non-explicit consent fail", () => {
  for (const body of [null, [], "request", 42]) assert.equal(validateProjectRequest(body).ok, false);
  for (const projectStage of [undefined, "", "other", 1]) rejectsField({ ...validRequest, projectStage }, "projectStage");
  for (const contactMethod of [undefined, "", "fax", "__proto__"]) rejectsField({ ...validRequest, contactMethod }, "contactMethod");
  for (const personalDataConsent of [undefined, false, "true", 1]) rejectsField({ ...validRequest, personalDataConsent }, "personalDataConsent");
  rejectsField({ ...validRequest, website: {} }, "website");
});

test("messages escape user text and identifiers without losing the selected stage or contact", () => {
  const data = dataFrom({ ...validRequest, projectStage: "existing", contactMethod: "telegram", contact: "@test_user", task: '</b><a href="x">Касса & склад</a>' });
  const message = buildProjectRequestMessage(data, "TEST<&>");
  assert.match(message, /&lt;\/b&gt;&lt;a href="x"&gt;Касса &amp; склад&lt;\/a&gt;/);
  assert.match(message, /TEST&lt;&amp;&gt;/);
  assert.match(message, /Действующее предприятие/);
  assert.match(message, /Telegram — @test_user/);
  assert.doesNotMatch(message, /<a href=/);
});

test("the route accepts optional-task requests and confirms only stubbed successful delivery", async () => {
  const count = deliveries.length;
  const response = await post(validRequest);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.ok, true);
  assert.equal(result.requestId, storedRequestId);
  assert.equal(deliveries.length, count + 1);
  assert.equal(deliveryConfigs.at(-1).chatId, defaultConfig.chatId);
  assert.equal(deliveryConfigs.at(-1).messageThreadId, undefined);
  assert.match(deliveries.at(-1), /Не указана — уточнить при связи/);
  assert.match(deliveries.at(-1), /\+79991234567/);
  assert.match(deliveries.at(-1), /Новый проект \/ открытие/);
  assert.ok(deliveries.at(-1).includes(storedRequestId));
});

test("the automation questionnaire sends chosen services and contact to the manager without prices", async () => {
  for (const [contactMethod, contact, expectedContact] of [
    ["email", "Sales@EXAMPLE.RU", /Email — Sales@example\.ru/],
    ["telegram", "https://t.me/test_user", /Telegram — @test_user/],
    ["whatsapp", "+7 (999) 123-45-67", /WhatsApp — \+79991234567/],
    ["max", "8 (999) 123-45-67", /MAX — \+79991234567/],
  ]) {
    const body = {
      ...questionnaire,
      contactMethod, contact,
      ...(contactMethod === "email" ? { task: "Доставка & <самовывоз>" } : {}),
      projectSelection: { ...questionnaire.projectSelection, total: 1234, formattedTotal: "1 234 ₽", concept: { label: "Forged format" } },
    };
    assert.deepEqual(dataFrom(body).projectSelection, { ...questionnaire.projectSelection, selectedWorkIds: ["rkeeper", "equipment"] });
    const count = deliveries.length;
    const response = await post(body);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).requestId, storedRequestId);
    assert.equal(deliveries.length, count + 1);
    assert.deepEqual(deliveryConfigs.at(-1), managerConfig);
    const message = deliveries.at(-1);
    assert.match(message, /Анкета автоматизации/);
    assert.match(message, /Формат:<\/b> Фастфуд \/ столовая/);
    assert.match(message, /Оборудование:<\/b>/);
    for (const { id, label } of PROJECT_EQUIPMENT) assert.ok(message.includes(`• ${label}: ${questionnaire.projectSelection[id]} шт.`));
    assert.match(message, /Работы:<\/b>\n• r_keeper\n• Оборудование/);
    assert.doesNotMatch(message, /Дополнительные возможности|Схема автоматизации|Настройка кассовых мест|Кухня и выдача/);
    assert.match(message, expectedContact);
    assert.doesNotMatch(message, /₽|Складской учёт|Forged format|\b1234\b|Итого/);
    if (contactMethod === "email") assert.match(message, /Доставка &amp; &lt;самовывоз&gt;/);
    else assert.doesNotMatch(message, /Задача клиента/);
  }
});

test("a questionnaire at the register limit delivers the actual count from the comment", async () => {
  const task = "Фактически нужно 24 рабочих места.";
  const response = await post({
    ...questionnaire,
    projectSelection: { ...questionnaire.projectSelection, registers: PROJECT_REGISTER_MAX },
    task,
  });
  assert.equal(response.status, 200);
  const message = deliveries.at(-1);
  assert.match(message, /• Кассовые станции: 20 шт\./);
  assert.ok(message.includes(task));
});

test("every subset of six services reaches the manager exactly as chosen, with no forced base work", async () => {
  const expectedCatalogue = [
    ["rkeeper", "r_keeper"], ["equipment", "Оборудование"], ["dictionaries", "Первоначальное заполнение словарей"],
    ["training", "Обучение сотрудников"], ["network", "Локальная сеть"], ["fiscal", "ККТ"],
  ];
  assert.deepEqual(PROJECT_SCOPE_WORKS.map(({ id, title }) => [id, title]), expectedCatalogue);
  for (let mask = 0; mask < 64; mask += 1) {
    const chosen = expectedCatalogue.filter((_, index) => mask & (1 << index));
    const selectedWorkIds = chosen.map(([id]) => id).reverse();
    const body = {
      ...questionnaire,
      projectSelection: {
        ...questionnaire.projectSelection, selectedWorkIds,
        works: [{ id: "rkeeper", title: "Forged service" }], total: 7,
      },
    };
    const data = dataFrom(body);
    assert.deepEqual(data.projectSelection.selectedWorkIds, chosen.map(([id]) => id), `subset ${mask}`);
    const before = deliveries.length;
    const response = await post(body);
    assert.equal(response.status, 200, `subset ${mask}`);
    assert.equal(deliveries.length, before + 1);
    assert.deepEqual(deliveryConfigs.at(-1), managerConfig);
    const message = deliveries.at(-1);
    const workSection = message.split("<b>Работы:</b>\n")[1].split("\n\n")[0];
    assert.equal(workSection, chosen.length
      ? chosen.map(([, title]) => `• ${title}`).join("\n")
      : "Не выбраны — уточнить при обсуждении проекта.");
    for (const { id, label } of PROJECT_EQUIPMENT) assert.ok(message.includes(`• ${label}: ${questionnaire.projectSelection[id]} шт.`));
    assert.doesNotMatch(message, /Схема автоматизации|Настройка кассовых мест|Кухня и выдача|Складской учёт|Стандартная интеграция|Пусконаладка и обучение|Forged service|₽|Дополнительные возможности/);
  }
});

test("all additional capability subsets reach the manager without changing six services or equipment", async () => {
  const base = {
    ...questionnaire.projectSelection,
    selectedWorkIds: PROJECT_SCOPE_WORKS.map(({ id }) => id),
  };
  for (let mask = 0; mask < 2 ** PROJECT_CAPABILITIES.length; mask += 1) {
    const expected = PROJECT_CAPABILITIES.filter((_, index) => mask & (1 << index));
    const selectedCapabilityIds = expected.map(({ id }) => id).reverse();
    const body = {
      ...questionnaire,
      projectSelection: {
        ...base, selectedCapabilityIds,
        capabilities: [{ id: "egais", title: "Forged capability", price: 1 }], total: 7,
      },
    };
    const selection = dataFrom(body).projectSelection;
    assert.deepEqual(selection.selectedWorkIds, base.selectedWorkIds);
    assert.deepEqual(selection.selectedCapabilityIds, expected.map(({ id }) => id));
    for (const { id } of PROJECT_EQUIPMENT) assert.equal(selection[id], base[id]);
    const before = deliveries.length;
    const response = await post(body);
    assert.equal(response.status, 200, `capability subset ${mask}`);
    assert.equal(deliveries.length, before + 1);
    assert.deepEqual(deliveryConfigs.at(-1), managerConfig);
    const message = deliveries.at(-1);
    const workSection = message.split("<b>Работы:</b>\n")[1].split("\n\n")[0];
    assert.equal(workSection, PROJECT_SCOPE_WORKS.map(({ title }) => `• ${title}`).join("\n"));
    for (const { id, label } of PROJECT_EQUIPMENT) assert.ok(message.includes(`• ${label}: ${base[id]} шт.`));
    if (expected.length) {
      const extraSection = message.split("<b>Дополнительные возможности:</b>\n")[1].split("\n\n")[0];
      assert.equal(extraSection, expected.map(({ title }) => `• ${title}`).join("\n"));
    } else assert.doesNotMatch(message, /Дополнительные возможности/);
    assert.doesNotMatch(message, /Forged capability|₽|Схема автоматизации|Настройка кассовых мест/);
    const removed = dataFrom({ ...questionnaire, projectSelection: { ...selection, selectedCapabilityIds: [] } });
    assert.deepEqual(removed.projectSelection, base, "removing extras preserves all six services and equipment");
    assert.doesNotMatch(buildProjectRequestMessage(removed, "REMOVED-EXTRAS"), /Дополнительные возможности/);
  }
});

test("unknown, duplicate and malformed capabilities fail before delivery while absent or empty is valid", async () => {
  const before = deliveries.length;
  for (const selectedCapabilityIds of [["unknown"], ["egais", "egais"], [1], [{ id: "egais" }], Array(100).fill("egais"), null, "egais", {}]) {
    const body = { ...questionnaire, projectSelection: { ...questionnaire.projectSelection, selectedCapabilityIds } };
    rejectsField(body, "projectSelection");
    const response = await post(body);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).field, "projectSelection");
  }
  assert.equal(deliveries.length, before);
  for (const selectedCapabilityIds of [undefined, []]) {
    const body = { ...questionnaire, projectSelection: { ...questionnaire.projectSelection, selectedCapabilityIds } };
    assert.deepEqual(dataFrom(body).projectSelection.selectedCapabilityIds, []);
  }
});

test("all-zero and maximum equipment questionnaires reach the manager with every quantity intact", async () => {
  for (const boundary of ["min", "max"]) {
    const quantities = Object.fromEntries(PROJECT_EQUIPMENT.map((item) => [item.id, item[boundary]]));
    const body = { ...questionnaire, projectSelection: { ...questionnaire.projectSelection, ...quantities } };
    const before = deliveries.length;
    const response = await post(body);
    assert.equal(response.status, 200);
    assert.equal(deliveries.length, before + 1);
    assert.deepEqual(deliveryConfigs.at(-1), managerConfig);
    for (const { id, label } of PROJECT_EQUIPMENT) {
      assert.equal(dataFrom(body).projectSelection[id], quantities[id]);
      assert.ok(deliveries.at(-1).includes(`• ${label}: ${quantities[id]} шт.`));
    }
  }
});

test("old questionnaires omit new equipment safely while explicit invalid counts fail before delivery", async () => {
  const legacy = { ...questionnaire, projectSelection: { conceptId: "cafe", registers: 2, selectedWorkIds: [] } };
  const normalized = dataFrom(legacy).projectSelection;
  assert.deepEqual([normalized.waiterStations, normalized.receiptPrinters, normalized.labelPrinters, normalized.kitchenScreens], [0, 0, 0, 0]);
  const response = await post(legacy);
  assert.equal(response.status, 200);
  for (const { id, label } of PROJECT_EQUIPMENT.filter(({ id }) => id !== "registers")) {
    assert.ok(deliveries.at(-1).includes(`• ${label}: 0 шт.`));
    assert.equal(normalized[id], 0);
  }
  const before = deliveries.length;
  for (const { id, max } of PROJECT_EQUIPMENT) {
    for (const quantity of [-1, max + 1, 1.5, "2", null, false, {}, []]) {
      const body = { ...questionnaire, projectSelection: { ...questionnaire.projectSelection, [id]: quantity } };
      rejectsField(body, "projectSelection");
      const rejected = await post(body);
      assert.equal(rejected.status, 400);
      assert.equal((await rejected.json()).field, "projectSelection");
    }
  }
  assert.equal(deliveries.length, before);
});

test("invalid questionnaire selections and missing manager routing never reach delivery", async () => {
  const before = deliveries.length;
  for (const projectSelection of [
    null,
    { ...questionnaire.projectSelection, conceptId: "invalid" },
    { ...questionnaire.projectSelection, registers: PROJECT_REGISTER_MAX + 1 },
    ...[undefined, null, "rkeeper", {}, ["unknown"], ["rkeeper", "rkeeper"], ["__proto__"], [1], Array(7).fill("equipment")].map((selectedWorkIds) => ({ ...questionnaire.projectSelection, selectedWorkIds })),
    ...["design", "pos", "kitchen", "stock", "integration", "handover"].map((id) => ({ ...questionnaire.projectSelection, selectedWorkIds: [id] })),
    { ...questionnaire.projectSelection, selectedCapabilityIds: ["unknown"] },
  ]) {
    const response = await post({ ...questionnaire, projectSelection });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).field, "projectSelection");
  }
  managerTopicAvailable = false;
  try {
    assert.equal((await post(questionnaire)).status, 503);
  } finally { managerTopicAvailable = true; }
  assert.equal(deliveries.length, before);
});

test("invalid requests and honeypot requests never reach delivery", async () => {
  const count = deliveries.length;
  for (const body of [null, { ...validRequest, task: {} }, { ...validRequest, task: "x".repeat(PROJECT_TASK_MAX_LENGTH + 1) }, { ...validRequest, contact: "123" }, { ...validRequest, personalDataConsent: false }]) {
    assert.equal((await post(body)).status, 400);
  }
  const honeypot = await post({ website: "bot" });
  assert.equal(honeypot.status, 200);
  assert.equal((await honeypot.json()).ok, true);
  assert.equal(deliveries.length, count);
});

test("missing configuration and delivery failure cannot produce a false success", async () => {
  const count = deliveries.length;
  configurationAvailable = false;
  try {
    const response = await post(validRequest);
    assert.equal(response.status, 503);
    assert.equal((await response.json()).ok, undefined);
  } finally { configurationAvailable = true; }
  deliveryFails = true;
  try {
    const response = await post(validRequest);
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /Не удалось отправить/);
  } finally { deliveryFails = false; }
  assert.equal(deliveries.length, count);
});
