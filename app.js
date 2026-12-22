"use strict";
const KEY = "medishelf.v1";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- state ---------- */
let state, lang = "en", size = "1", sound = "on", query = "", run = null;
let place = 0, swing = true, openId = null, bought = new Set();
try {
  state = JSON.parse(localStorage.getItem(KEY));
  lang = localStorage.getItem(KEY + ".lang") || "en";
  size = localStorage.getItem(KEY + ".size") || "1";
  sound = localStorage.getItem(KEY + ".sound") || "on";
} catch (e) { /* storage unavailable */ }
if (!state || !Array.isArray(state.meds)) state = sampleData();

const toastEl = $("#toast");
function save() {
  $("button", toastEl)?.remove(); // an older Undo must not roll back newer changes
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast(t("Could not save. Browser storage is full or blocked.")); }
}
function pref(k, v) { try { localStorage.setItem(KEY + "." + k, v); } catch (e) {} }

/* ---------- Hindi interface (medicine notes stay in English until reviewed) ---------- */
const HI = {
  "Using as":"उपयोगकर्ता", "Cabinet":"अलमारी", "Tidy up":"सफ़ाई", "Shelf check":"जाँच", "Family":"परिवार",
  "Where is it?":"दवा कहाँ रखी है?", "Search by medicine name or salt":"दवा या साल्ट का नाम लिखें", "Add medicine":"दवा जोड़ें", "All places":"सभी जगह",
  "Expired":"एक्सपायर", "Expires soon":"जल्द एक्सपायर", "Running low":"कम बची है", "Out of stock":"खत्म", "Prescription":"पर्ची वाली दवा", "In date":"ठीक है",
  "Exp":"एक्सपायरी", "Stored in":"यहाँ रखी है", "Read aloud":"पढ़कर सुनाएँ", "Stop reading":"पढ़ना रोकें", "Edit":"बदलें", "Delete":"हटाएँ", "Close":"बंद करें",
  "Save":"सहेजें", "Cancel":"रद्द करें", "Uses and warnings":"उपयोग और सावधानियाँ", "Back to the pack":"पैक पर वापस", "Uses":"उपयोग", "Warnings":"सावधानियाँ", "Source":"स्रोत",
  "Move to":"यहाँ रखें", "Undo":"वापस लें", "Set aside for disposal":"फेंकने के लिए अलग रखें", "Cabinet readiness":"अलमारी की तैयारी",
  "Shopping list":"खरीदने की सूची", "Copy list":"सूची कॉपी करें", "Start check":"जाँच शुरू करें", "It is here":"यहाँ है", "Not found":"नहीं मिली", "Skip":"छोड़ें", "Back one":"पिछला",
  "Sound on":"आवाज़ चालू", "Sound off":"आवाज़ बंद",
  "MediShelf does not suggest medicines or doses. Ask a doctor or pharmacist before taking anything. In an emergency in India, call 112.":"MediShelf कोई दवा या खुराक नहीं सुझाता। दवा लेने से पहले डॉक्टर या फार्मासिस्ट से पूछें। आपातकाल में 112 पर कॉल करें।",
  "Prototype: data is saved only in this browser.":"प्रोटोटाइप: जानकारी केवल इसी ब्राउज़र में सहेजी जाती है।"
};
const t = s => (lang === "hi" && HI[s]) || s;

/* ---------- derived ---------- */
const me = () => state.members.find(m => m.id === state.me) || state.members[0];
const canEdit = () => me().role === "edit";
const lock = () => (canEdit() ? "" : "disabled");
const byId = id => state.meds.find(m => m.id === id);
const ref = m => (Object.hasOwn(REFERENCES, m.ref) ? REFERENCES[m.ref] : null);
const daysLeft = med => { const [y, m] = med.expiry.split("-").map(Number); const now = new Date(); now.setHours(0,0,0,0); return Math.round((new Date(y, m, 0) - now) / 864e5); };
const isExpired = m => daysLeft(m) < 0;
const isSoon = m => !isExpired(m) && daysLeft(m) <= 60;
const isLow = m => m.qty <= m.low;
const fmtExp = m => { const [y, mo] = m.expiry.split("-").map(Number); return new Date(y, mo - 1).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { month: "short", year: "numeric" }); };
const fmtDay = at => new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const issues = () => state.meds.filter(m => isExpired(m) || isSoon(m) || isLow(m));
const duplicates = () => Object.entries(REFERENCES).map(([k, r]) => [r, state.meds.filter(m => m.ref === k && m.qty > 0 && !isExpired(m))]).filter(([, a]) => a.length > 1);
const places = () => [...new Set([...state.locations, ...state.meds.map(m => m.location)])];
const q = () => query.trim().toLowerCase();
const matches = m => [m.name, m.location, m.forWhom, ref(m)?.name].join(" ").toLowerCase().includes(q());

function tags(m) {
  let h = "";
  if (isExpired(m)) h += `<span class="tag bad">${t("Expired")}</span>`;
  else if (isSoon(m)) h += `<span class="tag warn">${t("Expires soon")}</span>`;
  if (m.qty <= 0) h += `<span class="tag bad">${t("Out of stock")}</span>`;
  else if (isLow(m)) h += `<span class="tag warn">${t("Running low")}</span>`;
  return h || `<span class="tag ok">${t("In date")}</span>`;
}
function logIt(text) { state.log.unshift({ who: me().name, text, at: Date.now() }); state.log.length = Math.min(state.log.length, 40); }

