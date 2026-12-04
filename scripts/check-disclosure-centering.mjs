// Usage: node scripts/check-disclosure-centering.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const source = ts.transpileModule(readFileSync(new URL("../lib/scroll-to-panel.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture({ summaryTop = 600, bodyTop = 668, bodyBottom = 1040, reduced = false,
  barTop, viewportTop = 0, viewportHeight = 900, remaining = 3000,
} = {}) {
  const bounds = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom, height: bottom - top }) });
  const preference = Object.assign(new EventTarget(), { matches: reduced });
  const written = [];
  const window = Object.assign(new EventTarget(), {
    innerHeight: 900, scrollY: 1000, visualViewport: { offsetTop: viewportTop, height: viewportHeight },
    matchMedia: () => preference,
    scrollTo({ top }) { this.scrollY = top; written.push(top); this.dispatchEvent(new Event("scroll")); },
  });
  const layout = { shift: 0 };
  const documentBounds = (top, bottom) => ({ getBoundingClientRect: () => {
    const offset = window.scrollY - 1000 + layout.shift;
    return { top: top - offset, bottom: bottom - offset, height: bottom - top };
  } });
  const document = {
    documentElement: { scrollHeight: 1900 + remaining },
    querySelector: selector => selector === ".site-header" ? bounds(0, 80) : barTop == null ? null : bounds(barTop, 890),
  };
  const details = { open: true, isConnected: true, closest: selector => selector.startsWith("#pricing") && barTop != null,
    querySelector: () => documentBounds(summaryTop, bodyTop) };
  const body = documentBounds(bodyTop, bodyBottom);
  const frames = new Map();
  let id = 0;
  const globals = { window, document, performance: { now: () => 0 },
    requestAnimationFrame: cb => { frames.set(++id, cb); return id; }, cancelAnimationFrame: id => frames.delete(id) };
  const module = { exports: {} };
  new Function("module", "exports", ...Object.keys(globals), source)(module, module.exports, ...Object.values(globals));
  const assist = module.exports.prepareDisclosureScroll(details, body);
  const tick = now => {
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach(cb => cb(now));
  };
  const finish = () => { assist?.whileOpening(500); tick(250); tick(500); };
  return { assist, window, preference, details, layout, written, tick, finish };
}

test("an answer that already fits leaves the viewport in place", () => {
  const h = fixture({ summaryTop: 260, bodyTop: 344, bodyBottom: 850 });
  h.finish();
  assert.deepEqual(h.written, []);
});

test("the clipped answer moves into view, using intermediate scroll positions", () => {
  const h = fixture();
  h.finish();
  assert.deepEqual(h.written.map(Math.round), [1076, 1152]);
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
  const above = fixture({ summaryTop: 60 }); above.finish(); assert.deepEqual(above.written, []);
  const below = fixture({ summaryTop: 905 }); below.finish(); assert.deepEqual(below.written, []);
  const covered = fixture({ barTop: 680, summaryTop: 685 }); covered.finish(); assert.deepEqual(covered.written, []);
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
  h.tick(500);
  assert.equal(h.window.scrollY, 1092);
});

test("wheel, touch, focus and scrolling during expansion prevent a delayed move", () => {
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown", "focusin", "scroll", "resize"]) {
    const h = fixture();
    if (type === "scroll") h.window.scrollY += 20;
    h.window.dispatchEvent(new Event(type));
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
    h.tick(500); assert.equal(h.written.length, 1, trigger);
  }
});

test("reduced motion, closing and unmounting never initiate a scroll", () => {
  const h = fixture({ reduced: true }); h.finish(); assert.deepEqual(h.written, []);
  for (const key of ["open", "isConnected"]) {
    const h = fixture(); h.details[key] = false; h.finish(); assert.deepEqual(h.written, []);
  }
});
