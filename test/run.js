// Simulated air con. node test/run.js  -> checks + screenshots in /tmp/ac-*.png
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../daikin-card.js"), "utf8");
const HTML = `<body style="margin:0;background:#0a1122;font-family:Inter,Roboto,sans-serif"><style>:root{--primary-color:#22d3ee;--primary-text-color:#e6edf7;--secondary-text-color:#a2b7d7;--divider-color:#1e2b4a;--success-color:#22c55e;--warning-color:#ffa600;--error-color:#ff716a}
.light{--primary-color:#009ac7;--primary-text-color:#141414;--secondary-text-color:#5e5e5e;--divider-color:#0002}</style><div id="w" style="padding:16px"></div><script>
customElements.define('ha-card',class extends HTMLElement{connectedCallback(){Object.assign(this.style,{display:'block',background:this.closest('.light')||this.getRootNode().host?.closest('.light')?'#fff':'#0e182e',borderRadius:'18px',border:'1px solid var(--divider-color)'})}});
${src.replace(/<\/script/g, "<\\/script")}
window.calls=[];const ID='climate.x',day=new Date();day.setHours(0,0,0,0);
window.S={[ID]:{state:'off',attributes:{hvac_modes:["heat_cool","off","cool","heat","dry","fan_only"],min_temp:16,max_temp:32,target_temp_step:.5,fan_modes:["auto","night","low","lowMedium","medium","mediumHigh","high"],preset_modes:["none","eco","boost","home"],swing_modes:["off","H","V","H+V","C","H+C"],current_temperature:25,temperature:22,fan_mode:"auto",preset_mode:"home",swing_mode:"H",supported_features:441}},
'sensor.x_daily_energy':{state:'2.8',attributes:{device_class:'energy',unit_of_measurement:'kWh'}},'sensor.x_lifetime':{state:'99',attributes:{device_class:'energy'}},'sensor.x_power':{state:'240',attributes:{device_class:'power',unit_of_measurement:'W'}},
'sensor.x_fanfreq':{state:'15.5',attributes:{unit_of_measurement:'Hz'}},'sensor.room':{state:'22.5',attributes:{}},'sensor.rate':{state:'14.1309',attributes:{unit_of_measurement:'p/kWh'}},'binary_sensor.door':{state:'off',attributes:{},last_changed:new Date().toISOString()},'timer.t':{state:'idle',attributes:{duration:'0:05:00'}}};
const ents={};for(const k of [ID,'sensor.x_daily_energy','sensor.x_lifetime','sensor.x_power','sensor.x_fanfreq'])ents[k]={device_id:'d'};
window.fail=false;window.lag=60;
window.push=()=>{const h={states:{...S},entities:ents,callService:async(d,s,x)=>{calls.push([d+'.'+s,x]);if(fail)throw Error('no');setTimeout(()=>{const a={...S[ID].attributes};let st=S[ID].state;
 if(s==='turn_on')st='heat';if(s==='set_hvac_mode')st=x.hvac_mode;if(s==='set_temperature')a.temperature=x.temperature;if(s==='set_fan_mode')a.fan_mode=x.fan_mode;if(s==='set_swing_mode')a.swing_mode=x.swing_mode;if(s==='set_preset_mode')a.preset_mode=x.preset_mode;
 S[ID]={state:st,attributes:a};if(d==='timer')S['timer.t']={state:'idle',attributes:{duration:'0:05:00'}};push()},lag)},
 callWS:async m=>{const N=Date.now(),at=f=>(+day+(N-day)*f)/1000;if(m.type.startsWith('history'))return m.entity_ids[0]===ID?{[ID]:[{s:'off',a:{current_temperature:20},lu:+day/1000},{s:'heat',a:{current_temperature:17},lu:at(.6)},{s:'heat',a:{current_temperature:24},lu:at(.65)},{s:'off',a:{current_temperature:25},lu:at(.95)}]}:{'sensor.room':[{s:'19',lu:+day/1000},{s:'17',lu:at(.6)},{s:'21',lu:at(.7)},{s:'22.5',lu:at(.95)}]};
  if(m.period==='hour'){const n=new Date().getHours();return{'sensor.x_daily_energy':[{start:+day+Math.max(0,n-2)*36e5,change:1.2},{start:+day+Math.max(0,n-1)*36e5,change:.6}]}}
  return{'sensor.x_daily_energy':[1.4,2.0,0,0,2.6,3.1,1.8,2.2,0,0.4,1.5,2.9,2.4].map((change,i)=>{const d=new Date(day);d.setDate(d.getDate()-13+i);return{start:+d,change}})}}};
 document.querySelectorAll('daikin-card').forEach(c=>c.hass=h)};
window.add=(cfg,cls)=>{const d=document.createElement('div');d.className=cls||'';const c=document.createElement('daikin-card');c.setConfig({entity:ID,...cfg});d.append(c);w.replaceChildren(d);window.C=c;window.$=s=>c.shadowRoot.querySelector(s);push()};
</script>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 424, height: 760 }, deviceScaleFactor: 2 }); let bad = 0, errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); await p.setContent(HTML);
  const ok = (n, v, got) => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", n, v ? "" : JSON.stringify(got)); };
  const E = (f, x) => p.evaluate(f, x), W = (t) => p.waitForTimeout(t), last = () => E(() => calls[calls.length - 1]), H = () => E(() => C.offsetHeight), tx = (s) => E((q) => $(q).textContent, s);
  const full = { room: "sensor.room", rate: "sensor.rate", door: "binary_sensor.door", timer: "timer.t" }, B = (l) => p.getByRole("button", { name: l, exact: true });
  await E((c) => add(c), full); await W(100);
  const slim = await H(); ok("slim when off", slim <= 72, slim); ok("finds today's energy, not lifetime", (await tx(".en")).startsWith("2.8 kWh"), await tx(".en")); ok("says Off only", (await tx(".st")) === "Off");
  await p.screenshot({ path: "/tmp/ac-off.png" });
  await E(() => $(".pw").click()); await W(450); ok("power uses turn_on", (await last())[0] === "climate.turn_on"); ok("opens out", (await H()) > 300, await H()); ok("cost", (await tx(".ec")) === "240 W · 3p an hour", await tx(".ec"));
  await p.screenshot({ path: "/tmp/ac-on.png" });
  let r = await E(() => { const x = $(".dot").getBoundingClientRect(), s = $(".scale").getBoundingClientRect(); return { x: x.x + 22, y: x.y + 22, w: s.width, l: s.x }; }), n = await E(() => calls.length);
  await p.mouse.click(r.l + r.w * 0.9, r.y); await p.mouse.click(r.x, r.y); await W(100); ok("a tap on the scale or dot changes nothing", (await E(() => calls.length)) === n);
  await p.mouse.move(r.x, r.y); await p.mouse.down(); await p.mouse.move(r.x + r.w / 12 * 2, r.y, { steps: 6 }); ok("nothing sent mid-drag", (await E(() => calls.length)) === n); await p.mouse.up(); await W(120);
  ok("drag sets 24", (await last())[1].temperature === 24, await last()); ok("one call per drag", (await E(() => calls.length)) === n + 1);
  await E(() => { $(".dot").focus(); }); await p.keyboard.press("ArrowLeft"); await W(120); ok("arrow key sets 23.5", (await last())[1].temperature === 23.5, await last());
  n = await E(() => calls.length); await E(() => { C._fan.click(); C._fan.click(); C._fan.click(); }); ok("fan shows choice at once", (await E(() => C._fan.children[1].textContent)) === "Fan 2"); await W(900); ok("three fan taps send one call", (await E(() => calls.length)) === n + 1 && (await last())[1].fan_mode === "lowMedium", await last());
  await B("Up-down").click(); await W(120); ok("H then V is H+V", (await last())[1].swing_mode === "H+V", await last()); await B("Comfort").click(); await W(120); ok("comfort replaces V", (await last())[1].swing_mode === "H+C", await last()); await B("Left-right").click(); await W(120); ok("then C", (await last())[1].swing_mode === "C", await last()); await B("Comfort").click(); await W(120); ok("then off", (await last())[1].swing_mode === "off", await last());
  await B("Eco").click(); await W(120); ok("eco", (await last())[1].preset_mode === "eco"); await B("Eco").click(); await W(120); ok("eco off goes to home", (await last())[1].preset_mode === "home", await last());
  await E(() => { fail = true; }); await B("Cool").click(); await W(100); ok("refused: red, and stays Heat", await E(() => !!$(".modes .no") && $(".modes .on").textContent === "Heat")); await E(() => { fail = false; });
  await B("Dry").click(); await W(150); ok("dry has no target", (await tx(".num")) === "–"); await B("Cool").click(); await W(150);
  await E(() => { S["sensor.room"] = { state: "26.5", attributes: {} }; S["sensor.x_power"] = { state: "1900", attributes: { device_class: "power", unit_of_measurement: "W" } }; push(); }); await p.screenshot({ path: "/tmp/ac-cool.png" });
  // door
  const door = (s, ago) => E(([s, ago]) => { S["binary_sensor.door"] = { state: s, attributes: {}, last_changed: new Date(Date.now() - ago).toISOString() }; push(); }, [s, ago]), timer = (left) => E((l) => { S["timer.t"] = { state: "active", attributes: { duration: "0:05:00", finishes_at: new Date(Date.now() + l * 1000).toISOString() } }; push(); }, left), dOpen = () => E(() => $("#door").classList.contains("open"));
  await door("on", 3000); ok("quiet for a quick trip", !(await dOpen())); await door("on", 15000); await timer(270); await W(2300); ok("counts down", /^Door open, off in 4:2[789]$/.test(await tx(".dm")), await tx(".dm")); await W(300); await p.screenshot({ path: "/tmp/ac-door.png" });
  await B("Keep on").click(); await W(200); ok("keep on cancels the timer", (await last())[0] === "timer.cancel"); ok("says staying on", (await tx(".dm")) === "Door open, staying on", await tx(".dm"));
  await door("off", 0); await W(300); ok("door shut hides it", !(await dOpen())); ok("no clock left running", await E(() => C._tick == null));
  await door("on", 300000); await timer(1); await W(1200); await E(() => { S["timer.t"] = { state: "idle", attributes: { duration: "0:05:00" } }; push(); }); ok("finished says turning off", (await tx(".dm")) === "Door open, turning off", await tx(".dm")); await door("off", 0);
  // the scale's top
  { const tk = () => E(() => [...C.shadowRoot.querySelectorAll(".tk")].map((n) => n.textContent).join(" ")), set = (t) => E((v) => { const a = { ...S["climate.x"].attributes, temperature: v }; S["climate.x"] = { state: "cool", attributes: a }; push(); }, t);
    ok("scale stops at 28", (await tk()) === "16° 19° 22° 25° 28°", await tk()); await set(30); ok("stretches for a higher target", (await tk()) === "16° 20° 24° 28° 32°", await tk()); await set(23.5); ok("and back", (await tk()).endsWith("28°"), await tk());
    await E((c) => add({ ...c, max_temp: 26 }), full); await W(100); ok("max_temp sets it", (await tk()).endsWith("26°"), await tk()); await E((c) => add(c), full); await W(100); }
  // fan bars on auto
  { const bars = () => E(() => $(".lv").querySelectorAll(".on").length + ($(".lv").classList.contains("soft") ? " soft" : "")), hz = (v, m = "auto") => E(([v, m]) => { S["sensor.x_fanfreq"] = { state: v, attributes: { unit_of_measurement: "Hz" } }; S["climate.x"] = { state: "heat", attributes: { ...S["climate.x"].attributes, fan_mode: m } }; push(); }, [v, m]);
    for (const [v, n] of [["0.0", "0 soft"], ["5.8", "1 soft"], ["11.2", "2 soft"], ["15.5", "3 soft"], ["19.8", "4 soft"], ["24.0", "5 soft"], ["unavailable", "0 soft"]]) { await hz(v); ok(`auto at ${v}`, (await bars()) === n, await bars()); await W(450); await p.locator("daikin-card").screenshot({ path: `/tmp/ac-fan-${v}.png` }); }
    await hz("19.8", "low"); ok("a set speed shows itself", (await bars()) === "1", await bars()); }
  // history
  await E(() => { const a = S["climate.x"].attributes; S["climate.x"] = { state: "off", attributes: a }; push(); }); await W(300); ok("back to slim", (await H()) === slim, await H());
  await B("History").click(); await W(400); ok("one run today", (await E(() => $(".body").querySelectorAll(".run").length)) === 1); ok("run in words", /^On \d\d:\d\d to \d\d:\d\d$/.test(await tx(".lg span:last-child")), await tx(".lg span:last-child")); await p.screenshot({ path: "/tmp/ac-day.png" });
  const over1 = async (f) => { const r = await E(() => { const q = $(".plot svg").getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; }); await p.mouse.move(r[0] + r[2] * f, r[1] + r[3] * .5); await W(200); return E(() => [...C.shadowRoot.querySelectorAll(".tip > *")].map((n) => n.textContent)); };
  const inside = () => E(() => { const a = $(".tip").getBoundingClientRect(), b = $(".plot").getBoundingClientRect(); return a.left >= b.left && a.right <= b.right; });
  for (const f of [0.1, 0.49, 0.51, 0.97]) { const t = await over1(f); ok(`hover ${f}`, t.length === 3 && /^\d\d:\d\d$/.test(t[0]) && /^\d+\.\d°$/.test(t[1]) && /^\d\.\d\d kWh, \d\d:00 to (now|\d\d:00)$/.test(t[2]) && await inside(), t); }
  await E(() => C._draw()); ok("a redraw keeps one line", (await E(() => [$(".body").querySelectorAll(".hv").length, $(".body").querySelectorAll(".tip").length].join())) === "1,1");
  await over1(0.93); await p.screenshot({ path: "/tmp/ac-hover.png" }); await p.mouse.move(2, 690); await W(200); ok("and goes when the mouse leaves", !(await E(() => $(".tip"))));
  await E(() => $(".en").click()); await W(200); ok("energy opens 14 days", (await tx(".lg")).startsWith("23.1 kWh in 14 days"), await tx(".lg")); await p.screenshot({ path: "/tmp/ac-fort.png" }); { const t = await over1(0.3); ok("hover a day", t.length === 2 && t[1] === "2.6 kWh" && await inside(), t); await p.screenshot({ path: "/tmp/ac-hover14.png" }); await p.mouse.move(2, 690); } await E(() => $(".en").click()); await W(300); ok("and closes", (await H()) === slim);
  // bare config, unavailable, narrow, light
  await E(() => { S["climate.x"] = { state: "heat", attributes: S["climate.x"].attributes }; add({}); }); await W(300); ok("bare config works", (await tx(".ec")) === "1.9 kW", await tx(".ec"));
  await p.setViewportSize({ width: 340, height: 700 }); await E((c) => add(c, "light"), full); await W(300); await p.screenshot({ path: "/tmp/ac-light.png" });
  const over = await E(() => [...C.shadowRoot.querySelectorAll(".btn")].filter((b) => b.offsetWidth && b.scrollWidth > b.clientWidth + 6).map((b) => b.getAttribute("aria-label") || b.textContent)); ok("buttons fit at 308px", !over.length, over); const spill = () => E(() => [...C.shadowRoot.querySelectorAll(".opts .btn")].filter((b) => b.offsetWidth && b.getBoundingClientRect().right > $(".opts").getBoundingClientRect().right - 13).length); ok("air buttons stay inside", (await spill()) === 0);
  const fw = async (w) => { await p.setViewportSize({ width: w, height: 700 }); await W(100); return E(() => $(".fan").offsetWidth); }; const f1 = await fw(424), f2 = await fw(700); ok("fan button keeps its width", f1 === f2 && f1 < 100, [f1, f2]); ok("still inside when wide", (await spill()) === 0); await p.setViewportSize({ width: 340, height: 700 }); await W(100);
  await E(() => { S["climate.x"] = { state: "unavailable", attributes: {} }; push(); }); await W(300); ok("unavailable is slim", (await H()) === slim && (await tx(".st")) === "Unavailable");
  ok("no page errors", !errs.length, errs); console.log(bad ? `${bad} FAILED` : "all passed"); await b.close(); process.exit(bad ? 1 : 0);
})();