/* ---------- feedback: toast, sound, confetti ---------- */
function toast(msg, undo) {
  (dlg.open ? dlg : document.body).appendChild(toastEl);
  toastEl.textContent = msg;
  if (undo) { const b = document.createElement("button"); b.className = "btn quiet"; b.textContent = t("Undo"); b.onclick = () => { toastEl.classList.remove("show"); undo(); }; toastEl.appendChild(b); }
  toastEl.classList.add("show"); clearTimeout(toast.id); toast.id = setTimeout(() => toastEl.classList.remove("show"), undo ? 6000 : 2600);
}
/* one change with an Undo */
function commit(logText, change, msg) {
  const before = JSON.stringify(state);
  change(); logIt(logText); save(); render();
  toast(msg, () => { state = JSON.parse(before); save(); render(); if (dlg.open && openId) showMed(openId); });
}
let audio;
function beep(freq, to = freq, dur = .09) {
  if (sound !== "on") return;
  try {
    audio ||= new AudioContext(); audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), now = audio.currentTime;
    o.frequency.setValueAtTime(freq, now); o.frequency.exponentialRampToValueAtTime(to, now + dur);
    g.gain.setValueAtTime(.12, now); g.gain.exponentialRampToValueAtTime(.001, now + dur);
    o.connect(g).connect(audio.destination); o.start(now); o.stop(now + dur);
  } catch (e) { /* no audio */ }
}
function confetti() {
  for (let i = 0; i < 45; i++) {
    const c = document.createElement("i"); c.className = "confetti";
    c.style.cssText = `left:${Math.random() * 100}vw;background:${["#0b6b4f","#e89a12","#c8323c","#2f5d9e","#fff"][i % 5]};animation-delay:${Math.random() * .5}s`;
    document.body.appendChild(c); setTimeout(() => c.remove(), 2500);
  }
}

/* ---------- cabinet view ---------- */
function item(m) {
  const found = q() ? (matches(m) ? "found" : "dim") : "";
  return `<div class="slot"><button class="item ${m.rx ? "rx" : ""} ${isExpired(m) ? "expired" : ""} ${found}" data-open="${m.id}" data-drag="${m.id}">
    ${packArt(m)}<span class="label"><strong>${esc(m.name)}</strong><small>${m.qty} ${esc(m.unit)}, ${t("Exp").toLowerCase()} ${fmtExp(m)}</small>${tags(m)}</span></button></div>`;
}
function placeRow() {
  return places().map((loc, i) => {
    const list = state.meds.filter(m => m.location === loc), bad = list.filter(m => isExpired(m) || isSoon(m) || isLow(m)).length;
    const cls = q() ? (list.some(matches) ? "hit" : "dim") : "";
    return `<button class="place ${cls}" data-place="${i}" aria-pressed="${place === i}">${placeArt(loc)}<strong>${esc(loc)}</strong><span class="muted">${list.length} item${list.length === 1 ? "" : "s"}</span>${bad ? `<span class="dot" title="${bad} need attention">${bad}</span>` : ""}</button>`;
  }).join("") + `<button class="place" data-place="all" aria-pressed="${place === "all"}">${placeArt("shelves")}<strong>${t("All places")}</strong><span class="muted">${state.meds.length} items</span></button>`;
}
function cabinet(loc) {
  const list = state.meds.filter(m => m.location === loc), last = state.checks[loc];
  return `<section class="cabinet"><div class="cab-head"><h2>${esc(loc)}</h2><span>${last ? `Checked ${fmtDay(last.at)} by ${esc(last.who)}` : "Not checked yet"}</span></div>
    <div class="inside">${list.length ? `<div class="items">${list.map(item).join("")}</div>` : `<p class="muted">Nothing stored here yet. Add a medicine, or drag one in from another place.</p>`}</div>
    ${swing ? '<div class="door l"></div><div class="door r"></div>' : ""}</section>`;
}
function stage() {
  const all = places();
  return place === "all" ? all.map(cabinet).join("") : cabinet(all[place] ?? all[0] ?? "Cabinet");
}
function answer() {
  if (!q()) return "";
  const hits = state.meds.filter(matches);
  if (!hits.length) return "No medicine by that name at home. Search uses names, salts, places and people, not symptoms.";
  return hits.length === 1 ? `${esc(hits[0].name)} is in: ${esc(hits[0].location)}` : `${hits.length} packs found. Look for the glowing places.`;
}
/* search: jump to a place that holds a match, without redrawing the search box */
function searchChanged() {
  if (q() && place !== "all") {
    const all = places(), here = state.meds.some(m => m.location === all[place] && matches(m)), hit = state.meds.find(matches);
    swing = !here && !!hit; if (swing) place = all.indexOf(hit.location);
  } else swing = false;
  $("#places").innerHTML = placeRow(); $("#stage").innerHTML = stage(); $("#answer").innerHTML = answer(); swing = false;
}

