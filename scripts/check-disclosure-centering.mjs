// Usage: node scripts/check-disclosure-centering.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = ts.transpileModule(readFileSync(new URL("../lib/scroll-to-panel.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture({ summaryTop = 600, bodyTop = 668, bodyBottom = 1040, reduced = false,
  barTop, viewportTop = 0, viewportHeight = 900, remaining = 3000, anchoring = "",
} = {}) {
  const bounds = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom, height: bottom - top }) });
  const preference = Object.assign(new EventTarget(), { matches: reduced });
  const written = [];
  const window = Object.assign(new EventTarget(), {
    innerWidth: 390, innerHeight: 900, scrollY: 1000, visualViewport: { offsetTop: viewportTop, height: viewportHeight },
    matchMedia: () => preference,
    scrollTo({ top }) { this.scrollY = top; written.push(top); this.dispatchEvent(new Event("scroll")); },
  });
  const layout = { shift: 0 };
  const documentBounds = (top, bottom) => ({ getBoundingClientRect: () => {
    const offset = window.scrollY - 1000 + layout.shift;
    return { top: top - offset, bottom: bottom - offset, height: bottom - top };
  } });
  const inlineStyles = new Map(anchoring ? [["overflow-anchor", { value: anchoring, priority: "important" }]] : []);
  const style = {
    getPropertyValue: name => inlineStyles.get(name)?.value ?? "",
    getPropertyPriority: name => inlineStyles.get(name)?.priority ?? "",
    setProperty: (name, value, priority = "") => inlineStyles.set(name, { value, priority }),
    removeProperty: name => inlineStyles.delete(name),
  };
  const document = {
    documentElement: { scrollHeight: 1900 + remaining, style },
    querySelector: selector => selector === ".site-header" ? bounds(0, 80) : barTop == null ? null : bounds(barTop, 890),
  };
  const details = { open: true, isConnected: true, closest: selector => selector.startsWith("#pricing") && barTop != null,
    querySelector: () => documentBounds(summaryTop, bodyTop) };
  const body = documentBounds(bodyTop, bodyBottom);
  const frames = new Map();
  let id = 0;
  const globals = { window, document, Node: class {}, performance: { now: () => 0 },
    requestAnimationFrame: cb => { frames.set(++id, cb); return id; }, cancelAnimationFrame: id => frames.delete(id) };
  const module = { exports: {} };
  new Function("module", "exports", ...Object.keys(globals), source)(module, module.exports, ...Object.values(globals));
  const assist = module.exports.prepareDisclosureScroll(details, body);
  const tick = now => {
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach(cb => cb(now));
  };
  const finish = () => { assist?.whileOpening(500); tick(250); tick(620); };
  return { assist, window, preference, details, layout, written, inlineStyles, tick, finish };
}

test("an answer that already fits leaves the viewport in place", () => {
  const h = fixture({ summaryTop: 260, bodyTop: 344, bodyBottom: 850 });
  h.finish();
  assert.deepEqual(h.written, []);
});

test("the clipped answer moves into view, using intermediate scroll positions", () => {
  const h = fixture();
  h.finish();
  assert.equal(h.written.length, 2);
  assert.ok(h.written[0] > 1000 && h.written[0] < 1152);
  assert.equal(h.window.scrollY, 1152);
});

test("keep the summary within reach and respect short answers and document limits", () => {
  for (const [overrides, distance] of [
    [{ bodyBottom: 1600 }, 504], [{ bodyBottom: 884 }, 0], [{ remaining: 9 }, 9],
  ]) {
    const h = fixture(overrides); h.finish();
    assert.equal(h.window.scrollY, 1000 + distance);
  }
});

test("both fixed header and floating estimate bar protect the readable viewport", () => {
  const covered = fixture({ barTop: 100 }); covered.finish(); assert.deepEqual(covered.written, []);
  const bar = fixture({ barTop: 790, summaryTop: 690, bodyTop: 760, bodyBottom: 820 }); bar.finish();
  assert.equal(bar.window.scrollY, 1042);
  const tight = fixture({ barTop: 150, summaryTop: 106, bodyTop: 160, bodyBottom: 190 }); tight.finish();
  assert.equal(tight.window.scrollY, 1010);
});

test("use the visual viewport's offset and height on a phone", () => {
  const h = fixture({ viewportTop: 40, viewportHeight: 600, summaryTop: 520, bodyTop: 602, bodyBottom: 650 });
  h.finish(); assert.equal(h.window.scrollY, 1022);
});

test("closing an answer above the selected item reduces its remaining scroll", () => {
  const h = fixture({ summaryTop: 680, bodyTop: 750, bodyBottom: 1160 });
  h.assist.whileOpening(500);
  h.tick(100);
  h.layout.shift = 180;
  h.tick(620);
  assert.equal(h.window.scrollY, 1092);
});

test("user gestures, outside focus, viewport width changes and navigation cancel a delayed move", () => {
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown", "focusin", "resize", "pagehide"]) {
    const h = fixture();
    if (type === "resize") h.window.innerWidth += 20;
    const event = new Event(type);
    if (type === "keydown") Object.defineProperty(event, "key", { value: "ArrowDown" });
    h.window.dispatchEvent(event);
    h.finish(); assert.deepEqual(h.written, [], type);
  }
});

test("new input, a system preference change, or teardown stops an in-flight move", () => {
  for (const trigger of ["wheel", "touchstart", "reduce", "cleanup"]) {
    const h = fixture();
    h.assist.whileOpening(500); h.tick(80);
    assert.equal(h.written.length, 1);
    if (trigger === "reduce") { h.preference.matches = true; h.preference.dispatchEvent(new Event("change")); }
    else if (trigger === "cleanup") h.assist.cancel();
    else h.window.dispatchEvent(new Event(trigger));
    h.tick(620); assert.equal(h.written.length, 1, trigger);
  }
});

test("reduced motion, closing and unmounting never initiate a scroll", () => {
  const h = fixture({ reduced: true }); h.finish(); assert.deepEqual(h.written, []);
  for (const key of ["open", "isConnected"]) {
    const h = fixture(); h.details[key] = false; h.finish(); assert.deepEqual(h.written, []);
  }
});

test("completion and cancellation preserve existing inline scroll anchoring", () => {
  for (const anchoring of ["", "auto"]) {
    const completed = fixture({ anchoring });
    const cancelled = fixture({ anchoring });
    const original = anchoring ? [["overflow-anchor", { value: anchoring, priority: "important" }]] : [];
    completed.finish();
    assert.deepEqual([...completed.inlineStyles], original);
    cancelled.assist.whileOpening(500);
    cancelled.tick(250);
    cancelled.assist.cancel();
    assert.deepEqual([...cancelled.inlineStyles], original);
  }
});
