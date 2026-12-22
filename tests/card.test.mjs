// Card tests: `node --test tests/*.mjs` – no npm dependencies.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../dist/house-room-card.js", import.meta.url), "utf8");

// ------------------------------------------------------------ minimal DOM stub

class FakeEl {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.className = "";
    this._text = "";
    this.attributes = {};
    this.children = [];
    this.listeners = {};
    const props = {};
    this.style = { setProperty: (k, v) => (props[k] = v), getPropertyValue: (k) => props[k] || "", _props: props };
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); }
  set innerHTML(v) { this.children = []; this._text = ""; }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k]; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  click() { (this.listeners.click || []).forEach((fn) => fn({})); }
  appendChild(c) { this.children.push(c); return c; }
  matches(sel) {
    if (sel.startsWith(".")) return sel.slice(1).split(".").every((c) => this.className.split(" ").includes(c));
    return this.tagName === sel.toUpperCase();
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = (n) => n.children.forEach((c) => { if (c.matches(sel)) out.push(c); walk(c); });
    walk(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

function makeContext(extra = {}) {
  const registry = new Map();
  class HTMLElement {
    constructor() { this.dispatched = []; this.children = []; }
    attachShadow() { this.shadowRoot = new FakeEl("#shadow"); return this.shadowRoot; }
    dispatchEvent(ev) { this.dispatched.push(ev); return true; }
    appendChild(c) { this.children.push(c); return c; }
  }
  const ctx = {
    console: { info() {}, error(...a) { ctx.__errors.push(a); }, warn() {} },
    __errors: [],
    HTMLElement,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    customElements: {
      get: (t) => registry.get(t),
      define: (t, c) => { if (registry.has(t)) throw new Error(`already defined: ${t}`); registry.set(t, c); },
      whenDefined: () => new Promise(() => {}),
    },
    document: { createElement: (t) => { const C = registry.get(t); return C ? new C() : new FakeEl(t); } },
    setInterval: () => 1,
    setTimeout: (fn, ms) => { ctx.__timeouts.push({ fn, ms }); return ctx.__timeouts.length; },
    clearTimeout: () => {},
    __timeouts: [],
    clearInterval: () => {},
    Intl, Date, encodeURIComponent, parseInt, Math, JSON, Number, String, Object, Array, Promise, Error, RegExp, Set, parseFloat, isFinite,
    ...extra,
  };
  ctx.window = ctx;
  return vm.createContext(ctx);
}

function loadCard() {
  const ctx = makeContext({ module: { exports: {} } });
  vm.runInContext(SOURCE, ctx, { filename: "house-room-card.js" });
  return ctx;
}

// ------------------------------------------------------------ helpers

const H = "climate.room";
const C = "sensor.room_co2";
function mkHass(o = {}) {
  const states = {};
  if (o.heating !== null) {
    states[H] = {
      state: o.state || "auto",
      attributes: Object.assign({ current_temperature: 21.2, temperature: 22, valve_position: 0, window_state: "CLOSED", hvac_action: "idle" }, o.attributes),
    };
  }
  if (o.co2 !== null) states[C] = { state: String(o.co2 === undefined ? 640 : o.co2), attributes: { device_class: "carbon_dioxide" } };
  return { locale: { language: o.lang || "de" }, themes: { darkMode: o.dark !== false }, states };
}
const CONFIG = { heating: H, co2: C };
function mkCard(ctx, config, hass) {
  const card = new ctx.module.exports.HouseRoomCard();
  card.setConfig(config);
  card.hass = hass;
  return card;
}
// the stub knows no descendant selectors: walk them one by one
const find = (card, sel) => sel.split(" ").reduce((n, part) => n && n.querySelector(part), card.shadowRoot);
const text = (card, sel) => find(card, sel).textContent;

// ------------------------------------------------------------ model

test("temperatures follow the language, one decimal", () => {
  const { model } = loadCard().module.exports;
  assert.equal(model(mkHass(), CONFIG).heating.value, "21,2°");
  assert.equal(model(mkHass(), CONFIG).heating.sub, "Soll 22,0°");
  assert.equal(model(mkHass({ lang: "en" }), CONFIG).heating.sub, "Set 22.0°");
});

test("heating starts at a valve opening of 10 % by default", () => {
  const { model } = loadCard().module.exports;
  const at = (valve, config) => model(mkHass({ attributes: { valve_position: valve } }), config || CONFIG).heating;
  assert.equal(at(0).state, "");
  assert.equal(at(9).state, "");
  assert.equal(at(9).head, "Heizung");
  assert.equal(at(10).state, "on");
  assert.equal(at(23).head, "Heizt 23 %");
  assert.equal(at(23, { heating: H, heating_from: 30 }).state, "");
  assert.equal(at(30, { heating: H, heating_from: 30 }).state, "on");
  assert.equal(at(1, { heating: H, heating_from: 1 }).state, "on");
});

test("the valve wins over hvac_action; without a valve hvac_action counts", () => {
  const { model } = loadCard().module.exports;
  const h = (attributes) => model(mkHass({ attributes }), CONFIG).heating;
  assert.equal(h({ valve_position: 3, hvac_action: "heating" }).state, "");
  assert.equal(h({ valve_position: undefined, hvac_action: "heating" }).state, "on");
  assert.equal(h({ valve_position: undefined, hvac_action: "heating" }).head, "Heizt");
  assert.equal(h({ valve_position: undefined, hvac_action: "idle" }).state, "");
});

test("a thermostat that is off or gone never heats", () => {
  const { model } = loadCard().module.exports;
  const off = model(mkHass({ state: "off", attributes: { valve_position: 50 } }), CONFIG).heating;
  assert.equal(off.state, "");
  assert.equal(off.sub, "Aus");
  const gone = model(mkHass({ state: "unavailable", attributes: { valve_position: 50 } }), CONFIG).heating;
  assert.equal(gone.state, "gone");
  assert.equal(gone.value, "–");
  assert.equal(gone.sub, "Offline");
  const missing = model(mkHass({ heating: null }), CONFIG).heating;
  assert.equal(missing.state, "gone");
});

test("an open window is named, but heating is named first", () => {
  const { model } = loadCard().module.exports;
  const h = (attributes) => model(mkHass({ attributes }), CONFIG).heating;
  assert.equal(h({ window_state: "OPEN" }).head, "Fenster offen");
  assert.equal(h({ window_state: "OPEN", valve_position: 40 }).head, "Heizt 40 %");
});

test("CO2 steps: 1000 raised, 1400 air, 2000 bad", () => {
  const { model } = loadCard().module.exports;
  const c = (v) => model(mkHass({ co2: v }), CONFIG).co2;
  assert.equal(c(999).level, "good");
  assert.equal(c(1000).level, "raised");
  assert.equal(c(1399).sub, "ppm");
  assert.equal(c(1400).level, "air");
  assert.equal(c(1400).sub, "Lüften");
  assert.equal(c(2000).level, "bad");
  assert.equal(c(1198.4).value, "1198");
  assert.equal(c("unavailable").level, "gone");
  assert.equal(c("unavailable").value, "–");
  assert.equal(model(mkHass({ co2: null }), CONFIG).co2.level, "gone");
});

test("only the configured sides exist", () => {
  const { model } = loadCard().module.exports;
  assert.equal(model(mkHass(), { heating: H }).co2, null);
  assert.equal(model(mkHass(), { co2: C }).heating, null);
});

// ------------------------------------------------------------ card

test("setConfig rejects wrong domains", () => {
  const { HouseRoomCard } = loadCard().module.exports;
  assert.throws(() => new HouseRoomCard().setConfig({ heating: "sensor.x" }), /climate/);
  assert.throws(() => new HouseRoomCard().setConfig({ co2: "climate.x" }), /sensor/);
});

test("renders both sides and paints the classes", () => {
  const ctx = loadCard();
  const card = mkCard(ctx, CONFIG, mkHass({ attributes: { valve_position: 23 }, co2: 1460 }));
  assert.equal(text(card, ".heat .v"), "21,2°");
  assert.equal(text(card, ".heat .h"), "Heizt 23 %");
  assert.equal(card.shadowRoot.querySelector(".heat").className, "heat on");
  assert.equal(card.shadowRoot.querySelector(".co2").className, "co2 air");
  assert.equal(text(card, ".co2 .v"), "1460");
  assert.equal(text(card, ".co2 .h"), "CO2");
});

test("an update paints in place and keeps the buttons", () => {
  const ctx = loadCard();
  const card = mkCard(ctx, CONFIG, mkHass());
  const before = card.shadowRoot.querySelector(".heat");
  card.hass = mkHass({ attributes: { valve_position: 60, current_temperature: 20.4 } });
  assert.equal(card.shadowRoot.querySelector(".heat"), before);
  assert.equal(before.className, "heat on");
  assert.equal(text(card, ".heat .v"), "20,4°");
});

test("a tap opens more-info of that side and calls no service", () => {
  const ctx = loadCard();
  const hass = mkHass();
  hass.callService = () => { throw new Error("no service calls"); };
  const card = mkCard(ctx, CONFIG, hass);
  card.shadowRoot.querySelector(".heat").click();
  card.shadowRoot.querySelector(".co2").click();
  assert.deepEqual(card.dispatched.map((e) => [e.type, e.detail.entityId]), [["hass-more-info", H], ["hass-more-info", C]]);
});

test("light theme gets the darker colours", () => {
  const ctx = loadCard();
  const card = mkCard(ctx, CONFIG, mkHass({ dark: false }));
  assert.equal(card.shadowRoot.querySelector("ha-card").className, "light");
  card.hass = mkHass();
  assert.equal(card.shadowRoot.querySelector("ha-card").className, "");
});

test("without any entity the card shows a hint, not nothing", () => {
  const ctx = loadCard();
  const card = mkCard(ctx, {}, mkHass());
  assert.match(text(card, "ha-card"), /heating/);
});

test("one row in the sections grid", () => {
  const ctx = loadCard();
  const card = mkCard(ctx, CONFIG, mkHass());
  assert.equal(card.getGridOptions().rows, 1);
  assert.equal(card.getCardSize(), 1);
});

test("a render error is shown in the card", () => {
  const ctx = loadCard();
  const card = new ctx.module.exports.HouseRoomCard();
  card.setConfig(CONFIG);
  card.hass = { states: null };
  assert.match(text(card, "ha-card"), /house-room-card:/);
  card.hass = mkHass();
  assert.equal(text(card, ".heat .v"), "21,2°");
});

test("loading the file twice registers once", () => {
  const ctx = loadCard();
  vm.runInContext(SOURCE, ctx);
  assert.equal(ctx.customCards.filter((c) => c.type === "house-room-card").length, 1);
});

test("syntax stays at ES2019", () => {
  assert.doesNotMatch(SOURCE, /\?\.[a-zA-Z_(\[]|\?\?|replaceAll|replaceChildren|\.at\(/);
});
