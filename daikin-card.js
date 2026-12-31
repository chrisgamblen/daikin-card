/*
 * Daikin Card: a Home Assistant card for one air conditioner.
 * One slim row while it's off (energy today, history, power); it opens out when the unit runs.
 */
const AC_VERSION = "0.5.0";
const AC_GRACE = 20000; // a door open for less than this isn't mentioned
const acIcon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const AC_IC = {
  power: "M12 3v8M7 6.3a8 8 0 1 0 10 0", hist: "M4 4v16h16M8 14l4-4 3 3 5-6",
  heat: "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8",
  cool: "M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5",
  heat_cool: "M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4",
  dry: "M12 3c3.5 4.2 6 7.2 6 10.5a6 6 0 0 1-12 0C6 10.2 8.5 7.2 12 3z",
  fan_only: "M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h6",
  h: "M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4", v: "M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4", c: "M4 5c6 0 6 8 16 8M4 11c5 0 5 7 13 7",
  eco: "M5 19C5 9 11 5 20 4c0 10-4 15-11 15-2 0-4-1-4-1M5 20c2-5 5-8 9-10", boost: "M13 2L5 13h6l-1 9 8-12h-6z",
  door: "M6 21V4l9-1v18M15 5h3v16M3 21h18M12 12v.5",
};
AC_IC.auto = AC_IC.heat_cool;
// mode: [button, status]
const AC_MODES = { heat: ["Heat", "Heating"], cool: ["Cool", "Cooling"], heat_cool: ["Auto", "Auto"], auto: ["Auto", "Auto"], dry: ["Dry", "Drying"], fan_only: ["Fan", "Fan only"] };
const AC_LADDER = ["low", "lowMedium", "medium", "mediumHigh", "high"];
const acNum = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const acDeg = (v) => `${v.toFixed(1)}°`;
const acText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const acTime = (t) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
const acDur = (ms) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`; };
const acEl = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const acSecs = (d) => String(d || "0").split(":").reduce((a, b) => a * 60 + (+b || 0), 0);
const acDead = (st) => !st || st.state === "unavailable" || st.state === "unknown";

const AC_CSS = `
:host{display:block;color:var(--primary-text-color);font-size:var(--card-primary-font-size,14px);line-height:1.4;-webkit-tap-highlight-color:transparent;
  --l:var(--divider-color,#8883);--m:var(--secondary-text-color);--p:var(--primary-color);--w:var(--warning-color,#ffa600);
  --hot:var(--floorplan-hot-color,#ff9a5a);--cold:var(--floorplan-cold-color,#6ab8ff);--track:color-mix(in srgb,var(--primary-text-color) 14%,transparent);
  --s:var(--card-secondary-font-size,12px)}
[hidden]{display:none!important}
ha-card{container-type:inline-size;overflow:hidden;font-variant-numeric:tabular-nums}
button{font:inherit;color:inherit;margin:0;padding:0;cursor:pointer;touch-action:manipulation}
button:focus-visible{outline:2px solid var(--p);outline-offset:-2px}button:disabled{opacity:.4;cursor:default}
svg{display:block}.i,.btn svg{width:15px;height:15px;flex:none}
.i path,.btn svg path,.q svg path,.ic path{fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.sec{border-top:1px solid var(--l);padding:12px 14px}.row{display:flex;align-items:center;gap:6px}
.head{display:flex;align-items:center;gap:4px;padding:10px 8px 10px 14px;cursor:pointer}
.ic{width:22px;height:22px;margin-right:8px;color:var(--m)}.t{flex:1;min-width:0;white-space:nowrap}.t div{overflow:hidden;text-overflow:ellipsis}
.nm{font-weight:500}.sm{font-size:var(--s);color:var(--m)}
.en{border:0;background:none;text-align:right;flex:none;padding:6px 0;margin-right:6px}.en b{font-weight:600}
.q{width:34px;height:34px;border:0;background:none;display:grid;place-items:center;color:var(--m);flex:none;border-radius:10px;position:relative}
.q svg{width:20px;height:20px}.q.on{color:var(--p)}
.btn{display:flex;align-items:center;justify-content:center;gap:5px;position:relative;box-sizing:border-box;height:34px;flex:1 1 0;min-width:0;border-radius:10px;border:1px solid var(--l);background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);font-size:var(--s);font-weight:500;white-space:nowrap}
.sw{flex:1 1 0;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:6px}.sw .btn{flex:1 1 auto}.sw .row+.row .btn{flex-basis:0}.fan{flex:0 0 88px}.fan.tall{height:74px;flex-direction:row;flex-wrap:wrap;align-content:center;row-gap:8px}.fan.tall .lv{flex-basis:100%;justify-content:center;margin:0}.btn.on{border-color:color-mix(in srgb,var(--p) 55%,transparent);background:color-mix(in srgb,var(--p) 12%,transparent)}
.btn::after,.q::after{content:"";position:absolute;inset:-5px -3px}
.btn::before,.q::before{content:"";position:absolute;inset:-1px;box-sizing:border-box;border-radius:inherit;border:1px solid color-mix(in srgb,var(--c) 55%,transparent);background:color-mix(in srgb,var(--c) 12%,transparent);opacity:0;pointer-events:none;transition:opacity .4s;--c:var(--p)}
.lit::before,.no::before{opacity:1!important;transition-duration:.08s!important}.no::before{--c:var(--error-color,#db4437)!important}
.fold{display:grid;grid-template-rows:0fr;visibility:hidden}.fold>div{overflow:hidden;min-height:0}.fold.open{grid-template-rows:1fr;visibility:visible}
.ready .fold{transition:grid-template-rows .2s cubic-bezier(.2,.7,.3,1),visibility .2s}
.door{color:var(--w);font-size:var(--s);min-height:34px}.door .btn{flex:none;padding:0 12px;margin-left:auto;color:var(--primary-text-color)}
.bar{height:2px;border-radius:2px;background:var(--track);overflow:hidden}.bar i{display:block;height:2px;transform-origin:0 50%;transform:scaleX(0)}
.scale{position:relative;height:88px;margin:0 12px;--air:var(--hot)}.scale.cold{--air:var(--cold)}.scale.none{opacity:.4;pointer-events:none}
.scale>*{position:absolute}.num{top:0;transform:translateX(-50%);font-size:30px;font-weight:600;line-height:1.1}
.line{left:0;right:0;top:54px;height:3px;border-radius:2px;background:var(--track)}.gap{top:54px;height:3px;background:var(--air)}
.rm{top:47px;width:2px;height:17px;margin-left:-1px;border-radius:1px;background:var(--primary-text-color)}
.dot{top:33px;width:44px;height:44px;margin-left:-22px;border:0;background:none;display:grid;place-items:center;touch-action:pan-y;cursor:grab;border-radius:50%}
.dot i{width:12px;height:12px;border-radius:50%;background:var(--air);box-shadow:0 0 0 4px color-mix(in srgb,var(--air) 22%,transparent)}
.tk{top:72px;transform:translateX(-50%);font-size:11px;color:var(--m)}
.lv{display:flex;align-items:flex-end;gap:2px;margin-left:3px}.lv i{width:6px;border-radius:2px;background:var(--track)}.lv i{transition:background .4s}.lv i.on{background:var(--p)}.lv.soft i{background:color-mix(in srgb,var(--p) 40%,var(--track))}
.ch{width:100%;margin-top:12px}.ch text{font-size:11px;fill:var(--m)}.ch .v{fill:var(--primary-text-color)}
.plot{position:relative;touch-action:pan-y}.plot .hr,.plot .dy{transition:opacity .15s}.plot.hov .hr:not(.at),.plot.hov .dy:not(.at){opacity:.3}.plot.hov .dy.at{opacity:1}
.tip{position:absolute;top:14px;padding:6px 10px;border-radius:10px;border:1px solid var(--l);background:var(--ha-card-background,var(--card-background-color,#1c1c1c));box-shadow:0 4px 14px rgba(0,0,0,.3);font-size:var(--s);line-height:18px;color:var(--m);white-space:nowrap;pointer-events:none}.tip b{display:block;font-size:14px;font-weight:500;color:var(--primary-text-color)}
.lg{display:flex;gap:14px;font-size:var(--s);color:var(--m);margin-top:8px}.lg :last-child{margin-left:auto}.lg i{display:inline-block;margin-right:5px}
@container (max-width:340px){.lv{display:none}.sw .row:first-child .btn:nth-child(-n+2) span{display:none}.fan{flex-basis:76px}.fan.tall .lv{display:flex}.modes{gap:4px}.modes .btn{gap:3px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

class DaikinCard extends HTMLElement {
  static getStubConfig(hass) { return { entity: Object.keys(hass.states).find((e) => e.startsWith("climate.") && (hass.states[e].attributes.hvac_modes || []).includes("cool")) || "climate.air_conditioner" }; }
  getCardSize() { return this._on ? 6 : 1; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

  setConfig(config) {
    if (!config || !/^climate\./.test(config.entity || "")) throw new Error("daikin-card: set 'entity' to a climate entity");
    this._cfg = { ...config }; this._ids = null; this._pend = {}; this._data = null; this._fails = {};
    if (!this._e) this._build();
    this._key = null;
    if (this._hass) this.hass = this._hass;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._cfg) return;
    if (!this._ids || this._reg !== hass.entities) this._find();
    const w = Object.values(this._ids).filter(Boolean).map((id) => hass.states[id]);
    if (this._key && w.length === this._key.length && w.every((s, i) => s === this._key[i])) return;
    this._key = w;
    this._render();
  }
  get hass() { return this._hass; }

  connectedCallback() { if (this._e && this._hass) this._render(); }
  disconnectedCallback() { clearInterval(this._tick); this._tick = null; clearTimeout(this._fanT); if (this._fanGo) this._fanGo(); clearInterval(this._ht); this._ht = null; }

  // energy and power come from the unit's own device unless the config names them
  _find() {
    const h = this._hass, c = this._cfg, reg = h.entities || {}, dev = reg[c.entity]?.device_id;
    this._reg = h.entities;
    const mine = dev ? Object.keys(reg).filter((id) => id.startsWith("sensor.") && reg[id].device_id === dev) : [];
    const cls = (id) => h.states[id]?.attributes.device_class;
    this._ids = {
      ac: c.entity, room: c.room, rate: c.rate, door: c.door, timer: c.timer,
      energy: c.energy || mine.find((id) => cls(id) === "energy" && /dai?ly|today/i.test(id)),
      power: c.power || mine.find((id) => cls(id) === "power"),
      fan: c.fan || mine.find((id) => /^sensor\..*fan_?(freq|speed|rpm)/i.test(id)),
    };
  }
  _s(k) { const id = this._ids[k]; return id ? this._hass.states[id] : undefined; }
  _n(k) { return acNum(this._s(k)?.state); }

  _build() {
    this.attachShadow({ mode: "open" }).innerHTML = `<style>${AC_CSS}</style><ha-card>
<div class="head"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path/></svg><div class="t"><div class="nm"></div><div class="sm st"></div></div>
<button class="en" aria-label="Energy today, show the last 14 days"><b></b> <span class="sm un"></span><br><span class="sm">today</span></button>
<button class="q hi" aria-label="History">${acIcon(AC_IC.hist)}</button><button class="q pw" aria-label="Power">${acIcon(AC_IC.power)}</button></div>
<div class="fold" id="on"><div>
 <div class="fold" id="door"><div><div class="sec"><div class="row door"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${AC_IC.door}"/></svg><span class="dm"></span><button class="btn keep">Keep on</button></div><div class="bar" style="margin-top:9px"><i style="background:var(--w)"></i></div></div></div></div>
 <div class="sec"><div class="scale"><div class="num"></div><div class="line"></div><div class="gap"></div><div class="rm"></div><button class="dot" role="slider"><i></i></button></div></div>
 <div class="sec eff"><div class="row" style="font-size:var(--s)"><span class="ew"></span><span class="sm ec" style="margin-left:auto"></span></div><div class="bar" style="margin-top:9px"><i style="background:var(--p);transition:transform .4s"></i></div></div>
 <div class="sec row modes"></div><div class="sec row opts"></div>
</div></div>
<div class="fold" id="hist"><div><div class="sec"><div class="row"><button class="btn td">Today</button><button class="btn fd">Last 14 days</button></div><div class="body"></div></div></div></div></ha-card>`;
    const r = this.shadowRoot, q = (s) => r.querySelector(s), E = this._e = {
      card: q("ha-card"), head: q(".head"), ic: q(".ic"), icp: q(".ic path"), nm: q(".nm"), st: q(".st"), en: q(".en"), kwh: q(".en b"), un: q(".un"), hi: q(".hi"), pw: q(".pw"),
      on: q("#on"), door: q("#door"), dm: q(".dm"), keep: q(".keep"), db: q("#door .bar i"), scale: q(".scale"), num: q(".num"), gap: q(".gap"), rm: q(".rm"), dot: q(".dot"),
      eff: q(".eff"), ew: q(".ew"), ec: q(".ec"), eb: q(".eff .bar i"), modes: q(".modes"), opts: q(".opts"), hist: q("#hist"), td: q(".td"), fd: q(".fd"), body: q(".body"),
    };
    E.head.addEventListener("click", () => this._openHist(!this._hOpen));
    E.hi.addEventListener("click", (e) => { e.stopPropagation(); this._openHist(!this._hOpen); });
    E.en.addEventListener("click", (e) => { e.stopPropagation(); this._hOpen && this._tab === "fort" ? this._openHist(false) : this._openHist(true, "fort"); });
    E.td.addEventListener("click", () => this._openHist(true, "day"));
    E.fd.addEventListener("click", () => this._openHist(true, "fort"));
    E.pw.addEventListener("click", (e) => {
      e.stopPropagation();
      const st = this._s("ac"), f = st.attributes.supported_features || 0;
      if (st.state !== "off") this._call(E.pw, "set_hvac_mode", { hvac_mode: "off" });
      else if (f & 256) this._call(E.pw, "turn_on", {}); // back to the mode it was last in
      else this._call(E.pw, "set_hvac_mode", { hvac_mode: (st.attributes.hvac_modes || []).find((m) => m !== "off") });
    });
    const hov = (e) => { const r = E.body.querySelector(".plot svg")?.getBoundingClientRect(); if (!r?.width) return; clearTimeout(this._hovT); const x = (e.clientX - r.left) / r.width * 364, y = e.clientY - r.top; this._hover(y >= 0 && y <= r.height && x >= 0 && x <= 364 ? x : null); };
    E.body.addEventListener("pointerdown", hov); E.body.addEventListener("pointermove", hov);
    for (const n of ["pointerleave", "pointercancel"]) E.body.addEventListener(n, (e) => { clearTimeout(this._hovT); this._hovT = setTimeout(() => this._hover(null), e.pointerType === "mouse" ? 0 : 2000); }); // a finger's reading stays for a moment
    E.keep.addEventListener("click", () => {
      this._kept = this._s("timer")?.attributes.finishes_at || true;
      this._svc(E.keep, "timer", "cancel", { entity_id: this._ids.timer }).then((ok) => { if (!ok) this._kept = false; });
    });
    this._slider();
  }

  _svc(btn, domain, service, data) {
    return this._hass.callService(domain, service, data).then(() => { this._flash(btn, "lit", 500); return true; }, () => { this._flash(btn, "no", 1600); return false; });
  }
  _call(btn, service, data) { return this._svc(btn, "climate", service, { entity_id: this._cfg.entity, ...data }); }
  _flash(btn, cls, ms) { btn.classList.remove("lit", "no"); btn.classList.add(cls); clearTimeout(btn._f); btn._f = setTimeout(() => btn.classList.remove(cls), ms); }

  // show what was just chosen until the unit reports it, or for 6 seconds
  _want(k, v) { this._pend[k] = { v, t: Date.now() + 6000 }; clearTimeout(this._pt); this._pt = setTimeout(() => this._render(), 6050); this._render(); }
  _val(k, real) { const p = this._pend[k]; if (!p) return real; if (p.v === real || Date.now() > p.t) { delete this._pend[k]; return real; } return p.v; }
  _drop(k) { delete this._pend[k]; this._render(); }

  // the scale stops at 28° (or max_temp), short of the unit's own limit, unless the target is already higher
  _range() {
    const a = this._s("ac").attributes, mn = a.min_temp ?? 16, lim = a.max_temp ?? 32, want = acNum(this._cfg.max_temp) ?? (lim > 45 ? lim : 28); // over 45: Fahrenheit
    const mx = want > mn && want < lim && !(this._tgt > want) ? want : lim;
    return [mn, mx, a.target_temp_step || 0.5];
  }
  _slider() {
    const E = this._e; let g = null;
    const snap = (v) => { const [a, b, s] = this._range(); return Math.max(a, Math.min(b, Math.round(v / s) * s)); };
    const send = (v) => { this._want("temp", v); this._call(E.dot, "set_temperature", { temperature: v }).then((ok) => { if (!ok) this._drop("temp"); }); };
    E.dot.addEventListener("pointerdown", (e) => { if (this._tgt == null) return; const r = E.scale.getBoundingClientRect(); g = { x: e.clientX, w: r.width, from: this._tgt, go: false }; E.dot.setPointerCapture(e.pointerId); });
    E.dot.addEventListener("pointermove", (e) => {
      if (!g) return;
      const dx = e.clientX - g.x;
      if (!g.go && Math.abs(dx) < 4) return; // a tap or a scroll changes nothing
      g.go = true; const [a, b] = this._range();
      this._drag = snap(g.from + dx / g.w * (b - a)); this._scale();
    });
    const end = (keep) => { const d = this._drag, was = g; g = null; this._drag = null; if (!was) return; if (keep && was.go && d != null && d !== was.from) send(d); else this._render(); };
    E.dot.addEventListener("pointerup", () => end(true));
    E.dot.addEventListener("pointercancel", () => end(false));
    E.dot.addEventListener("keydown", (e) => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!d || this._tgt == null) return;
      e.preventDefault(); const v = snap(this._tgt + d * this._range()[2]); if (v !== this._tgt) send(v);
    });
  }

  _render() {
    if (!this._hass || !this._e) return;
    const E = this._e, st = this._s("ac"), dead = acDead(st), a = st?.attributes || {};
    const mode = this._val("mode", st?.state), on = this._on = !dead && st.state !== "off";
    acText(E.nm, this._cfg.name || "Air con");
    acText(E.st, !st ? "Not found" : dead ? "Unavailable" : on ? (AC_MODES[mode] || [mode, mode])[1] : "Off");
    const en = this._n("energy"); E.en.hidden = en == null;
    if (en != null) { acText(E.kwh, en < 10 ? en.toFixed(1) : String(Math.round(en))); acText(E.un, this._s("energy").attributes.unit_of_measurement || "kWh"); }
    E.pw.disabled = dead; E.pw.classList.toggle("on", on); E.pw.setAttribute("aria-pressed", on);
    const room = this._n("room") ?? acNum(a.current_temperature), tgt = this._val("temp", a.temperature);
    this._room = room; this._tgt = !on || mode === "dry" || mode === "fan_only" || tgt == null ? null : tgt;
    this._cold = mode === "cool" || mode === "dry" || (/auto|heat_cool/.test(mode) && room != null && tgt < room);
    const d = on ? AC_IC[mode] || AC_IC.fan_only : AC_IC.fan_only;
    if (E.icp.getAttribute("d") !== d) E.icp.setAttribute("d", d);
    E.ic.style.color = !on ? "" : mode === "fan_only" ? "var(--success-color,#4caf50)" : this._cold ? "var(--cold)" : "var(--hot)";
    if (on) { this._scale(); this._effort(); this._modes(a, mode); this._opts(a); } // while it closes, the open part keeps its last look
    E.on.classList.toggle("open", on);
    this._door(on);
    if (!E.card.classList.contains("ready")) requestAnimationFrame(() => requestAnimationFrame(() => E.card.classList.add("ready")));
    if (this._hOpen && this._data) this._draw();
  }

  _scale() {
    const E = this._e, [mn, mx] = this._range(), t = this._drag ?? this._tgt, X = (v) => Math.max(0, Math.min(100, (v - mn) / (mx - mn) * 100));
    const key = `${mn}/${mx}`;
    if (this._tk !== key) {
      this._tk = key; E.scale.querySelectorAll(".tk").forEach((n) => n.remove());
      const s = (mx - mn) / 4; for (let i = 0; i <= 4; i++) { const n = acEl("span", "tk", `${+(mn + s * i).toFixed(1)}°`); n.style.left = `${i * 25}%`; E.scale.append(n); }
    }
    E.scale.classList.toggle("none", t == null); E.scale.classList.toggle("cold", !!this._cold);
    acText(E.num, t == null ? "–" : acDeg(t));
    const x = t == null ? 50 : X(t), r = this._room == null ? null : X(this._room);
    E.num.style.left = `${Math.max(11, Math.min(89, x))}%`; E.dot.style.left = `${x}%`; E.dot.hidden = t == null;
    E.rm.hidden = r == null; E.gap.hidden = r == null || t == null;
    if (r != null) { E.rm.style.left = `${r}%`; E.gap.style.left = `${Math.min(r, x)}%`; E.gap.style.width = `${Math.abs(r - x)}%`; }
    if (t != null) for (const [k, v] of Object.entries({ label: "Target temperature", valuemin: mn, valuemax: mx, valuenow: t, valuetext: acDeg(t) })) E.dot.setAttribute(`aria-${k}`, v);
  }

  _effort() {
    const E = this._e, st = this._s("power"), raw = acNum(st?.state);
    E.eff.hidden = raw == null; if (raw == null) return;
    const w = /^kw$/i.test(st.attributes.unit_of_measurement || "") ? raw * 1000 : raw, max = this._cfg.max_power || 2000;
    acText(E.ew, w > max * 0.5 ? "Working hard" : w > max * 0.2 ? "Working steadily" : w > 30 ? "Ticking over" : "Resting");
    const r = this._n("rate"), u = this._s("rate")?.attributes.unit_of_measurement || "";
    const p = r == null ? null : (/^p\b|^p\//i.test(u) ? r : r * 100) * w / 1000;
    acText(E.ec, (w >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${Math.round(w)} W`) + (p == null ? "" : ` · ${p < 0.5 ? "under 1" : Math.round(p)}p an hour`));
    E.eb.style.transform = `scaleX(${Math.min(1, w / max)})`;
  }

  _list(box, key, items) {
    if (box._k !== key) { box._k = key; box.replaceChildren(...items.map((it) => { const b = acEl("button", "btn", acIcon(it.d) + "<span></span>"); b.setAttribute("aria-label", it.label); b.lastChild.textContent = it.label; b.addEventListener("click", () => it.pick(b)); return b; })); }
    items.forEach((it, i) => { const b = box.children[i]; b.classList.toggle("on", it.on); b.setAttribute("aria-pressed", it.on); });
  }
  _pick(btn, k, v, service, data) { this._want(k, v); this._call(btn, service, data).then((ok) => { if (!ok) this._drop(k); }); }

  _modes(a, mode) {
    const order = ["heat", "cool", "heat_cool", "auto", "dry", "fan_only"], have = order.filter((m) => (a.hvac_modes || []).includes(m));
    this._list(this._e.modes, have.join(), have.map((m) => ({ d: AC_IC[m], label: AC_MODES[m][0], on: m === mode, pick: (b) => this._pick(b, "mode", m, "set_hvac_mode", { hvac_mode: m }) })));
  }

  _fanName(m, all) {
    const l = AC_LADDER.filter((x) => all.includes(x));
    if (l.length > 3 && l.includes(m)) return `Fan ${l.indexOf(m) + 1}`;
    return { auto: "Auto", night: "Quiet", quiet: "Quiet", silence: "Quiet" }[m] || String(m).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (x) => x.toUpperCase());
  }
  _opts(a) {
    const E = this._e, fans = a.fan_modes || [], sw = a.swing_modes || [], pr = a.preset_modes || [], key = [fans, sw, pr].join("|");
    const S = this._val("swing", a.swing_mode), P = this._val("preset", a.preset_mode);
    // swing modes as three switches: sideways, up and down, comfort
    const parse = (m) => { const s = String(m || "").toLowerCase(), p = s.split("+"); return { h: p.includes("h") || s === "horizontal" || s === "both", v: p.includes("v") || s === "vertical" || s === "both", c: p.includes("c") }; };
    const same = (x, y) => x.h === y.h && x.v === y.v && x.c === y.c;
    const go = (b, ch) => {
      const n = { ...parse(this._val("swing", this._s("ac").attributes.swing_mode)) }; n[ch] = !n[ch]; if (n[ch] && ch === "c") n.v = false; if (n[ch] && ch === "v") n.c = false;
      const m = sw.find((x) => same(parse(x), n)) ?? sw.find((x) => same(parse(x), { h: false, v: false, c: false, [ch]: n[ch] }));
      if (m != null) this._pick(b, "swing", m, "set_swing_mode", { swing_mode: m });
    };
    const cur = parse(S), items = [];
    for (const [ch, label] of [["h", "Left-right"], ["v", "Up-down"], ["c", "Comfort"]]) if (sw.some((m) => parse(m)[ch])) items.push({ r: 0, d: AC_IC[ch], label, on: cur[ch], pick: (b) => go(b, ch) });
    const plain = pr.includes("home") ? "home" : "none";
    for (const [m, label] of [["eco", "Eco"], ["boost", "Powerful"]]) if (pr.includes(m)) items.push({ r: 1, d: AC_IC[m], label, on: P === m, pick: (b) => { const v = this._val("preset", this._s("ac").attributes.preset_mode) === m ? plain : m; this._pick(b, "preset", v, "set_preset_mode", { preset_mode: v }); } });
    if (E.opts._key !== key) {
      E.opts._key = key; E.opts.replaceChildren();
      if (fans.length) {
        const b = this._fan = acEl("button", "btn fan", `${acIcon(AC_IC.fan_only)}<span></span><span class="lv" aria-hidden="true">${[6, 10, 14, 18, 22].map((h) => `<i style="height:${h}px"></i>`).join("")}</span>`);
        b.addEventListener("click", () => {
          const now = this._val("fan", this._s("ac").attributes.fan_mode), all = this._s("ac").attributes.fan_modes, n = all[(all.indexOf(now) + 1) % all.length];
          clearTimeout(this._fanT); // tapped through: only the last one is sent
          this._fanGo = () => { this._fanGo = null; this._pick(b, "fan", n, "set_fan_mode", { fan_mode: n }); };
          this._want("fan", n); this._fanT = setTimeout(() => this._fanGo?.(), 700);
        });
        E.opts.append(b);
      } else this._fan = null;
      const box = this._sw = acEl("div", "sw"); box.append(acEl("div", "row"), acEl("div", "row")); E.opts.append(box); const two = [0, 1].filter((n) => { const has = items.some((i) => i.r === n); box.children[n].hidden = !has; return has; }).length; this._fan?.classList.toggle("tall", two > 1); E.opts.hidden = !fans.length && !items.length;
    }
    if (this._fan) {
      const f = this._val("fan", a.fan_mode), l = AC_LADDER.filter((x) => fans.includes(x)), n = l.includes(f) ? Math.round((l.indexOf(f) + 1) / l.length * 5) : f === "auto" ? 0 : 1;
      acText(this._fan.children[1], this._fanName(f, fans)); this._fan.setAttribute("aria-label", `Fan: ${this._fanName(f, fans)}. Tap for the next speed`);
      // on auto, the bars show the speed it's really running at; if that isn't known, all five are lit softly
      const top = acNum(this._cfg.max_fan) ?? (/^hz$/i.test(this._s("fan")?.attributes.unit_of_measurement || "") ? 20 : null), hz = f === "auto" && top ? this._n("fan") : null;
      const lit = hz == null ? n : hz <= 0 ? 0 : Math.max(1, Math.min(5, Math.round(hz / top * 5)));
      this._fan.lastChild.classList.toggle("soft", f === "auto" && hz == null);
      [...this._fan.lastChild.children].forEach((x, i) => x.classList.toggle("on", i < lit));
    }
    [0, 1].forEach((n) => this._list(this._sw.children[n], key, items.filter((i) => i.r === n)));
  }

  // Home Assistant runs the countdown (a timer); the card only shows it and can cancel it
  _door(on) {
    const E = this._e, dr = this._s("door"), tm = this._s("timer"), open = on && dr?.state === "on", run = open && tm?.state === "active";
    const ends = run ? Date.parse(tm.attributes.finishes_at) : NaN, left = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
    if (!open) { this._kept = false; this._ended = 0; }
    const age = dr ? Date.now() - Date.parse(dr.last_changed) : 0;
    if (run && left <= 1) this._ended = Date.now();
    let msg = null, pct = 0;
    if (run && Number.isFinite(ends)) { msg = `Door open, off in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; pct = 1 - left / Math.max(1, acSecs(tm.attributes.duration)); if (this._kept !== tm.attributes.finishes_at) this._kept = false; } // a new countdown forgets "Keep on"
    else if (open && this._ended && Date.now() - this._ended < 70000) { msg = "Door open, turning off"; pct = 1; }
    else if (open && (this._kept || age > AC_GRACE)) msg = this._ids.timer ? "Door open, staying on" : "Door open while it runs";
    if (msg) { acText(E.dm, msg); E.keep.hidden = !run; E.db.style.transform = `scaleX(${Math.max(0, Math.min(1, pct))})`; E.db.parentNode.style.visibility = run || pct ? "" : "hidden"; }
    E.door.classList.toggle("open", !!msg);
    const need = open && this.isConnected;
    if (need && !this._tick) this._tick = setInterval(() => this._door(this._on), 250);
    if (!need && this._tick) { clearInterval(this._tick); this._tick = null; }
  }

  _openHist(open, tab) {
    const E = this._e; this._hOpen = open; this._tab = tab || this._tab || "day";
    E.hi.classList.toggle("on", open); E.hi.setAttribute("aria-expanded", open);
    E.td.classList.toggle("on", this._tab === "day"); E.fd.classList.toggle("on", this._tab === "fort");
    clearInterval(this._ht); this._ht = null;
    if (open) { if (!this._data) E.body.innerHTML = `<svg class="ch" viewBox="0 0 364 152"></svg><div class="lg">&nbsp;</div>`; else this._draw(); this._load(); this._ht = setInterval(() => this._load(), 300000); }
    E.hist.classList.toggle("open", open);
  }

  async _load() {
    const h = this._hass, day = new Date(); day.setHours(0, 0, 0, 0);
    const from = new Date(day); from.setDate(from.getDate() - 13);
    const room = this._ids.room, id = this._cfg.entity, en = this._ids.energy, run = this._run = (this._run || 0) + 1;
    const slow = setTimeout(() => { if (!this._data && run === this._run) acText(this._e.body.lastChild, "Loading…"); }, 500);
    const hist = (ids, attrs) => h.callWS({ type: "history/history_during_period", start_time: day.toISOString(), entity_ids: ids, minimal_response: true, no_attributes: !attrs, significant_changes_only: false });
    const stat = (start, period) => (en ? h.callWS({ type: "recorder/statistics_during_period", start_time: start.toISOString(), statistic_ids: [en], period, types: ["change"] }).then((r) => r[en] || []) : Promise.resolve([]));
    try {
      const [ac, rm, hours, days] = await Promise.all([hist([id], true), room ? hist([room], false) : null, stat(day, "hour"), stat(from, "day")]);
      if (run !== this._run) return;
      this._data = { day: +day, ac: ac[id] || [], rm: room ? rm[room] || [] : null, hours, days };
      this._draw();
    } catch (e) { if (run === this._run && !this._data) acText(this._e.body.lastChild, "History isn’t available."); }
    finally { clearTimeout(slow); }
  }

  _draw() { this._e.body.innerHTML = this._tab === "fort" ? this._fort() : this._day(); if (this._hov != null) this._hover(this._hov); }

  // the line under the mouse (or a finger), with what the chart says at that moment; x is in the chart's own units, null hides it
  _hover(x) {
    const box = this._e.body.querySelector(".plot"), P = this._plot; this._hov = x; if (!box || !P) return;
    box.querySelectorAll(".hv,.tip").forEach((n) => n.remove()); box.querySelectorAll(".at").forEach((n) => n.classList.remove("at"));
    box.classList.toggle("hov", x != null); if (x == null) return;
    const rows = [], u = this._s("energy")?.attributes.unit_of_measurement || "kWh"; let g = "", at;
    if (P.days) {
      const i = Math.max(0, Math.min(13, Math.floor(x / 26))), [d, v] = P.days[i]; at = i * 26 + 13;
      box.querySelectorAll(".dy")[i]?.classList.add("at");
      rows.push(d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }), `${v.toFixed(1)} ${u}`);
    } else {
      at = Math.max(P.L, Math.min(P.R, x)); const t = P.t0 + (at - P.L) / (P.R - P.L) * (P.now - P.t0), j = P.pts.findIndex((p) => p[0] >= t);
      rows.push(acTime(t)); g = `<line x1="${at}" x2="${at}" y1="8" y2="132" stroke="var(--primary-text-color)" stroke-opacity=".6"/>`;
      if (j >= 0 && (j || P.pts[0][0] <= t)) {
        const b = P.pts[j], a = P.pts[j - 1] || b, v = b[0] > a[0] ? a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]) : b[1];
        rows.push(`${v.toFixed(1)}°`); g += `<circle cx="${at}" cy="${P.Y(v)}" r="4" fill="var(--hot)" stroke="var(--ha-card-background,var(--card-background-color,#1c1c1c))" stroke-width="2"/>`;
      }
      if (this._ids.energy) {
        const h = new Date(t); h.setMinutes(0, 0, 0); const k = P.hrs.findIndex((e) => e[0] === +h);
        if (k >= 0) box.querySelector(`.hr[data-t="${+h}"]`)?.classList.add("at");
        rows.push(`${(k >= 0 ? P.hrs[k][1] : 0).toFixed(2)} ${u}, ${acTime(+h)} to ${+h + 36e5 > P.now ? "now" : acTime(+h + 36e5)}`);
      }
      const n = document.createElementNS("http://www.w3.org/2000/svg", "g"); n.setAttribute("class", "hv"); n.innerHTML = g; box.firstChild.append(n);
    }
    const tip = acEl("div", "tip"); rows.forEach((r, i) => { const n = document.createElement(i ? "div" : "b"); n.textContent = r; tip.append(n); });
    tip.style[at < 182 ? "left" : "right"] = `calc(${(at < 182 ? at : 364 - at) / 3.64}% + 10px)`; box.append(tip);
  }
  _day() {
    const D = this._data, now = Date.now(), t0 = D.day, L = 26, R = 358, X = (t) => L + (R - L) * Math.max(0, Math.min(1, (t - t0) / (now - t0))), at = (s) => Math.max(t0, (s.lu ?? s.lc) * 1000);
    let pts = (D.rm ? D.rm.map((s) => [at(s), acNum(s.s)]) : D.ac.map((s) => [at(s), acNum(s.a?.current_temperature)])).filter((p) => p[1] != null);
    if (pts.length) pts.push([now, D.rm ? this._room ?? pts[pts.length - 1][1] : pts[pts.length - 1][1]]);
    // thin it out: one mean every 10 minutes hides the half-degree flicker
    const b = new Map(); for (const [t, v] of pts) { const k = Math.floor((t - t0) / 6e5), g = b.get(k) || [0, 0, 0]; g[0] += t; g[1] += v; g[2]++; b.set(k, g); }
    pts = pts.length ? [pts[0], ...[...b.values()].map((g) => [g[0] / g[2], g[1] / g[2]]), pts[pts.length - 1]].sort((x, y) => x[0] - y[0]) : [];
    const vs = pts.map((p) => p[1]); let mn = vs.length ? Math.floor(Math.min(...vs) - 0.5) : 16, mx = vs.length ? Math.ceil(Math.max(...vs) + 0.5) : 26; if (mx - mn < 4) mx = mn + 4;
    const Y = (v) => 8 + 82 * (1 - (v - mn) / (mx - mn)); let s = "";
    const st = mx - mn > 8 ? 4 : 2; for (let v = Math.ceil(mn / st) * st; v <= mx; v += st) s += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--l)"/><text x="20" y="${Y(v) + 4}" text-anchor="end">${v}°</text>`;
    // when it ran, coloured by what it was doing
    const runs = []; D.ac.forEach((p, i) => { const e = D.ac[i + 1] ? at(D.ac[i + 1]) : now, m = /^(off|unavailable|unknown)$/.test(p.s) ? null : p.s, l = runs[runs.length - 1]; if (!m) return; if (l && l.m === m && l.b >= at(p) - 1000) l.b = e; else runs.push({ m, a: at(p), b: e }); });
    s += `<line x1="${L}" x2="${R}" y1="93" y2="93" stroke="var(--l)" stroke-width="2"/>`;
    const col = (m) => (/cool$|dry/.test(m) && m !== "heat_cool" ? "var(--cold)" : m === "fan_only" ? "var(--success-color,#4caf50)" : "var(--hot)");
    for (const r of runs) { const x = X(r.a), w = Math.max(1.5, X(r.b) - x); s += `<rect x="${x}" y="8" width="${w}" height="84" fill="${col(r.m)}" opacity=".1"/><rect class="run" x="${x}" y="91" width="${w}" height="4" rx="1" fill="${col(r.m)}"/>`; }
    if (pts.length > 1) s += `<polyline points="${pts.map(([t, v]) => `${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(" ")}" fill="none" stroke="var(--hot)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    // energy by the hour; statistics lag, so the rest of today's total goes to the hour in progress
    const hrs = D.hours.map((x) => [+new Date(x.start), Math.max(0, x.change || 0)]), tot = this._n("energy"), hr = new Date(); hr.setMinutes(0, 0, 0);
    if (tot != null) { const done = hrs.filter((x) => x[0] < +hr).reduce((a, x) => a + x[1], 0), rest = tot - done; const keep = hrs.filter((x) => x[0] < +hr); if (rest > 0.04) keep.push([+hr, rest]); hrs.splice(0, hrs.length, ...keep); }
    const top = Math.max(0.5, ...hrs.map((x) => x[1]));
    for (const [t, v] of hrs) if (v > 0) { const x = X(t), w = Math.max(1.5, X(t + 36e5) - x - 2), hh = Math.max(1.5, v / top * 27); s += `<rect class="hr" data-t="${t}" x="${x + 1}" y="${132 - hh}" width="${w}" height="${hh}" rx="1.5" fill="var(--p)"/>`; }
    s += `<line x1="${L}" x2="${R}" y1="132.5" y2="132.5" stroke="var(--l)"/><text x="${L}" y="148">00:00</text><text x="${R}" y="148" text-anchor="end">now</text>`;
    const gap = now - t0 > 12 * 36e5 ? 6 : now - t0 > 5 * 36e5 ? 3 : 1;
    for (let i = gap; i < 24; i += gap) { const d = new Date(t0); d.setHours(i); if (X(+d) > 72 && X(+d) < 315) s += `<text x="${X(+d)}" y="148" text-anchor="middle">${String(i).padStart(2, "0")}:00</text>`; }
    const ms = runs.reduce((a, r) => a + r.b - r.a, 0), live = this._on && runs.length;
    const ran = !runs.length ? "Not on today" : runs.length === 1 ? (live ? `On since ${acTime(runs[0].a)}` : `On ${acTime(runs[0].a)} to ${acTime(runs[0].b)}`) : `On for ${acDur(ms)}`;
    this._plot = { t0, now, L, R, Y, pts, hrs };
    return `<div class="plot"><svg class="ch" viewBox="0 0 364 152" role="img" aria-label="Temperature and energy today">${s}</svg></div><div class="lg"><span><i style="width:12px;height:2px;background:var(--hot);vertical-align:middle"></i>${D.rm ? "Room" : "At the unit"}</span>${this._ids.energy ? `<span><i style="width:8px;height:8px;border-radius:2px;background:var(--p)"></i>Energy</span>` : ""}<span>${ran}</span></div>`;
  }
  _fort() {
    const by = new Map(this._data.days.map((x) => [new Date(x.start).toDateString(), Math.max(0, x.change || 0)])), days = [];
    for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); days.push([d, i ? by.get(d.toDateString()) || 0 : this._n("energy") ?? by.get(d.toDateString()) ?? 0]); }
    const top = Math.max(0.5, ...days.map((x) => x[1])), W = 26, best = days.reduce((a, x) => (x[1] > a[1] ? x : a)), u = this._s("energy")?.attributes.unit_of_measurement || "kWh"; let s = "";
    days.forEach(([d, v], i) => {
      const h = Math.max(1.5, v / top * 100), x = i * W;
      s += `<rect class="dy" x="${x + 4}" y="${126 - h}" width="${W - 8}" height="${h}" rx="3" fill="var(--p)" opacity="${i === 13 ? 1 : v ? 0.5 : 0.2}"/>`;
      if (v > top * 0.15) s += `<text class="v" x="${x + W / 2}" y="${120 - h}" text-anchor="middle">${v < 10 ? v.toFixed(1) : Math.round(v)}</text>`;
      s += `<text x="${x + W / 2}" y="148" text-anchor="middle">${d.toLocaleDateString([], { weekday: "narrow" })}</text>`;
    });
    const f = (v) => `${v.toFixed(1)} ${u}`;
    this._plot = { days };
    return `<div class="plot"><svg class="ch" viewBox="0 0 364 152" role="img" aria-label="Energy each day, last 14 days">${s}</svg></div><div class="lg"><span>${f(days.reduce((a, x) => a + x[1], 0))} in 14 days</span><span>${best[1] ? `Most: ${best[0].toLocaleDateString([], { weekday: "short" })} ${best[0].getDate()}, ${f(best[1])}` : ""}</span></div>`;
  }
}

if (!customElements.get("daikin-card")) {
  customElements.define("daikin-card", DaikinCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "daikin-card", name: "Daikin Card", description: "One air conditioner: slim when off, controls and energy when on", preview: true });
  console.info(`%c daikin-card %c ${AC_VERSION} `, "background:#0e182e;color:#6ab8ff", "");
}
