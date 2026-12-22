/* House Room Card – one row: the room's temperature (is / set) and its CO2.
   Look after the corners of mitsubishi-climate-card. Syntax <= ES2019. */
(function () {
"use strict";
const CARD = "house-room-card";
const VERSION = "0.0.1";
// CO2 in ppm: 1000 and 2000 are the guide values of the German Environment
// Agency. The field is filled from 1400 on, so the warning stays rare.
const CO2 = { raised: 1000, air: 1400, bad: 2000 };
const HEATING_FROM = 10; // valve opening in %, from which the room counts as heating

const STRINGS = {
  de: {
    heating: "Heizung", heats: "Heizt {v} %", heatsPlain: "Heizt", target: "Soll {v}", off: "Aus", offline: "Offline",
    window: "Fenster offen", air: "Lüften",
    form: { heating: "Heizung des Raums", co2: "CO₂-Sensor", heating_from: "Orange ab Ventilöffnung (%)" },
  },
  en: {
    heating: "Heating", heats: "Heating {v} %", heatsPlain: "Heating", target: "Set {v}", off: "Off", offline: "Offline",
    window: "Window open", air: "Air room",
    form: { heating: "Room heating", co2: "CO₂ sensor", heating_from: "Orange from valve opening (%)" },
  },
};

function langOf(hass) {
  const l = (hass && ((hass.locale && hass.locale.language) || hass.language)) || "en";
  return String(l).toLowerCase();
}
function strings(hass) {
  return STRINGS[langOf(hass).split("-")[0]] || STRINGS.en;
}
function fmt(template, v) {
  return template.replace(/\{\w+\}/, v);
}
function number(v) {
  const n = v === null || v === undefined || v === "" ? NaN : Number(v);
  return isFinite(n) ? n : NaN;
}
function num(v, digits, hass) {
  if (isNaN(v)) return "–";
  let s = Math.abs(v).toFixed(digits);
  const zero = Number(s) === 0;
  if (langOf(hass).indexOf("de") === 0) s = s.replace(".", ",");
  return v < 0 && !zero ? "−" + s : s;
}

// What the card shows, from the states alone
function model(hass, config) {
  const t = strings(hass);
  const out = { heating: null, co2: null };
  if (config.heating) {
    const st = hass.states[config.heating];
    const ok = !!st && st.state !== "unavailable" && st.state !== "unknown";
    const a = (ok && st.attributes) || {};
    const deg = (v) => (isNaN(v) ? "–" : num(v, 1, hass) + "°");
    const valve = number(a.valve_position);
    const from = isNaN(number(config.heating_from)) ? HEATING_FROM : number(config.heating_from);
    // without a valve position the thermostat's own word counts
    const on = ok && st.state !== "off" && (isNaN(valve) ? a.hvac_action === "heating" : valve >= from);
    const open = ok && String(a.window_state || "").toUpperCase() === "OPEN";
    out.heating = {
      value: deg(number(a.current_temperature)),
      head: on ? (isNaN(valve) ? t.heatsPlain : fmt(t.heats, String(Math.round(valve)))) : open ? t.window : t.heating,
      sub: !ok ? t.offline : st.state === "off" ? t.off : fmt(t.target, deg(number(a.temperature))),
      state: !ok ? "gone" : on ? "on" : "",
    };
  }
  if (config.co2) {
    const st = hass.states[config.co2];
    const v = number(st && st.state);
    if (isNaN(v)) out.co2 = { value: "–", sub: t.offline, level: "gone" };
    else {
      const ppm = Math.round(v);
      const level = ppm >= CO2.bad ? "bad" : ppm >= CO2.air ? "air" : ppm >= CO2.raised ? "raised" : "good";
      out.co2 = { value: String(ppm), sub: level === "bad" || level === "air" ? t.air : "ppm", level };
    }
  }
  return out;
}

const STYLE = `
  :host { display: block; height: 100%; }
  ha-card {
    --rc-text: var(--primary-text-color, #e1e1e1);
    --rc-muted: var(--secondary-text-color, #9b9b9b);
    --rc-heat: #ff9800;
    --rc-good: #66bb6a;
    --rc-raised: #ffca28;
    --rc-press: rgba(127, 127, 127, 0.2);
    height: 100%; min-height: 56px; box-sizing: border-box; overflow: hidden;
    display: flex; align-items: stretch; justify-content: space-between;
    padding: 4px; color: var(--rc-text);
  }
  /* the bright colours are unreadable on a light card */
  ha-card.light { --rc-heat: #c25e00; --rc-good: #2e7d32; --rc-raised: #8a6500; }
  ha-card.hint { padding: 16px; font-size: 14px; color: var(--rc-muted); height: auto; }
  button {
    font: inherit; color: inherit; margin: 0; border: none; background: transparent; cursor: pointer;
    touch-action: manipulation; -webkit-tap-highlight-color: transparent;
    display: flex; align-items: center; min-width: 0; padding: 0 10px; border-radius: 9px; white-space: nowrap;
  }
  button:focus { outline: none; }
  button:focus-visible { outline: 2px solid #42a5f5; outline-offset: -2px; }
  button:active { background: var(--rc-press); }
  button > * { pointer-events: none; }
  .v { font-size: 32px; line-height: 1; font-weight: 300; letter-spacing: -0.5px; }
  .t { font-size: 12px; line-height: 1.35; color: var(--rc-muted); }
  .t .h { font-weight: 500; }
  sub { font-size: 0.7em; line-height: 0; }
  .heat .t { margin-left: 10px; text-align: left; }
  .co2 .t { margin-right: 10px; text-align: right; }
  .heat.on .v, .heat.on .h { color: var(--rc-heat); }
  .heat.gone .v, .co2.gone .v { color: var(--rc-muted); }
  .co2.good .v { color: var(--rc-good); }
  .co2.raised .v { color: var(--rc-raised); }
  .co2.air, .co2.air .t { background: #ffb300; color: #2b1d00; }
  .co2.bad, .co2.bad .t { background: #c62828; color: #fff; }
  .co2.air .v, .co2.bad .v { font-weight: 400; }
`;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function setText(e, s) {
  if (e.textContent !== s) e.textContent = s;
}

class HouseRoomCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._layout = "";
  }
  static getStubConfig(hass) {
    const ids = Object.keys((hass && hass.states) || {});
    const co2 = ids.filter((i) => i.indexOf("sensor.") === 0 && hass.states[i].attributes.device_class === "carbon_dioxide")[0];
    const heating = ids.filter((i) => i.indexOf("climate.") === 0)[0];
    const c = {};
    if (heating) c.heating = heating;
    if (co2) c.co2 = co2;
    return c;
  }
  static getConfigForm() {
    return {
      schema: [
        { name: "heating", selector: { entity: { filter: [{ domain: "climate" }] } } },
        { name: "co2", selector: { entity: { filter: [{ domain: "sensor", device_class: "carbon_dioxide" }] } } },
        { name: "heating_from", selector: { number: { min: 1, max: 100, step: 1, mode: "box", unit_of_measurement: "%" } } },
      ],
      computeLabel: (s, hass) => strings(hass).form[s.name],
    };
  }
  setConfig(config) {
    if (config.heating && String(config.heating).indexOf("climate.") !== 0) throw new Error("'heating' must be a climate entity");
    if (config.co2 && String(config.co2).indexOf("sensor.") !== 0) throw new Error("'co2' must be a sensor");
    this._config = config;
    this._layout = "";
    if (this._hass) this._safeUpdate();
  }
  set hass(hass) {
    this._hass = hass;
    if (this._config) this._safeUpdate();
  }
  // A render error is shown in the card instead of leaving it empty
  _safeUpdate() {
    try {
      this._render();
    } catch (err) {
      console.error(CARD, err);
      this._layout = "";
      const root = this.shadowRoot;
      root.textContent = "";
      root.appendChild(el("style", "", STYLE));
      root.appendChild(el("ha-card", "hint", `${CARD}: ${err && err.message ? err.message : err}`));
    }
  }
  getCardSize() { return 1; }
  getGridOptions() { return { columns: 12, rows: 1, min_columns: 6, min_rows: 1 }; }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
  // The DOM is built once and painted in place: replacing a pressed key would swallow the tap
  _build(data) {
    const root = this.shadowRoot;
    root.textContent = "";
    root.appendChild(el("style", "", STYLE));
    const card = root.appendChild(el("ha-card"));
    const d = (this._dom = { card });
    if (!data.heating && !data.co2) {
      card.className = "hint";
      card.textContent = `${CARD}: heating / co2`;
      return;
    }
    const part = (cls, key, valueFirst) => {
      const b = card.appendChild(el("button", cls));
      b.type = "button";
      b.addEventListener("click", () => this._moreInfo(this._config[key]));
      const v = el("div", "v");
      const t = el("div", "t");
      const h = t.appendChild(el("div", "h"));
      const sub = t.appendChild(el("div", "s"));
      if (valueFirst) { b.appendChild(v); b.appendChild(t); } else { b.appendChild(t); b.appendChild(v); }
      return { b, v, h, sub };
    };
    if (data.heating) d.heating = part("heat", "heating", true);
    else card.appendChild(el("span"));
    if (data.co2) {
      d.co2 = part("co2", "co2", false);
      d.co2.h.textContent = "CO";
      d.co2.h.appendChild(el("sub", "", "2"));
    }
  }
  _render() {
    const hass = this._hass;
    const data = model(hass, this._config);
    const layout = JSON.stringify([!!data.heating, !!data.co2]);
    if (layout !== this._layout) {
      this._build(data);
      this._layout = layout;
    }
    const d = this._dom;
    if (d.card.className !== "hint") d.card.className = hass.themes && hass.themes.darkMode === false ? "light" : "";
    if (d.heating) {
      const x = data.heating;
      setText(d.heating.v, x.value);
      setText(d.heating.h, x.head);
      setText(d.heating.sub, x.sub);
      d.heating.b.className = `heat ${x.state}`;
      d.heating.b.setAttribute("aria-label", `${x.head} ${x.value} ${x.sub}`);
    }
    if (d.co2) {
      const x = data.co2;
      setText(d.co2.v, x.value);
      setText(d.co2.sub, x.sub);
      d.co2.b.className = `co2 ${x.level}`;
      d.co2.b.setAttribute("aria-label", `CO2 ${x.value} ${x.sub}`);
    }
  }
}

if (!customElements.get(CARD)) customElements.define(CARD, HouseRoomCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({ type: CARD, name: "House Room Card", description: "One row: room temperature (is / set), orange while heating, and CO2", preview: true, documentationURL: "https://github.com/yannick80/ha-house-room-card" });
}
console.info(`%c ${CARD} %c ${VERSION} `, "color:#fff;background:#555;font-weight:700", "color:#555;background:#eee");

// Test hook: only active when evaluated with a CommonJS-style `module` (node tests)
if (typeof module !== "undefined" && module && module.exports) module.exports = { HouseRoomCard, model, STRINGS, CO2, HEATING_FROM };
})();