const views = {
  cabinet() {
    const total = state.meds.length, ok = state.meds.filter(m => !isExpired(m) && !isLow(m)).length, pct = total ? Math.round(ok / total * 100) : 0;
    return `<div class="hero"><div class="hero-search"><h1>${t("Where is it?")}</h1>
        <input class="search" id="q" type="search" placeholder="${t("Search by medicine name or salt")}" aria-label="${t("Search by medicine name or salt")}" value="${esc(query)}"></div>
      <a class="ready" href="#alerts"><span class="ring" style="--p:${pct}"><b>${pct}%</b></span><span><strong>${t("Cabinet readiness")}</strong><br><span class="muted">${ok} of ${total} in date and stocked</span></span></a></div>
      <p class="answer" id="answer" role="status">${answer()}</p>
      <div class="places" id="places">${placeRow()}</div>
      <div class="row between" style="margin-bottom:.9rem"><span class="muted">Tap a pack to open it. Drag it (on a phone, press and hold) to move it.${state.sample ? " These are sample medicines." : ""}</span><button class="btn" data-act="add" ${lock()}>${t("Add medicine")}</button></div>
      <div id="stage">${stage()}</div>`;
  },
  alerts() {
    const row = (m, action) => `<li data-row="${m.id}"><span class="mini">${packArt(m)}<span><strong>${esc(m.name)}</strong><br><span class="muted">${esc(m.location)}, exp ${fmtExp(m)}, ${m.qty} ${esc(m.unit)}</span></span></span>${action}</li>`;
    const open = m => `<button class="btn quiet" data-open="${m.id}">Open</button>`;
    const gone = state.meds.filter(isExpired), soon = state.meds.filter(isSoon), buy = state.meds.filter(m => isLow(m) || isExpired(m));
    const dup = duplicates().map(([r, a]) => `<li><span><strong>${esc(r.name)}</strong> is in ${a.length} packs: ${a.map(m => esc(m.name)).join(" and ")}. Taking both together can mean a double dose.</span></li>`).join("");
    const left = (gone.length ? `<div class="panel"><h2>${t("Expired")}</h2><p class="muted">Do not use these. Set them aside, then ask a pharmacist how to dispose of them.</p><ul class="lines">${gone.map(m => row(m, `<button class="btn danger" data-act="dispose" data-id="${m.id}" ${lock()}>${t("Set aside for disposal")}</button>`)).join("")}</ul></div>` : "")
      + (soon.length ? `<div class="panel"><h2>${t("Expires soon")}</h2><p class="muted">Within the next 60 days.</p><ul class="lines">${soon.map(m => row(m, open(m))).join("")}</ul></div>` : "")
      + (dup ? `<div class="panel"><h2>Same salt in more than one pack</h2><ul class="lines">${dup}</ul></div>` : "");
    return `<h1>${t("Tidy up")}</h1><div class="cols"><div>${left || `<div class="panel"><span class="stamp">All clear</span><p>Nothing is expired or close to expiry.</p></div>`}</div>
      <div class="panel"><h2>${t("Shopping list")}</h2><p class="muted">Low or expired items. Tick them off at the shop. Check prescription items with the doctor or pharmacist.</p>
      ${buy.length ? `<ul class="lines">${buy.map(m => `<li class="${bought.has(m.id) ? "done" : ""}"><label class="row"><input type="checkbox" class="tick" data-buy="${m.id}" ${bought.has(m.id) ? "checked" : ""}><span>${esc(m.name)} ${esc(m.strength)}${m.rx ? ` (${t("Prescription")})` : ""}</span></label><button class="btn quiet" data-act="edit" data-id="${m.id}" ${lock()}>Restocked</button></li>`).join("")}</ul><p><button class="btn" data-act="copylist">${t("Copy list")}</button></p>` : "<p>Nothing to buy.</p>"}</div></div>`;
  },
  check() {
    if (run && run.i < run.ids.length) {
      const m = byId(run.ids[run.i]);
      return `<h1>${t("Shelf check")}: ${esc(run.loc)}</h1><div class="bar-track"><i style="width:${run.i / run.ids.length * 100}%"></i></div>
        <p class="muted">Pack ${run.i + 1} of ${run.ids.length}. Swipe the card right if it is there, left if it is not.</p>
        <div class="deck"><div class="swipe" id="card"><span class="verdict yes">${t("It is here")}</span><span class="verdict no">${t("Not found")}</span>
          ${packArt(m)}<h2>${esc(m.name)} ${esc(m.strength)}</h2><p>Expiry on the pack should read <strong>${fmtExp(m)}</strong></p>${tags(m)}
          <div class="stepper"><button class="btn quiet" data-step="-1" aria-label="One fewer">−</button><output id="count">${run.count}</output><button class="btn quiet" data-step="1" aria-label="One more">+</button></div>
          <p class="muted">${esc(m.unit)} counted</p></div></div>
        <div class="row" style="justify-content:center;margin-top:2rem"><button class="btn danger" data-act="missing">${t("Not found")}</button><button class="btn" data-act="here">${t("It is here")}</button><button class="btn quiet" data-act="skip">${t("Skip")}</button><button class="btn quiet" data-act="back" ${run.i ? "" : "disabled"}>${t("Back one")}</button></div>`;
    }
    const done = run ? `<div class="panel" style="text-align:center"><span class="stamp">Checked</span><h2 style="margin-top:1rem">${esc(run.loc)}</h2><p style="margin-inline:auto">${run.ok} confirmed, ${run.missing.length} not found, ${run.skipped} skipped.</p>${run.missing.length ? `<p style="margin-inline:auto">Look for: <strong>${run.missing.map(esc).join(", ")}</strong></p>` : ""}</div>` : "";
    return `<h1>${t("Shelf check")}</h1><p>Stand at one storage place and go through its packs, one card at a time.</p>${done}
      <div class="places">${state.locations.map((loc, i) => { const n = state.meds.filter(m => m.location === loc).length, c = state.checks[loc];
        return `<button class="place" data-check="${i}" ${n && canEdit() ? "" : "disabled"}>${placeArt(loc)}<strong>${esc(loc)}</strong><span class="muted">${n} to check</span><span class="muted">${c ? "Last " + fmtDay(c.at) : "Never checked"}</span></button>`; }).join("")}</div>`;
  },
  family() {
    const colour = i => ["#0b6b4f","#8b522c","#2f5d9e","#6a4c93","#a5333b"][i % 5];
    return `<h1>${t("Family")}</h1><div class="panel"><h2>Who is using MediShelf?</h2><div class="row" style="margin-top:.6rem">${state.members.map((m, i) => `<button class="person" data-member="${m.id}" aria-pressed="${m.id === me().id}"><span class="avatar" style="background:${colour(i)}">${esc(m.name[0]?.toUpperCase())}</span><strong>${esc(m.name)}</strong><span class="muted">${m.role === "edit" ? "Can update" : "View only"}</span></button>`).join("")}</div>
        <form id="addMember" class="row" style="margin-top:.8rem"><input name="name" placeholder="Name" aria-label="Name" required maxlength="30" ${lock()}><select name="role" aria-label="Access" ${lock()}><option value="edit">Can update</option><option value="view">View only</option></select><button class="btn" ${lock()}>Add person</button></form>
        <p class="muted">This prototype has no sign-in or syncing yet, so these roles show how access will work and do not protect data.</p></div><div class="cols">
      <div class="panel"><h2>Recent changes</h2>${state.log.length ? `<ul class="lines">${state.log.slice(0, 12).map(e => `<li><span><strong>${esc(e.who)}</strong> ${esc(e.text)}</span><span class="muted">${new Date(e.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span></li>`).join("")}</ul>` : "<p>Changes made by anyone will appear here.</p>"}</div>
      <div><div class="panel"><h2>Storage places</h2><p>${state.locations.map(esc).join(", ")}</p><form id="addPlace" class="row"><input name="place" placeholder="e.g. Pooja room shelf" aria-label="New storage place" required maxlength="40" ${lock()}><button class="btn" ${lock()}>Add place</button></form></div>
      <div class="panel"><h2>Backup</h2><p class="muted">Copy your data to keep it or move it to another device.</p><div class="row"><button class="btn quiet" data-act="backup">Copy backup</button><button class="btn quiet" data-act="restore" ${lock()}>Restore backup</button><button class="btn danger" data-act="clear" ${lock()}>Remove all medicines</button></div></div></div></div>`;
  }
};
const TABS = [["cabinet","Cabinet"],["alerts","Tidy up"],["check","Shelf check"],["family","Family"]];
const current = () => { const h = location.hash.slice(1); return views[h] ? h : "cabinet"; };

function render() {
  const v = current(), n = issues().length;
  document.documentElement.lang = lang;
  document.documentElement.style.setProperty("--scale", size);
  $$("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
  $$("[data-size]").forEach(b => b.setAttribute("aria-pressed", b.dataset.size === size));
  $("#lang").textContent = lang === "en" ? "हिन्दी" : "English";
  $("#sound").textContent = t(sound === "on" ? "Sound on" : "Sound off");
  $("#who").innerHTML = state.members.map(m => `<option value="${m.id}" ${m.id === me().id ? "selected" : ""}>${esc(m.name)}${m.role === "view" ? " (view only)" : ""}</option>`).join("");
  $("#tabs").innerHTML = TABS.map(([k, l]) => `<a href="#${k}" ${k === v ? 'aria-current="page"' : ""}>${t(l)}${k === "alerts" && n ? `<span class="count">${n}</span>` : ""}</a>`).join("");
  $("#view").innerHTML = views[v]();
  swing = false;
}

/* ---------- dialogs ---------- */
const dlg = $("#dlg");
function openDialog(html) {
  const keep = toastEl.parentNode === dlg; // redrawing the dialog must not drop the Undo
  dlg.innerHTML = `<div class="sheet">${html}</div>`;
  if (keep) dlg.appendChild(toastEl);
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener("close", () => { window.speechSynthesis?.cancel(); openId = null; document.body.appendChild(toastEl); });

/* tablet positions that are already empty, kept in step with the quantity */
function holes(m, cap) {
  const set = new Set((Array.isArray(m.holes) ? m.holes : []).filter(i => Number.isInteger(i) && i < cap));
  for (let i = cap - 1; i >= 0 && cap - set.size > m.qty; i--) set.add(i);
  for (const i of [...set]) { if (cap - set.size >= m.qty) break; set.delete(i); }
  return set;
}
function showMed(id, back = false, flipped = false) {
  const m = byId(id); if (!m) return dlg.close();
  openId = id;
  const r = ref(m), cap = capOf(m), usable = canEdit() && !isExpired(m), pills = (m.form === "Tablet" || m.form === "Capsule") && cap <= 30;
  const empty = pills ? holes(m, cap) : null;
  const front = `<div class="where">${placeArt(m.location)}<div><small>${t("Stored in")}</small>${esc(m.location)}</div></div>
    ${m.photo ? `<p><img src="${esc(m.photo)}" alt="Photo of ${esc(m.name)}" style="max-width:100%;max-height:12rem;border-radius:12px"></p>` : ""}
    ${isExpired(m) ? `<p class="tag bad">This pack has expired. Do not use it.</p>` : ""}
    ${pills ? `<p><strong>${m.qty} ${esc(m.unit)} left.</strong> ${usable ? "Tap a tablet when you take one out of the strip." : ""}</p>
      <div class="blister ${m.form === "Capsule" ? "caps" : ""}">${Array.from({ length: cap }, (_, i) => `<button class="pocket ${empty.has(i) ? "gone" : ""}" data-pop="${i}" aria-label="${empty.has(i) ? "Empty" : "Take out one"}" ${usable && !empty.has(i) ? "" : "disabled"}></button>`).join("")}</div>`
    : `<div class="row">${packArt(m)}<p><strong>${m.qty} ${esc(m.unit)} left</strong></p><button class="btn" data-act="use" data-id="${id}" ${usable && m.qty > 0 ? "" : "disabled"}>Used 1</button></div>`}
    <p class="muted">${t("Exp")} ${fmtExp(m)}. For: ${esc(m.forWhom || "not set")}.${m.rx ? " " + t("Prescription") + "." : ""}${m.notes ? " Note: " + esc(m.notes) : ""}</p>
    ${canEdit() ? `<h3>${t("Move to")}</h3><div class="chips">${state.locations.filter(l => l !== m.location).map(l => `<button class="btn quiet" data-move="${state.locations.indexOf(l)}">${esc(l)}</button>`).join("")}</div>` : ""}`;
  const about = r ? `<h3>${t("Uses")}</h3><p>${r.uses}</p><h3>${t("Warnings")}</h3><ul>${r.warnings.map(w => `<li>${w}</li>`).join("")}</ul>
      <p class="muted">${t("Source")}: <a href="${r.url}" target="_blank" rel="noopener">${r.source}, ${r.name}</a>. Page revised ${r.revised}. Summary not yet reviewed by a pharmacist.</p>`
    : `<p>There is no checked information for this medicine yet. Read the leaflet in the pack or ask a pharmacist.</p>`;
  openDialog(`<h1>${esc(m.name)} <span class="muted">${esc(m.strength)}</span></h1>${tags(m)}
    <div class="row" style="margin-top:.7rem"><button class="btn" data-act="flip" data-id="${id}" data-back="${back ? 1 : ""}">${t(back ? "Back to the pack" : "Uses and warnings")}</button><button class="btn quiet" data-act="read" data-id="${id}">${t("Read aloud")}</button></div>
    <div class="${flipped ? "flip" : ""}">${back ? about : front}</div>
    <div class="row between" style="margin-top:1.2rem"><span class="row"><button class="btn quiet" data-act="edit" data-id="${id}" ${lock()}>${t("Edit")}</button><button class="btn danger" data-act="del" data-id="${id}" ${lock()}>${t("Delete")}</button></span><button class="btn quiet" data-act="close">${t("Close")}</button></div>`);
  if (dlg.contains(document.activeElement) === false) $('[data-act="close"]', dlg)?.focus();
}
function takeOne(id, index) {
  const m = byId(id);
  if (!m || !canEdit() || isExpired(m) || m.qty <= 0) return;
  commit(`used 1 of ${m.name}`, () => {
    const cap = capOf(m);
    if (cap <= 30) { const e = holes(m, cap); if (index !== undefined) e.add(index); m.holes = [...e]; }
    m.pack = cap; m.qty -= 1;
  }, `Took out 1. ${m.qty - 1} left.`);
  showMed(id);
}
function move(id, loc) {
  const m = byId(id);
  if (!m || !canEdit() || m.location === loc) return;
  commit(`moved ${m.name} to ${loc}`, () => m.location = loc, `${m.name} moved to ${loc}`);
  beep(300, 520);
}
function dispose(id) {
  const m = byId(id);
  if (!m || !canEdit() || !isExpired(m)) return;
  commit(`set aside expired ${m.name} for disposal`, () => state.meds = state.meds.filter(x => x.id !== id), `${m.name} set aside. Take it to a pharmacist.`);
  beep(420, 120, .22);
}

function showForm(id) {
  openId = null;
  const all = places(), here = current() === "cabinet" && place !== "all" ? all[place] : all[0];
  const m = byId(id) || { name:"", ref:"", strength:"", form:"Tablet", qty:10, unit:"tablets", low:4, expiry:"", location:here || "Cabinet", rx:false, forWhom:"Everyone", notes:"", photo:"" };
  const opt = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(l)}</option>`).join("");
  openDialog(`<h1>${id ? "Edit medicine" : t("Add medicine")}</h1><form id="medForm" class="form" data-id="${id || ""}">
    <label class="full">Name on the pack<input name="name" required maxlength="60" value="${esc(m.name)}"></label>
    <label class="full">Salt printed on the pack<select name="ref">${opt([["", "Not listed, or a combination"], ...Object.entries(REFERENCES).map(([k, r]) => [k, r.name])], m.ref)}</select></label>
    <label>Strength<input name="strength" maxlength="30" placeholder="500 mg" value="${esc(m.strength)}"></label>
    <label>Form<select name="form">${opt(["Tablet","Capsule","Syrup","Sachet","Drops","Ointment","Other"].map(f => [f, f]), m.form)}</select></label>
    <label>Quantity<input name="qty" type="number" min="0" required value="${m.qty}"></label>
    <label>Counted in<input name="unit" required maxlength="20" value="${esc(m.unit)}"></label>
    <label>Tell me when it drops to<input name="low" type="number" min="0" required value="${m.low}"></label>
    <label>Expiry month<input name="expiry" type="month" required pattern="\\d{4}-\\d{2}" placeholder="YYYY-MM" value="${esc(m.expiry)}"></label>
    <label>Stored in<select name="location">${opt(state.locations.map(l => [l, l]), m.location)}</select></label>
    <label>For<input name="forWhom" maxlength="30" value="${esc(m.forWhom)}"></label>
    <label class="full check"><input name="rx" type="checkbox" ${m.rx ? "checked" : ""}>Prescription medicine (often marked Rx or with a red line)</label>
    <label class="full">Photo of the pack<input name="photo" type="file" accept="image/*"></label>
    <label class="full">Note<textarea name="notes" rows="2" maxlength="200">${esc(m.notes)}</textarea></label>
    <div class="full row between"><button type="button" class="btn quiet" data-act="close">${t("Cancel")}</button><button class="btn">${t("Save")}</button></div></form>`);
}

/* shrink photos so they fit in browser storage */
function shrink(file) {
  return new Promise((ok, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = img.width * k; c.height = img.height * k; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", .7)); };
    img.onerror = fail; img.src = url;
  });
}
function readAloud(id, btn) {
  const synth = window.speechSynthesis;
  if (!synth) return toast("This browser cannot read aloud.");
  if (synth.speaking) { synth.cancel(); btn.textContent = t("Read aloud"); return; }
  const m = byId(id), r = ref(m);
  const text = [m.name, m.strength, "Stored in " + m.location, isExpired(m) ? "This pack has expired. Do not use it." : "Expiry " + fmtExp(m), r ? "Uses. " + r.uses + " Warnings. " + r.warnings.join(" ") : "No checked information. Ask a pharmacist."].join(". ");
  const u = new SpeechSynthesisUtterance(text); u.lang = "en-IN"; u.rate = .9;
  u.onend = () => btn.textContent = t("Read aloud");
  synth.speak(u); btn.textContent = t("Stop reading");
}
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch (e) { openDialog(`<h2>Select and copy this text</h2><textarea rows="10" style="width:100%" readonly>${esc(text)}</textarea><p><button class="btn quiet" data-act="close">Close</button></p>`); $("textarea", dlg).select(); }
}
function confirmBox(title, text, yes, onYes) {
  openId = null;
  openDialog(`<h2>${title}</h2><p>${text}</p><div class="row between"><button class="btn quiet" data-act="close">Cancel</button><button class="btn danger" id="yes">${yes}</button></div>`);
  $("#yes").onclick = () => { dlg.close(); onYes(); };
}

/* ---------- shelf check ---------- */
function startCheck(loc) {
  const ids = state.meds.filter(m => m.location === loc).map(m => m.id);
  run = { loc, ids, i: 0, ok: 0, skipped: 0, missing: [], history: [], count: byId(ids[0]).qty };
  render();
}
function answerCard(kind) {
  if (!run || run.i >= run.ids.length || run.busy) return;
  const m = byId(run.ids[run.i]);
  run.history.push({ state: JSON.stringify(state), ok: run.ok, skipped: run.skipped, missing: [...run.missing], count: run.count });
  run.busy = true;
  const card = $("#card"), dir = kind === "here" ? 1 : kind === "missing" ? -1 : 0;
  card.style.transition = "transform .25s, opacity .25s";
  card.style.transform = dir ? `translateX(${dir * 130}%) rotate(${dir * 18}deg)` : "translateY(-40px)";
  card.style.opacity = 0;
  if (kind === "here") { if (run.count !== m.qty) logIt(`counted ${m.name}: ${run.count} ${m.unit} (was ${m.qty})`); m.qty = run.count; run.ok++; beep(520, 880); }
  if (kind === "missing") { run.missing.push(m.name); logIt(`could not find ${m.name} in ${run.loc}`); beep(260, 140, .18); }
  if (kind === "skip") run.skipped++;
  const mine = run;
  setTimeout(() => {
    if (run !== mine) return;
    run.busy = false; run.i++;
    const done = run.i >= run.ids.length;
    if (done) state.checks[run.loc] = { at: Date.now(), who: me().name, skipped: run.skipped };
    else run.count = byId(run.ids[run.i]).qty;
    save(); render();
    if (done) { confetti(); [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, f, .18), i * 130)); }
  }, 250);
}

/* ---------- actions ---------- */
const actions = {
  add: () => canEdit() && showForm(),
  edit: id => showForm(id),
  close: () => dlg.close(),
  read: (id, b) => readAloud(id, b),
  flip: (id, b) => { window.speechSynthesis?.cancel(); showMed(id, !b.dataset.back, true); },
  use: id => takeOne(id),
  dispose(id, b) { b.disabled = true; b.closest("li").classList.add("leaving"); setTimeout(() => dispose(id), 420); },
  del(id) { const m = byId(id); confirmBox(`Delete ${esc(m.name)}?`, "It will be removed from the shared cabinet.", "Delete", () => commit(`deleted ${m.name}`, () => state.meds = state.meds.filter(x => x.id !== id), `${m.name} deleted`)); },
  copylist: () => copy("MediShelf shopping list\n" + state.meds.filter(m => (isLow(m) || isExpired(m)) && !bought.has(m.id)).map(m => `- ${m.name} ${m.strength}${m.rx ? " (prescription)" : ""}`).join("\n"), "Shopping list copied"),
  here: () => answerCard("here"), missing: () => answerCard("missing"), skip: () => answerCard("skip"),
  back() {
    if (run.busy || !run.history.length) return;
    const h = run.history.pop(); state = JSON.parse(h.state); Object.assign(run, { ok: h.ok, skipped: h.skipped, missing: h.missing, count: h.count }); run.i--; save(); render();
  },
  backup: () => copy(JSON.stringify(state), "Backup copied"),
  restore() { openDialog(`<h2>Restore backup</h2><p>Paste a MediShelf backup. It replaces what is here now.</p><textarea id="paste" rows="8" style="width:100%" aria-label="Backup text"></textarea><div class="row between"><button class="btn quiet" data-act="close">Cancel</button><button class="btn" data-act="doRestore">Restore</button></div>`); },
  doRestore() {
    try {
      const d = JSON.parse($("#paste").value);
      const ok = d && ["meds","members","locations","log"].every(k => Array.isArray(d[k])) && d.members.length && d.checks &&
        d.meds.every(m => Number.isInteger(m.id) && typeof m.name === "string" && typeof m.location === "string" && /^\d{4}-\d{2}$/.test(m.expiry) && Number.isFinite(m.qty) && Number.isFinite(m.low) && (!m.photo || /^data:image\/jpeg;base64,[\w+/=]+$/.test(m.photo))) &&
        d.members.every(m => Number.isInteger(m.id) && typeof m.name === "string");
      if (!ok) throw new Error("shape");
      state = d; run = null; place = 0; save(); dlg.close(); render(); toast("Backup restored");
    } catch (e) { toast("That text is not a MediShelf backup."); }
  },
  clear: () => confirmBox("Remove all medicines?", "People and storage places stay.", "Remove all", () => { run = null; commit("removed all medicines", () => { state.meds = []; state.checks = {}; state.sample = false; }, "All medicines removed"); })
};

/* ---------- drag a pack to another place ---------- */
let drag = null, ignoreClick = false;
function beginDrag() {
  if (!drag) return;
  drag.on = true;
  const m = byId(drag.id);
  drag.ghost = document.createElement("div"); drag.ghost.className = "ghost"; drag.ghost.innerHTML = packArt(m);
  drag.tray = document.createElement("div"); drag.tray.className = "tray";
  drag.tray.innerHTML = `<p>${t("Move to")}</p>` + state.locations.filter(l => l !== m.location).map(l => `<span class="drop" data-loc="${state.locations.indexOf(l)}">${esc(l)}</span>`).join("") + (isExpired(m) ? `<span class="drop bin" data-bin="1">${t("Set aside for disposal")}</span>` : "");
  document.body.append(drag.tray, drag.ghost);
  moveGhost(drag.x, drag.y); beep(240, 420);
}
function moveGhost(x, y) {
  drag.ghost.style.left = x + "px"; drag.ghost.style.top = y + "px";
  const over = document.elementFromPoint(x, y)?.closest(".drop");
  $$(".drop", drag.tray).forEach(d => d.classList.toggle("over", d === over));
  drag.over = over;
}
function endDrag(dropped) {
  if (!drag) return;
  clearTimeout(drag.timer);
  const d = drag; drag = null;
  if (!d.on) return;
  d.ghost.remove(); d.tray.remove();
  ignoreClick = true; setTimeout(() => ignoreClick = false, 50);
  if (!dropped || !d.over) return;
  if (d.over.dataset.bin) dispose(d.id); else move(d.id, state.locations[+d.over.dataset.loc]);
}
document.addEventListener("pointerdown", e => {
  const el = e.target.closest("[data-drag]");
  if (el && e.button === 0 && canEdit()) {
    drag = { id: +el.dataset.drag, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, touch: e.pointerType === "touch", on: false };
    if (drag.touch) drag.timer = setTimeout(beginDrag, 350);
  }
  const card = e.target.closest("#card");
  if (card && !e.target.closest("button") && canEdit() && !run?.busy) {
    const sx = e.clientX, yes = $(".yes", card), no = $(".no", card);
    let dx = 0;
    card.setPointerCapture(e.pointerId); card.style.animation = "none";
    card.onpointermove = ev => { dx = ev.clientX - sx; card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; yes.style.opacity = dx / 100; no.style.opacity = -dx / 100; };
    const end = ev => {
      card.onpointermove = card.onpointerup = card.onpointercancel = null;
      if (ev.type === "pointerup" && Math.abs(dx) > 90) return answerCard(dx > 0 ? "here" : "missing");
      card.style.transform = ""; yes.style.opacity = no.style.opacity = 0;
    };
    card.onpointerup = card.onpointercancel = end;
  }
});
document.addEventListener("pointermove", e => {
  if (!drag) return;
  drag.x = e.clientX; drag.y = e.clientY;
  if (drag.on) return moveGhost(e.clientX, e.clientY);
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) { if (drag.touch) endDrag(false); else beginDrag(); }
});
document.addEventListener("pointerup", () => endDrag(true));
document.addEventListener("pointercancel", () => endDrag(false));
document.addEventListener("touchmove", e => { if (drag?.on) e.preventDefault(); }, { passive: false });
document.addEventListener("contextmenu", e => { if (e.target.closest("[data-drag]")) e.preventDefault(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape") endDrag(false);
  if (current() === "check" && run && !dlg.open && canEdit() && !e.target.closest("input,select")) {
    if (e.key === "ArrowRight") answerCard("here");
    if (e.key === "ArrowLeft") answerCard("missing");
  }
});

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || ignoreClick) return;
  const d = b.dataset;
  if (d.open) { beep(600, 760, .06); return showMed(+d.open); }
  if (d.place) { place = d.place === "all" ? "all" : +d.place; swing = true; beep(180, 320, .2); return render(); }
  if (d.pop) { b.classList.add("popping"); b.disabled = true; beep(900, 180); const id = openId; return void setTimeout(() => takeOne(id, +d.pop), 230); }
  if (d.move) { const id = openId; move(id, state.locations[+d.move]); return showMed(id); }
  if (d.step) { run.count = Math.max(0, run.count + +d.step); $("#count").value = run.count; return beep(500 + 100 * +d.step, 500, .05); }
  if (d.size) { size = d.size; pref("size", size); return render(); }
  if (d.member) { state.me = +d.member; save(); return render(); }
  if (b.id === "lang") { lang = lang === "en" ? "hi" : "en"; pref("lang", lang); return render(); }
  if (b.id === "sound") { sound = sound === "on" ? "off" : "on"; pref("sound", sound); beep(660); return render(); }
  if (d.check) return startCheck(state.locations[+d.check]);
  if (d.act) actions[d.act](+d.id, b);
});
document.addEventListener("input", e => { if (e.target.id === "q") { query = e.target.value; searchChanged(); } });
document.addEventListener("change", e => {
  if (e.target.id === "who") { state.me = +e.target.value; run = null; save(); render(); }
  if (e.target.dataset.buy) { const id = +e.target.dataset.buy; e.target.checked ? bought.add(id) : bought.delete(id); e.target.closest("li").classList.toggle("done", e.target.checked); if (e.target.checked) beep(700, 1000); }
});
document.addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, d = new FormData(f);
  if (!canEdit()) return;
  if (f.id === "addMember") { const name = d.get("name").trim(); if (!name) return; state.members.push({ id: Date.now(), name, role: d.get("role") }); logIt(`added ${name}`); }
  if (f.id === "addPlace") { const p = d.get("place").trim(); if (!p || state.locations.includes(p)) return toast("That place is already listed."); state.locations.push(p); logIt(`added the storage place ${p}`); }
  if (f.id === "medForm") {
    const id = +f.dataset.id, old = byId(id);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.get("expiry"))) return toast("Enter expiry as YYYY-MM.");
    if (!d.get("name").trim()) return toast("Enter the name on the pack.");
    let photo = old?.photo || "";
    const file = d.get("photo");
    if (file && file.size) { try { photo = await shrink(file); } catch (err) { return toast("That photo could not be opened."); } }
    const med = { id: old ? id : Date.now(), photo, rx: d.has("rx"), qty: Math.max(0, parseInt(d.get("qty"), 10) || 0), low: Math.max(0, parseInt(d.get("low"), 10) || 0) };
    ["name","ref","strength","form","unit","expiry","location","forWhom","notes"].forEach(k => med[k] = d.get(k).trim());
    if (old) { if (med.qty > old.qty) { delete old.pack; delete old.holes; } Object.assign(old, med); } else state.meds.push(med);
    logIt(`${old ? "updated" : "added"} ${med.name}`);
    place = Math.max(0, places().indexOf(med.location));
    dlg.close(); toast("Saved"); beep(520, 880);
  }
  save(); render();
});
window.addEventListener("hashchange", () => { endDrag(false); if (dlg.open) dlg.close(); if (current() !== "check") run = null; swing = current() === "cabinet"; render(); });
render();
