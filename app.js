"use strict";
const KEY = "medishelf.v1";
const AUTH_KEY = "medishelf.auth.v1";
const SESSION_KEY = "medishelf.session.v1";
const HH_PREFIX = "medishelf.hh.";
const DEMO_CODE = "AZSH57";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- state & auth ---------- */
let state = null, session = null, authMode = "login", authErr = "", authBusy = "", pendingShare = "", pendingJoinCode = "", pendingJoinName = "";
let lang = "en", size = "1", sound = "on", easy = "off", warnDays = 60, query = "", infoQuery = "", infoSel = "paracetamol", personFilter = "all", statusFilter = "all", homeFilter = "all", homeQuery = "", homeSearchOpen = false, cabView = "cards", run = null;
let place = 0, swing = true, openId = null, bought = new Set(), showSeniorTools = false, speakingBtn = null;
let landStoryIdx = 0, lastRoute = "", revealIO = null;
const liveInfoCache = new Map();
let liveInfoResults = [], liveInfoLoading = false, liveInfoErr = "", liveInfoQueryDone = "", iqTimer = null, infoInHomeOnly = false;
const cleanSlash = s => String(s || "").replace(/\s*\/\s*/g, " / ");
const ac = opts => `data-ac='${JSON.stringify(opts).replace(/'/g, "&#39;")}'`;
const landStories = [
  {
    name: "Late-night fever or headache",
    role: "No more opening every cupboard",
    quote: "Instead of digging through three shelves in the dark, anyone at home can check MediShelf and see right away that Dolo 650 is in the bedroom drawer.",
    hi: {
      name: "रात में अचानक बुखार या सिरदर्द हो",
      role: "हर अलमारी खोलकर नहीं देखनी पड़ती",
      quote: "अँधेरे में तीन-चार दराज़ छानने के बजाय, घर का कोई भी व्यक्ति तुरंत देख सकता है कि Dolo 650 बेडरूम की दराज़ में रखी है।"
    }
  },
  {
    name: "Parents reading tiny foil print",
    role: "Big text • Listen in English or Hindi",
    quote: "Expiry dates on strips and bottle labels are hard for elders to read. Big Text Mode and Listen Aloud in Hindi let parents check any bottle comfortably.",
    hi: {
      name: "माता-पिता को छोटे अक्षर पढ़ने में दिक्कत",
      role: "बड़े अक्षर • हिंदी या अंग्रेज़ी में सुनें",
      quote: "दवा के पत्ते पर लिखी छोटी एक्सपायरी तारीख पढ़ना बुज़ुर्गों के लिए मुश्किल होता है। बड़ा मोड और बोलकर सुनने की सुविधा इसे बिल्कुल आसान बना देती है।"
    }
  },
  {
    name: "Buying the same medicine twice",
    role: "One shared list for the whole family",
    quote: "With one 6-letter family code, everyone sees what is already sitting at home — so nobody buys a second strip of Paracetamol when one is already in the drawer.",
    hi: {
      name: "एक ही दवा दोबारा खरीदने से बचाव",
      role: "पूरे परिवार के लिए एक साथ जुड़ी लिस्ट",
      quote: "एक 6-अक्षर के फैमिली कोड से घर के सभी लोग देख सकते हैं कि घर में कौन-सी दवा पहले से है, ताकि एक ही साल्ट की दवा दोबारा न आए।"
    }
  }
];
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function readAuth() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUTH_KEY));
    if (raw && Array.isArray(raw.users) && raw.households) return raw;
  } catch (e) { }
  return { users: [], households: {} };
}
function writeAuth(a) {
  try { localStorage.setItem(AUTH_KEY, JSON.stringify(a)); }
  catch (e) { toast(t("Could not save. Browser storage is full or blocked.")); }
}
async function hashSecret(str) {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("medishelf:" + str));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return "fnv-" + (h >>> 0).toString(16);
}
function generateFamilyCode(authData) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const taken = new Set([DEMO_CODE, ...Object.values(authData?.households || {}).map(h => h.code).filter(Boolean)]);
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = "";
    if (globalThis.crypto?.getRandomValues) {
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
    } else {
      for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!taken.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function emptyHousehold(ownerName) {
  return {
    sample: false,
    locations: ["Kitchen cabinet", "Bedroom drawer", "Fridge door", "Travel pouch"],
    placeKinds: {
      "Kitchen cabinet": "humid",
      "Bedroom drawer": "dry",
      "Fridge door": "fridge",
      "Travel pouch": "travel"
    },
    members: [{ id: 1, name: ownerName, role: "edit" }],
    me: 1,
    meds: [],
    disposal: [],
    shopExtra: [],
    shopHide: [],
    barcodeMap: {},
    careContact: { doctor: "", phone: "" },
    prefs: { lang, size, easy, sound, warnDays },
    checks: {},
    log: []
  };
}
function normalizeState(s) {
  if (!s || !Array.isArray(s.meds)) return null;
  if (!Array.isArray(s.disposal)) s.disposal = [];
  if (!Array.isArray(s.shopExtra)) s.shopExtra = [];
  if (!Array.isArray(s.shopHide)) s.shopHide = [];
  if (!s.placeKinds || typeof s.placeKinds !== "object") s.placeKinds = {};
  if (!s.barcodeMap || typeof s.barcodeMap !== "object") s.barcodeMap = {};
  if (!s.careContact || typeof s.careContact !== "object") s.careContact = { doctor: "", phone: "" };
  if (!s.prefs || typeof s.prefs !== "object") s.prefs = {};
  if (!Array.isArray(s.locations) || !s.locations.length) s.locations = ["Kitchen cabinet", "Bedroom drawer", "Fridge door", "Travel pouch"];
  if (!Array.isArray(s.members) || !s.members.length) s.members = [{ id: 1, name: "Member", role: "edit" }];
  if (!s.checks) s.checks = {};
  if (!Array.isArray(s.log)) s.log = [];
  return s;
}
function currentHousehold() {
  if (session?.type === "demo") return { name: "Demo Home", code: DEMO_CODE };
  if (session?.type === "cloud") return { name: session.hhName || "Family Home", code: session.code || "", cloud: true };
  if (session?.type === "user") return readAuth().households[session.hhId] || null;
  return null;
}
function hhStorageKey(sess = session) {
  if (!sess) return null;
  return HH_PREFIX + (sess.type === "demo" ? "demo" : sess.hhId);
}
function loadHousehold(sess) {
  const k = hhStorageKey(sess);
  if (!k) return null;
  try {
    const saved = normalizeState(JSON.parse(localStorage.getItem(k)));
    if (saved) return saved;
  } catch (e) { }
  if (sess.type === "demo") {
    const d = normalizeState(sampleData());
    try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) { }
    return d;
  }
  return null;
}
function setSession(sess) {
  session = sess;
  try {
    if (sess) localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    else localStorage.removeItem(SESSION_KEY);
  } catch (e) { }
}

/* ---------- Firebase Google OAuth + Real-Time Firestore Sync ---------- */
let fbCtx = null, cloudUnsub = null, cloudPushTimer = null, syncingFromCloud = false, pendingCloudPush = false;
let cloudStatus = "idle", cloudErrMsg = "", lastCloudSyncAt = 0;
const firebaseConfigured = () => !!String(globalThis.MEDISHELF_FIREBASE?.apiKey || "").trim();
const syncSignature = s => s ? JSON.stringify({
  locations: s.locations || [],
  placeKinds: s.placeKinds || {},
  members: s.members || [],
  meds: s.meds || [],
  disposal: s.disposal || [],
  shopExtra: s.shopExtra || [],
  shopHide: s.shopHide || [],
  checks: s.checks || {},
  log: s.log || [],
  barcodeMap: s.barcodeMap || {},
  careContact: s.careContact || {},
  prefs: s.prefs || {}
}) : "";
const toCloudEmail = u => {
  const clean = String(u || "").trim().toLowerCase();
  return clean.includes("@") ? clean : `${clean.replace(/[^a-z0-9._-]/g, "") || "user"}@users.medishelf.app`;
};
function syncPrefsToState() {
  if (!session || !state) return;
  state.prefs = { lang, size, easy, sound, warnDays };
  save();
}
function applyPrefsFromState(s) {
  const p = s?.prefs;
  if (!p || typeof p !== "object") return;
  if (p.lang === "en" || p.lang === "hi") { lang = p.lang; pref("lang", lang); }
  if (["1", "1.15", "1.3"].includes(String(p.size))) { size = String(p.size); pref("size", size); }
  if (p.easy === "on" || p.easy === "off") { easy = p.easy; pref("easy", easy); }
  if (p.sound === "on" || p.sound === "off") { sound = p.sound; pref("sound", sound); }
  if ([30, 60, 90].includes(+p.warnDays)) { warnDays = +p.warnDays; pref("warnDays", String(warnDays)); }
}

async function ensureFirebase() {
  if (fbCtx) {
    await fbCtx.auth?.authStateReady?.();
    return fbCtx;
  }
  if (!firebaseConfigured()) return null;
  const base = "https://www.gstatic.com/firebasejs/13.5.1";
  const [appMod, authMod, dbMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`)
  ]);
  const app = appMod.getApps?.().length ? appMod.getApp() : appMod.initializeApp(globalThis.MEDISHELF_FIREBASE);
  const auth = authMod.getAuth(app);
  const db = dbMod.getFirestore(app);
  await auth.authStateReady?.();
  fbCtx = { ...authMod, ...dbMod, app, auth, db };
  return fbCtx;
}

function stopCloudSync() {
  clearTimeout(cloudPushTimer); cloudPushTimer = null;
  pendingCloudPush = false; cloudStatus = "idle"; cloudErrMsg = "";
  if (cloudUnsub) { try { cloudUnsub(); } catch (e) { } cloudUnsub = null; }
}

async function flushCloudPush(showToast = false) {
  clearTimeout(cloudPushTimer); cloudPushTimer = null;
  if (syncingFromCloud || session?.type !== "cloud" || !state || !firebaseConfigured()) return false;
  cloudStatus = "syncing";
  try {
    const fb = await ensureFirebase();
    if (!fb || session?.type !== "cloud" || !state) return false;
    if (!fb.auth.currentUser && session?.uidFallbackAnon && fb.signInAnonymously) {
      try { await fb.signInAnonymously(fb.auth); } catch (e) { }
    }
    if (!fb.auth.currentUser) {
      cloudStatus = "error";
      cloudErrMsg = "Session expired — sign in again to sync.";
      if (showToast) toast(cloudErrMsg);
      if (current() === "settings") render();
      return false;
    }
    const payload = {
      name: session.hhName || "Family Home",
      code: session.code || "",
      ownerUid: session.ownerUid || fb.auth.currentUser.uid,
      state,
      updatedAt: Date.now(),
      updatedBy: me().name
    };
    await fb.setDoc(fb.doc(fb.db, "households", session.hhId), payload);
    pendingCloudPush = false;
    cloudStatus = "synced";
    cloudErrMsg = "";
    lastCloudSyncAt = payload.updatedAt;
    if (showToast) toast("Synced with cloud");
    if (current() === "settings") render();
    return true;
  } catch (err) {
    cloudStatus = "error";
    cloudErrMsg = err?.code === "permission-denied"
      ? "Firestore Rules blocked write — check rules in Firebase Console."
      : (err?.message || "Sync failed — saved locally.");
    if (showToast) toast(cloudErrMsg);
    if (current() === "settings") render();
    return false;
  }
}

async function subscribeCloudHousehold(hhId) {
  if (!hhId || !firebaseConfigured()) return;
  try {
    const fb = await ensureFirebase();
    if (!fb) return;
    if (cloudUnsub) { try { cloudUnsub(); } catch (e) { } cloudUnsub = null; }
    if (!fb.auth.currentUser && session?.uidFallbackAnon && fb.signInAnonymously) {
      try { await fb.signInAnonymously(fb.auth); } catch (e) { }
    }
    if (pendingCloudPush) await flushCloudPush(false);
    cloudUnsub = fb.onSnapshot(fb.doc(fb.db, "households", hhId), snap => {
      if (!snap.exists() || !session || session.hhId !== hhId) return;
      const d = snap.data();
      cloudStatus = "synced";
      cloudErrMsg = "";
      lastCloudSyncAt = d.updatedAt || Date.now();
      if (pendingCloudPush) return;
      const incoming = normalizeState(d?.state);
      if (!incoming) return;
      if (d.code && session.code !== d.code) { session.code = d.code; setSession(session); }
      if (d.name && session.hhName !== d.name) { session.hhName = d.name; setSession(session); }
      const myName = state ? me()?.name : session.memberName;
      const matched = myName ? incoming.members.find(m => m.name.toLowerCase() === myName.toLowerCase()) : null;
      if (matched) incoming.me = matched.id;
      const prevSig = state ? syncSignature(state) : "";
      const nextSig = syncSignature(incoming);
      if (prevSig === nextSig && state) return;
      syncingFromCloud = true;
      state = incoming;
      applyPrefsFromState(state);
      try { localStorage.setItem(hhStorageKey(), JSON.stringify(state)); } catch (e) { }
      syncingFromCloud = false;
      render();
      if (prevSig && d.updatedBy && d.updatedBy !== me().name) toast(`${d.updatedBy} synced an update`);
    }, err => {
      cloudStatus = "error";
      cloudErrMsg = err?.code === "permission-denied"
        ? "Firestore Rules blocked read — publish rules for households/users/codes."
        : (err?.message || "Real-time sync disconnected.");
      if (current() === "settings") render();
    });
  } catch (e) {
    cloudStatus = "error";
    cloudErrMsg = e?.message || "Could not connect cloud sync.";
  }
}

function scheduleCloudPush() {
  if (syncingFromCloud || session?.type !== "cloud" || !state || !firebaseConfigured()) return;
  pendingCloudPush = true;
  cloudStatus = "syncing";
  clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => flushCloudPush(false), 120);
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && pendingCloudPush) flushCloudPush(false); });
}
if (typeof window !== "undefined") {
  window.addEventListener?.("pagehide", () => { if (pendingCloudPush) flushCloudPush(false); });
}

async function joinCloudByCode(rawCode, memberName, authedUid = "") {
  const code = String(rawCode || "").trim().toUpperCase();
  const fb = await ensureFirebase();
  if (!fb) return null;
  let anon = false, anonErr = null;
  if (!fb.auth.currentUser && fb.signInAnonymously) {
    try { await fb.signInAnonymously(fb.auth); anon = true; } catch (e) { anonErr = e; }
  }
  let codeSnap;
  try {
    codeSnap = await fb.getDoc(fb.doc(fb.db, "codes", code));
  } catch (err) {
    if ((err?.code === "permission-denied" || anonErr) && !fb.auth.currentUser) {
      const e = new Error("ANON_OR_AUTH_REQUIRED");
      e.code = "ANON_OR_AUTH_REQUIRED";
      throw e;
    }
    throw err;
  }
  if (!codeSnap.exists()) return null;
  const { hhId, name } = codeSnap.data();
  const hhSnap = await fb.getDoc(fb.doc(fb.db, "households", hhId));
  if (!hhSnap.exists()) return null;
  const hhData = hhSnap.data();
  const loaded = normalizeState(hhData.state) || emptyHousehold(memberName || "Member");
  if (memberName) {
    const ex = loaded.members.find(m => m.name.toLowerCase() === memberName.toLowerCase());
    if (ex) loaded.me = ex.id;
    else {
      const nextId = Math.max(0, ...loaded.members.map(m => m.id)) + 1;
      loaded.members.push({ id: nextId, name: memberName, role: "edit" });
      loaded.me = nextId;
    }
    await fb.setDoc(fb.doc(fb.db, "households", hhId), {
      name: hhData.name || name || "Family Home",
      code: hhData.code || code,
      ownerUid: hhData.ownerUid || fb.auth.currentUser?.uid || "",
      state: loaded,
      updatedAt: Date.now(),
      updatedBy: memberName
    });
  }
  const uid = authedUid || fb.auth.currentUser?.uid || ("code_" + hhId);
  if (authedUid || (fb.auth.currentUser && !fb.auth.currentUser.isAnonymous)) {
    await fb.setDoc(fb.doc(fb.db, "users", uid), { hhId, name: memberName || "Member", email: fb.auth.currentUser?.email || "", updatedAt: Date.now() }, { merge: true });
  }
  return { hhId, hhName: hhData.name || name || "Family Home", code: hhData.code || code, ownerUid: hhData.ownerUid || "", state: loaded, uid, uidFallbackAnon: anon };
}

try {
  lang = localStorage.getItem(KEY + ".lang") || "en";
  if (lang !== "hi") lang = "en";
  size = localStorage.getItem(KEY + ".size") || "1";
  sound = localStorage.getItem(KEY + ".sound") || "on";
  easy = localStorage.getItem(KEY + ".easy") || "off";
  warnDays = [30, 60, 90].includes(+localStorage.getItem(KEY + ".warnDays")) ? +localStorage.getItem(KEY + ".warnDays") : 60;
  const savedSess = JSON.parse(localStorage.getItem(SESSION_KEY));
  if (savedSess && (savedSess.type === "demo" || ((savedSess.type === "user" || savedSess.type === "cloud") && savedSess.hhId))) {
    const loaded = loadHousehold(savedSess);
    if (loaded) {
      session = savedSess;
      state = loaded;
      if (savedSess.type === "cloud" && firebaseConfigured()) subscribeCloudHousehold(savedSess.hhId);
    }
  }
} catch (e) { /* storage unavailable */ }

const toastEl = $("#toast");
function save() {
  $("button", toastEl)?.remove();
  const k = hhStorageKey();
  if (!k || !state) return;
  try { localStorage.setItem(k, JSON.stringify(state)); }
  catch (e) { toast(t("Could not save. Browser storage is full or blocked.")); }
  scheduleCloudPush();
}
function pref(k, v) { try { localStorage.setItem(KEY + "." + k, v); } catch (e) { } }

/* ---------- multilingual UI (English & natural Hindi) ---------- */
const HI = {
  "Using as": "प्रोफ़ाइल", "Home": "होम", "Cabinet": "अलमारी", "Info": "जानकारी", "Medicine info": "दवा की जानकारी", "Tidy up": "ध्यान दें", "Check": "जाँच", "Shelf check": "जगह जाँच", "Family": "परिवार", "Settings": "सेटिंग्स", "Family & settings": "परिवार और सेटिंग्स", "Preferences & backup": "पसंद और बैकअप",
  "Needs attention": "ध्यान देने वाली दवाएँ", "Your rooms": "घर की जगहें", "Quick actions": "जल्दी करें", "See all": "सभी देखें", "Open cabinet": "अलमारी खोलें",
  "Easy mode": "बड़ा और आसान मोड", "Sound on": "आवाज़ चालू", "Sound off": "आवाज़ बंद",
  "Verified salts": "दवा के मुख्य साल्ट", "Display & accessibility": "स्क्रीन और भाषा", "Account & backup": "खाता और बैकअप", "Backup & household data": "बैकअप और डेटा", "Quick guide": "जल्दी समझें", "Text size": "लिखावट का साइज", "Language": "भाषा", "Sound": "आवाज़",
  "Where is it?": "दवा कहाँ रखी है?", "Search by medicine name or salt": "दवा का नाम, साल्ट या व्यक्ति लिखकर खोजें",
  "Add medicine": "दवा जोड़ें", "All places": "सभी जगह", "All family": "पूरा परिवार", "Cards": "कार्ड", "List": "लिस्ट", "need attention": "पर ध्यान दें", "All packs OK": "सभी दवाएँ ठीक हैं",
  "Expired": "तारीख निकल गई", "Expires soon": "तारीख पास है", "Opened expired": "खुलने के बाद पुरानी", "Opened soon": "खुलने के बाद जल्द खत्म",
  "Running low": "कम बची है", "Out of stock": "खत्म हो गई", "Prescription": "पर्ची वाली दवा", "In date": "ठीक है", "Storage check": "रखने की जगह जाँचें",
  "Exp": "एक्सपायरी", "Stored in": "यहाँ रखी है", "Read aloud": "बोलकर सुनाएँ", "Stop reading": "सुनना बंद करें",
  "Edit": "बदलें", "Delete": "हटाएँ", "Close": "बंद करें", "Save": "सेव करें", "Cancel": "रद्द करें",
  "Uses and warnings": "किस काम आती है और सावधानी", "Back to the pack": "पैक पर वापस", "Uses": "किस काम आती है", "Warnings": "सावधानी",
  "Storage guide": "कहाँ और कैसे रखें", "Source": "जानकारी का स्रोत", "Move to": "यहाँ रखें", "Undo": "वापस लें",
  "Set aside for disposal": "फेंकने के लिए अलग रखें", "Disposal bag": "खराब दवा बैग", "Confirm disposed": "फेंक दिया — हटाएँ",
  "Cabinet readiness": "अलमारी की स्थिति", "Shopping list": "खरीदने की लिस्ट", "Copy list": "लिस्ट कॉपी करें", "Share / WhatsApp": "WhatsApp / शेयर करें",
  "Start check": "जाँच शुरू करें", "It is here": "यहाँ है", "Not found": "नहीं मिली", "Skip": "छोड़ें", "Back one": "पिछला",
  "Mark as opened today": "आज खोली — नोट करें", "Safe to use": "इस्तेमाल के लिए ठीक है", "Do not use": "इस्तेमाल न करें",
  "Take 1 out": "1 गोली निकालें", "Caregiver options": "अतिरिक्त विकल्प", "Print": "प्रिंट करें",
  "Search verified medicines or salts": "दवा या साल्ट का नाम खोजें", "In home": "घर में है", "Add to cabinet": "अलमारी में जोड़ें",
  "Storage checks": "रखने की जगह की जाँच", "Same salt in more than one pack": "एक ही साल्ट दो पैक में है",
  "Who is using MediShelf?": "अभी कौन देख रहा है?", "Active profile": "अभी कौन", "Recent changes": "हाल के बदलाव", "Storage places": "दवा रखने की जगहें",
  "Backup": "बैकअप", "Share household link": "परिवार का लिंक शेयर करें", "Copy link": "लिंक कॉपी करें",
  "Cool & dry": "ठंडी और सूखी जगह", "Warm / steam risk": "गर्मी या भाप वाली जगह", "Fridge (2-8°C)": "फ्रिज (2-8°C)", "Travel / heat risk": "सफर / गर्मी वाली जगह",
  "MediShelf does not suggest medicines or doses. Ask a doctor or pharmacist before taking anything. In an emergency in India, call 112.": "MediShelf कोई दवा या डोज़ नहीं बताता। दवा लेने से पहले डॉक्टर या केमिस्ट से पूछें। इमरजेंसी में 112 पर कॉल करें।",
  "MediShelf shares general medicine info only — ask a doctor or pharmacist before taking anything.": "MediShelf सिर्फ सामान्य जानकारी देता है — दवा लेने से पहले डॉक्टर या केमिस्ट से पूछें।",
  "Prototype: data is saved only in this browser.": "प्रोटोटाइप: डेटा सिर्फ इसी ब्राउज़र में सेव रहता है।",
  "Local prototype: accounts and demo data are saved in this browser.": "यह लोकल प्रोटोटाइप है: अकाउंट और डेटा सिर्फ इसी ब्राउज़र में सेव रहता है।",
  "Sign in": "साइन इन करें", "Create account": "नया अकाउंट बनाएँ", "Family code": "फैमिली कोड", "Sign in with family code": "फैमिली कोड से खोलें", "Your name (optional)": "आपका नाम (ज़रूरी नहीं)", "Copy code": "कोड कॉपी करें", "Sign out": "साइन आउट", "Sign in as Demo User": "डेमो अकाउंट से खोलें",
  "Email or username": "ईमेल या यूज़रनेम", "Password": "पासवर्ड", "Your name": "आपका नाम",
  "Household name (optional)": "घर का नाम (ज़रूरी नहीं)", "Join household code (optional)": "जुड़ने के लिए फैमिली कोड (ज़रूरी नहीं)",
  "Reset demo data": "डेमो डेटा रीसेट करें", "Local Demo User": "लोकल डेमो यूज़र", "Household": "घर / परिवार",
  "Organise medicines across your home": "घर की सभी दवाएँ एक जगह संभालें",
  "Why MediShelf": "MediShelf क्यों", "How it works": "कैसे काम करता है", "How it helps": "कैसे मदद करता है", "About": "परिचय", "Try demo": "डेमो देखें",
  "Know where every medicine at home is kept.": "घर की हर दवा कहाँ रखी है, तुरंत जानें।",
  "Create household": "नया घर जोड़ें", "Try demo cabinet": "डेमो घर देखें",
  "in date and stocked": "ठीक और स्टॉक में", "item": "दवा", "items": "दवाएँ", "Checked": "जाँचा गया", "Not checked yet": "अभी जाँच नहीं हुई",
  "Everything looks good": "सब कुछ ठीक है", "Nothing to buy.": "अभी कुछ खरीदना नहीं है।", "All clear": "सब ठीक",
  "Nothing is expired or close to expiry.": "कोई भी दवा खराब या एक्सपायर होने वाली नहीं है।",
  "For": "किसके लिए", "Everyone": "सबके लिए", "Restocked": "नया पैक आ गया", "Open": "खोलें",
  "Can update": "बदलाव कर सकते हैं", "View only": "सिर्फ देख सकते हैं", "Add person": "व्यक्ति जोड़ें", "Add place": "नई जगह जोड़ें",
  "Copy backup": "बैकअप कॉपी करें", "Restore backup": "बैकअप वापस लाएँ", "Remove all medicines": "सभी दवाएँ हटाएँ",
  "Used 1": "1 इस्तेमाल की", "Saved": "सेव हो गया",
  "Tap a pack to open it. Drag it (on a phone, press and hold) to move it.": "देखने के लिए पैक पर टैप करें। दूसरी जगह रखने के लिए खींचें।",
  "Tap a pack for big clear info and read-aloud.": "बड़ी साफ़ जानकारी और आवाज़ में सुनने के लिए पैक पर टैप करें।",
  "Nothing stored here yet. Add a medicine, or drag one in from another place.": "यहाँ अभी कोई दवा नहीं है। नई दवा जोड़ें या दूसरी जगह से लाएँ।",
  "Safety boundary:": "ज़रूरी सुरक्षा नियम:",
  "MediShelf provides general, sourced information only. It never recommends a medicine based on symptoms or suggests doses. Ask a doctor or pharmacist.": "MediShelf सिर्फ सामान्य जानकारी देता है। यह लक्षण देखकर कोई दवा या डोज़ नहीं बताता। सही सलाह के लिए डॉक्टर या केमिस्ट से पूछें।",
  "Stand at one storage place and go through its packs, one card at a time.": "एक जगह के पास खड़े होकर वहाँ की हर दवा एक-एक करके जाँचें।",
  "Name on the pack": "पैक पर लिखा नाम", "Salt printed on the pack": "पैक पर लिखा साल्ट", "Not listed, or a combination": "लिस्ट में नहीं, या मिक्स दवा है",
  "Strength": "पावर (mg/ml)", "Form": "प्रकार", "Quantity": "संख्या", "Counted in": "गिनती (गोली/बोतल)", "Tell me when it drops to": "कितनी बचने पर अलर्ट करें",
  "Expiry month": "एक्सपायरी का महीना", "Opened on (optional, for drops / syrups / tubes)": "कब खोली (ड्रॉप्स / सिरप / ट्यूब के लिए)",
  "Today": "आज", "Prescription medicine (often marked Rx or with a red line)": "डॉक्टर की पर्ची वाली दवा (अक्सर Rx या लाल निशान होता है)",
  "Photo of the pack (for identification & strip check)": "पैक की फोटो (पहचान के लिए)", "Note": "नोट",
  "Quick fill common packs:": "आम दवाएँ जल्दी भरें:", "Remove photo": "फोटो हटाएँ",
  "Needs refrigerator (2-8°C). Move to fridge.": "इसे फ्रिज (2-8°C) में रखना ज़रूरी है। फ्रिज में रखें।",
  "Warm or steam risk here. Keep in a cool, dry drawer away from stove/bathroom.": "यहाँ गर्मी या भाप लग सकती है। गैस/बाथरूम से दूर ठंडी, सूखी जगह रखें।",
  "Keep cool; avoid leaving in warm travel bags.": "ठंडी जगह रखें; धूप या गर्म बैग में न छोड़ें।",
  "Usually stored at room temperature — check label before refrigerating.": "आमतौर पर कमरे के तापमान पर रखी जाती है — फ्रिज में रखने से पहले लेबल पढ़ें।",
  "Do not use these. Move them to the disposal bag, then ask a pharmacist how to dispose of them.": "इन्हें इस्तेमाल न करें। खराब दवा बैग में डालें और केमिस्ट से पूछकर सही तरीके से फेंकें।",
  "Printed expiry within 60 days, or opened bottle nearing limit.": "एक्सपायरी 60 दिन के अंदर है, या खुली बोतल के इस्तेमाल का समय पूरा होने वाला है।",
  "Low or expired items. Tick them off at the shop. Check prescription items with the doctor or pharmacist.": "कम बची या एक्सपायर दवाएँ। दुकान से लेते समय टिक लगाएँ। पर्ची वाली दवा डॉक्टर से पूछकर ही लें।",
  "Keep separated from usable medicines and hand over to a pharmacy take-back or safe municipal disposal.": "इस्तेमाल की दवाओं से अलग रखें और केमिस्ट या सुरक्षित कचरा गाड़ी में दें।",
  "Hello,": "नमस्ते,", "across": "— कुल", "places": "जगहों में",
  "No expired strips, 28-day deadlines, or room warnings.": "कोई भी दवा एक्सपायर या गलत जगह पर नहीं रखी है।",
  "Add your first medicine pack or storage room to begin.": "शुरू करने के लिए अपनी पहली दवा या रखने की जगह जोड़ें।",
  "Changes made by anyone in the household appear here.": "परिवार में कोई भी बदलाव करेगा तो यहाँ दिखेगा।",
  "Medicine": "दवा", "Room": "जगह", "Issue": "क्या देखना है", "Action": "क्या करें",
  "Review expired strips, opened-bottle deadlines, unsafe storage rooms, duplicate salts, and what to restock.": "एक्सपायर दवाएँ, खुली बोतल की तारीख, गलत जगह और खत्म हो रही दवाएँ यहाँ देखें।",
  "Search verified general uses, warnings, and storage rules across common household salts.": "आम घरेलू दवाओं के साल्ट, सावधानी और रखने का सही तरीका यहाँ खोजें।",
  "Manage household members, storage places, display accessibility, and backups in one place.": "घर के सदस्य, रखने की जगह, भाषा, लिखावट साइज और बैकअप यहाँ से संभालें।",
  "Signed in as": "लॉग इन:", "Scale labels and buttons across the app.": "पूरे ऐप के अक्षर और बटन बड़े या छोटे करें।",
  "Larger cards with simplified pack details for seniors.": "बुज़ुर्गों के लिए बड़े कार्ड और आसान जानकारी।",
  "Switch UI, reference summaries, and Read Aloud voice.": "ऐप की भाषा और पढ़कर सुनाने की आवाज़ बदलें।",
  "Play gentle chimes when popping tablets or checking shelves.": "गोली निकालने या जाँच करने पर हल्की आवाज़ चलाएँ।",
  "Move your cabinet to another device or save a JSON copy.": "दूसरे फोन पर ले जाने के लिए लिंक या बैकअप कॉपी करें।",
  "Not reviewed by a pharmacist.": "फार्मासिस्ट द्वारा जाँचा हुआ नहीं है।",
  "Tap a tablet when you take one out of the strip.": "जब पत्ता इस्तेमाल करें तो निकाली गई गोली पर टैप करें।",
  "This pack is expired — do not use it.": "इस पैक की तारीख निकल चुकी है — इसे इस्तेमाल न करें।",
  "Start your household cabinet in 30 seconds": "30 सेकंड में अपने घर की दवाओं की लिस्ट शुरू करें",
  "Add a common pack in one tap, or use + Add medicine above.": "एक टैप में कोई आम दवा जोड़ें, या ऊपर '+ दवा जोड़ें' दबाएँ।",
  "Taking both together can mean a double dose.": "दोनों एक साथ लेने से डबल डोज़ हो सकती है।",
  "counted": "गिने गए", "Name": "नाम", "not set": "सेट नहीं",
  "Add a room, drawer, shelf, or bag where household medicines are kept.": "वह कमरा, दराज़, शेल्फ या बैग जोड़ें जहाँ घर की दवाएँ रखी जाती हैं।",
  "Storage place name": "रखने की जगह का नाम", "Room condition": "जगह का मौसम / स्थिति",
  "e.g. Pooja room shelf": "जैसे: पूजा घर की शेल्फ",
  "Explore sample cabinet (Asha, Ravi & Meera) in one tap.": "एक क्लिक में डेमो घर (आशा, रवि और मीरा) देख कर समझें।",
  "Sign in or use the Demo User below to import the shared household link.": "शेयर किया गया घर खोलने के लिए साइन इन करें या डेमो यूज़र चुनें।",
  "or": "या", "Already have a family code?": "क्या आपके पास पहले से फैमिली कोड है?",
  "e.g. Dadaji or Meera": "जैसे: दादाजी या मीरा", "e.g. Sharma Home": "जैसे: शर्मा परिवार", "6-char code": "6-अक्षर का कोड",
  "Search online": "ऑनलाइन खोजें", "Total packs": "कुल दवाएँ", "Storage places": "रखने की जगहें",
  "Welcome back.": "वापस स्वागत है।", "Review": "देखें", "View": "देखें", "packs OK": "दवाएँ ठीक", "flagged": "पर ध्यान दें",
  "Opened bottle clocks": "खुलने के बाद की समय-सीमा", "Household safety snapshot": "घर की सुरक्षा झलक",
  "Doctor's prescription": "डॉक्टर की पर्ची वाली", "General (no prescription)": "सामान्य (बिना पर्ची)", "Emergency (India): 112": "इमरजेंसी (भारत): 112",
  "No duplicate salts across rooms.": "एक ही साल्ट की दो दवाएँ नहीं मिलीं।",
  "No drops or syrups marked opened yet.": "अभी कोई ड्रॉप या सिरप खुली हुई दर्ज नहीं है।",
  "Add medicine to buy...": "खरीदने वाली दवा जोड़ें...", "Add": "जोड़ें", "Remove": "हटाएँ",
  "In list": "लिस्ट में है", "+ List": "+ लिस्ट", "Added to shopping list": "खरीदने की लिस्ट में जोड़ा गया",
  "Removed from shopping list": "लिस्ट से हटाया गया", "Edit item": "लिस्ट की दवा बदलें",
  "Note (optional, e.g. 2 strips)": "नोट (जैसे: 2 पत्ते)", "Future buy": "बाद में खरीदनी है",
  "Barcode (optional)": "बारकोड नंबर (ज़रूरी नहीं)", "Scan barcode": "कैमरे से स्कैन", "Stop camera": "कैमरा बंद करें", "Scan image / QR": "फोटो / QR स्कैन",
  "Look up": "खोजें", "Point camera at box barcode": "दवा के डिब्बे का बारकोड या QR कैमरे के सामने रखें",
  "Demo family code": "डेमो फैमिली कोड", "(or use a code created on this browser)": "(या इसी ब्राउज़र पर बना कोड डालें)",
  "Expiry alert window": "एक्सपायरी चेतावनी समय", "Warn before expiry": "एक्सपायरी से कितने दिन पहले अलर्ट दिखे",
  "30 days": "30 दिन", "60 days": "60 दिन", "90 days": "90 दिन", "Household care": "परिवार और डॉक्टर",
  "Emergency & doctor contact": "फैमिली डॉक्टर और मदद नंबर", "Doctor or clinic name": "डॉक्टर या क्लिनिक का नाम",
  "Phone / helpline": "फ़ोन / हेल्पलाइन नंबर", "Save contact": "संपर्क सेव करें",
  "Make view only": "सिर्फ देखने का अधिकार दें", "Allow updates": "बदलाव का अधिकार दें", "Remove member": "हटाएँ", "On": "चालू", "Off": "बंद", "New code": "नया कोड",
  "Continue with Google": "Google से साइन इन करें", "Cloud sync": "क्लाउड सिंक",
  "Delete account": "अकाउंट हटाएँ", "Account deleted": "अकाउंट हटा दिया गया", "Delete permanently": "हमेशा के लिए हटाएँ",
  "I understand this action cannot be undone.": "मैं समझता/समझती हूँ कि यह वापस नहीं हो सकता।",
  "This permanently removes your MediShelf account and sign-in data.": "इससे आपका MediShelf अकाउंट और लॉगिन डेटा हमेशा के लिए हट जाएगा।",
  "Signing in...": "साइन इन हो रहा है...", "Joining...": "जुड़ रहे हैं...", "Creating...": "अकाउंट बन रहा है...",
  "Connecting Google...": "Google से जुड़ रहे हैं...", "Deleting...": "हटाया जा रहा है...",
  "Take": "लें",
  "Cannot delete non-empty location": "दवा मौजूद होने के कारण यह जगह नहीं हटाई जा सकती",
  "Keep at least one storage place": "कम से कम एक जगह रखना ज़रूरी है",
  "View-only members cannot delete places": "सिर्फ देखने वाले सदस्य जगह नहीं हटा सकते",
  "e.g. Dr. Mehta Clinic": "जैसे: डॉ. मेहता क्लिनिक",
  "e.g. 98765 43210": "जैसे: 98765 43210",
  "Low stock": "कम स्टॉक", "Low stocks": "कम स्टॉक", "Expiring soon": "जल्द एक्सपायर", "All stocked": "पूरा स्टॉक",
  "Critical": "ज़रूरी", "Healthy": "पर्याप्त", "Stock": "स्टॉक", "Alert at": "अलर्ट",
  "Ready for your first pack": "पहली दवा जोड़ने के लिए तैयार", "Tap + above to stock your cabinet": "शुरू करने के लिए ऊपर + दबाएँ",
  "Hello,": "नमस्ते,", "Good morning!": "सुप्रभात!", "Good afternoon!": "नमस्कार!", "Good evening!": "शुभ संध्या!",
  "Prescriptions": "पर्ची वाली", "All packs": "सभी दवाएँ", "Matching packs": "चुनी हुई दवाएँ",
  "Search medicines or salts...": "दवा या साल्ट का नाम लिखें...", "No packs match this filter": "इस श्रेणी में अभी कोई दवा नहीं है",
  "Scan": "स्कैन", "Add medicine to stock": "स्टॉक में नई दवा जोड़ें", "Household stock": "घर का स्टॉक",
  "Tap to add your first medicine": "शुरू करने के लिए पहली दवा जोड़ें",
  "Storage places & shelf check": "दवा की जगहें और शेल्फ जाँच",
  "Check shelves": "शेल्फ जाँचें", "Another shelf": "दूसरी जगह", "Done": "हो गया",
  "Empty cabinet": "कैबिनेट खाली है", "Empty": "खाली", "Search": "खोजें",
  "Quick status filters": "त्वरित फ़िल्टर", "Join": "जुड़ें",
  "Barcode / QR (optional)": "बारकोड / QR (ज़रूरी नहीं)",
  "Add a common pack in one tap, or use + on the jar card.": "एक टैप में आम दवा जोड़ें, या जार कार्ड पर + दबाएँ।",
  "Could not save. Browser storage is full or blocked.": "सेव नहीं हो सका। ब्राउज़र स्टोरेज भरा या बंद हो सकता है।",
  "Saved on this browser only — use Continue with Google below for multi-device cloud sync.": "सिर्फ इसी ब्राउज़र पर सेव होगा — सभी फ़ोन/कंप्यूटर में सिंक के लिए नीचे Google से जुड़ें।",
  "Copy list image": "लिस्ट की फोटो कॉपी करें", "Shopping list image copied": "लिस्ट की फोटो कॉपी हो गई",
  "Download PNG": "फोटो डाउनलोड करें",
  "People & places": "सदस्य और जगहें", "Comfort & backup": "आराम और बैकअप", "Preferences": "पसंद",
  "Display & sound": "स्क्रीन और आवाज़", "Alerts": "अलर्ट", "Danger zone": "सावधानी क्षेत्र",
  "Viewing as": "सक्रिय प्रोफ़ाइल:", "Save file": "फ़ाइल सेव करें",
  "Backup file downloaded": "बैकअप फ़ाइल डाउनलोड हो गई",
  "Save a file, copy backup text, or share a cabinet link.": "बैकअप फ़ाइल सेव करें, कॉपी करें या घर का लिंक शेयर करें।",
  "Choose backup file (.json)": "बैकअप फ़ाइल चुनें (.json)",
  "Or paste backup text below:": "या नीचे बैकअप टेक्स्ट पेस्ट करें:",
  "members": "सदस्य", "member": "सदस्य", "place": "जगह",
  "Saved barcodes": "सेव किए गए बारकोड", "Scan a box": "बॉक्स स्कैन करें",
  "Scanned boxes you save appear here for 1-tap lookup next time.": "स्कैन करके सेव की गई दवाएँ यहाँ दिखेंगी ताकि अगली बार तुरंत मिल जाएँ।",
  "Fridge & cupboard sheet": "अलमारी की प्रिंट शीट",
  "Keep a clean paper copy of your medicines and rooms on the fridge.": "अपने घर की दवाओं की साफ़ लिस्ट प्रिंट करके फ्रिज या अलमारी पर लगाएँ।",
  "Print sheet": "शीट प्रिंट करें",
  "No medicines in cabinet yet.": "अलमारी में अभी कोई दवा नहीं है।"
};

const t = s => (lang === "hi" && HI[s]) || s;
const locale = () => (lang === "hi" ? "hi-IN" : "en-IN");
const PLACE_HI = { "Kitchen cabinet": "किचन अलमारी", "Bedroom drawer": "बेडरूम दराज़", "Fridge door": "फ्रिज का दरवाज़ा", "Travel pouch": "ट्रैवल बैग", "Cabinet": "अलमारी" };
const UNIT_HI = { tablet: "गोली", tablets: "गोलियाँ", capsule: "कैप्सूल", capsules: "कैप्सूल", bottle: "बोतल", bottles: "बोतलें", sachet: "पैकेट", sachets: "पैकेट", tube: "ट्यूब", tubes: "ट्यूब" };
const FORM_HI = { Tablet: "गोली", Capsule: "कैप्सूल", Syrup: "सिरप", Sachet: "पैकेट", Drops: "ड्रॉप्स", Ointment: "मरहम", Other: "अन्य" };
const placeLabel = loc => (lang === "hi" && PLACE_HI[loc]) || loc;
const unitLabel = u => (lang === "hi" && UNIT_HI[(u || "").toLowerCase()]) || u;
const personLabel = p => (lang === "hi" && p === "Everyone" ? "सबके लिए" : p);
const formLabel = f => (lang === "hi" && FORM_HI[f]) || f;
const openedNote = op => lang === "hi" ? `${op.daysAgo} दिन पहले खोली (${op.left} दिन बाकी)` : `Opened ${op.daysAgo}d (${op.left}d left)`;
const openedAgoNote = op => lang === "hi" ? `${op.daysAgo} दिन पहले खोली गई` : `Opened ${op.daysAgo}d ago`;
const openedRatioNote = op => lang === "hi" ? `खुली हुई: ${op.daysAgo}/${op.limit} दिन` : `${op.daysAgo}d/${op.limit}d`;

function formatLogEntry(e, hideSelf = false) {
  const txt = String(e.text || "");
  const isSelf = hideSelf && me()?.name && String(e.who || "").toLowerCase() === me().name.toLowerCase();
  const who = esc(e.who);
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  if (lang !== "hi") return isSelf ? esc(cap(txt)) : `<strong>${who}</strong> ${esc(txt)}`;
  const prefix = isSelf ? "" : `<strong>${who}</strong> `;
  let m;
  if ((m = txt.match(/^used 1 of (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}${esc(m[1])} में से 1 इस्तेमाल की`;
  if ((m = txt.match(/^moved (.+?) to (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}${esc(m[1])} को ${esc(placeLabel(m[2]))} में रखा`;
  if ((m = txt.match(/^added the storage place (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}नई जगह "${esc(placeLabel(m[1]))}" जोड़ी`;
  if ((m = txt.match(/^removed empty place (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}खाली जगह "${esc(placeLabel(m[1]))}" हटाई`;
  if ((m = txt.match(/^updated storage condition for (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}"${esc(placeLabel(m[1]))}" की स्थिति बदली`;
  if ((m = txt.match(/^marked (.+?) opened on (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}${esc(m[1])} खोलने की तारीख (${esc(m[2])}) दर्ज की`;
  if ((m = txt.match(/^set aside expired (.+?) for disposal$/))) return `${prefix}${isSelf ? "" : "ने "}एक्सपायर ${esc(m[1])} को फेंकने के लिए अलग रखा`;
  if ((m = txt.match(/^confirmed disposal of (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}${esc(m[1])} को फेंकने की पुष्टि की`;
  if ((m = txt.match(/^deleted (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}${esc(m[1])} हटा दी`;
  if ((m = txt.match(/^updated (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}${esc(m[1])} की जानकारी बदली`;
  if ((m = txt.match(/^added (.+)$/))) return `${prefix}${isSelf ? "" : "ने "}${esc(m[1])} जोड़ी`;
  if (txt === "removed all medicines") return `${prefix}${isSelf ? "" : "ने "}सभी दवाएँ हटा दीं`;
  if ((m = txt.match(/^counted (.+?): (\d+) (\S+) \(was (\d+)\)$/))) return `${prefix}${isSelf ? "" : "ने "}${esc(m[1])} की गिनती की: ${m[2]} ${esc(unitLabel(m[3]))} (पहले ${m[4]})`;
  if ((m = txt.match(/^could not find (.+?) in (.+)$/))) return `${prefix}${isSelf ? "" : "को "}${esc(placeLabel(m[2]))} में ${esc(m[1])} नहीं मिली`;
  return `${prefix}${esc(txt)}`;
}
function refText(r) {
  if (!r) return null;
  const loc = lang === "hi" && r.hi ? r.hi : null;
  return {
    name: loc?.name || r.name,
    uses: loc?.uses || r.uses,
    warnings: loc?.warnings || r.warnings,
    storageNote: loc?.storageNote || r.storageNote || "",
    source: r.source,
    url: r.url,
    revised: r.revised,
    storageRule: r.storageRule || "dry",
    openDays: r.openDays || null
  };
}

/* ---------- derived ---------- */
const me = () => state.members.find(m => m.id === state.me) || state.members[0];
const canEdit = () => me().role === "edit";
const lock = () => (canEdit() ? "" : "disabled");
const byId = id => state.meds.find(m => m.id === id);
const ref = m => (m && Object.hasOwn(REFERENCES, m.ref) ? REFERENCES[m.ref] : null);
const placeKind = loc => {
  if (state.placeKinds && state.placeKinds[loc]) return state.placeKinds[loc];
  const n = (loc || "").toLowerCase();
  if (/fridge|refrigerator|cooler/.test(n)) return "fridge";
  if (/kitchen|bath|washroom|sink/.test(n)) return "humid";
  if (/pouch|bag|travel|purse|kit/.test(n)) return "travel";
  return "dry";
};
const kindLabels = {
  dry: "Cool & dry",
  humid: "Warm / steam risk",
  fridge: "Fridge (2-8°C)",
  travel: "Travel / heat risk"
};
const daysLeft = med => { const [y, m] = med.expiry.split("-").map(Number); const now = new Date(); now.setHours(0, 0, 0, 0); return Math.round((new Date(y, m, 0) - now) / 864e5); };
const isBoxExpired = m => daysLeft(m) < 0;

function openStatus(m) {
  if (!m.opened || !/^\d{4}-\d{2}-\d{2}$/.test(m.opened)) return null;
  const r = ref(m);
  const limit = r?.openDays || (m.form === "Drops" ? 28 : m.form === "Syrup" ? 60 : m.form === "Ointment" ? 90 : 0);
  if (!limit) return null;
  const openedDate = new Date(m.opened + "T00:00:00");
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const daysAgo = Math.max(0, Math.round((now - openedDate) / 864e5));
  const left = limit - daysAgo;
  return { daysAgo, limit, left, expiredByOpen: left < 0, soonByOpen: left >= 0 && left <= 7 };
}
const isExpired = m => isBoxExpired(m) || !!openStatus(m)?.expiredByOpen;
const isSoon = m => !isExpired(m) && (daysLeft(m) <= warnDays || !!openStatus(m)?.soonByOpen);
const isLow = m => m.qty <= m.low;

function storageIssue(m) {
  const r = ref(m);
  const kind = placeKind(m.location);
  const rule = r?.storageRule || (m.form === "Drops" ? "cool" : "dry");
  if (rule === "fridge" && kind !== "fridge") return t("Needs refrigerator (2-8°C). Move to fridge.");
  if ((rule === "dry" || rule === "cool") && kind === "humid") return t("Warm or steam risk here. Keep in a cool, dry drawer away from stove/bathroom.");
  if (rule === "cool" && kind === "travel") return t("Keep cool; avoid leaving in warm travel bags.");
  if ((m.form === "Syrup" || m.form === "Ointment") && kind === "fridge" && rule !== "fridge") return t("Usually stored at room temperature — check label before refrigerating.");
  return "";
}

const fmtExp = m => { const [y, mo] = m.expiry.split("-").map(Number); return new Date(y, mo - 1).toLocaleDateString(locale(), { month: "short", year: "numeric" }); };
const fmtDay = at => new Date(at).toLocaleDateString(locale(), { day: "numeric", month: "short" });
const issues = () => state.meds.filter(m => isExpired(m) || isSoon(m) || isLow(m) || !!storageIssue(m));
const duplicates = () => Object.entries(REFERENCES).map(([k, r]) => [r, state.meds.filter(m => m.ref === k && m.qty > 0 && !isExpired(m))]).filter(([, a]) => a.length > 1);
const places = () => [...new Set([...state.locations, ...state.meds.map(m => m.location)])];
const peopleList = () => [...new Set(state.meds.map(m => (m.forWhom || "").trim()).filter(Boolean))];
const q = () => query.trim().toLowerCase();
const matchesPerson = m => personFilter === "all" || (m.forWhom || "").trim().toLowerCase() === personFilter.toLowerCase();
const matchesStatus = m => statusFilter === "all"
  || (statusFilter === "rx" && !!m.rx)
  || (statusFilter === "low" && (isLow(m) || m.qty <= 0))
  || (statusFilter === "soon" && (isSoon(m) || isExpired(m)));
const matches = m => {
  if (!matchesPerson(m) || !matchesStatus(m)) return false;
  if (!q()) return true;
  const r = ref(m), rt = refText(r);
  return [m.name, m.location, m.forWhom, r?.name, rt?.name, m.notes].join(" ").toLowerCase().includes(q());
};

function priorityTag(m) {
  const op = openStatus(m);
  if (isBoxExpired(m)) return `<span class="tag bad">${t("Expired")}</span>`;
  if (op?.expiredByOpen) return `<span class="tag bad">${t("Opened expired")}</span>`;
  if (isSoon(m)) return `<span class="tag warn">${op?.soonByOpen ? `${t("Opened soon")} (${lang === "hi" ? `${op.left} दिन` : `${op.left}d`})` : t("Expires soon")}</span>`;
  if (m.qty <= 0) return `<span class="tag bad">${t("Out of stock")}</span>`;
  if (storageIssue(m)) return `<span class="tag warn">${t("Storage check")}</span>`;
  if (isLow(m)) return `<span class="tag warn">${t("Running low")}</span>`;
  return "";
}
function tags(m) {
  let h = "";
  const op = openStatus(m);
  if (isBoxExpired(m)) h += `<span class="tag bad">${t("Expired")}</span>`;
  else if (op?.expiredByOpen) h += `<span class="tag bad">${t("Opened expired")} (${openedRatioNote(op)})</span>`;
  else if (isSoon(m)) h += `<span class="tag warn">${op?.soonByOpen ? `${t("Opened soon")} (${lang === "hi" ? `${op.left} दिन` : `${op.left}d`})` : t("Expires soon")}</span>`;
  if (m.qty <= 0) h += `<span class="tag bad">${t("Out of stock")}</span>`;
  else if (isLow(m)) h += `<span class="tag warn">${t("Running low")}</span>`;
  if (storageIssue(m)) h += `<span class="tag info">${t("Storage check")}</span>`;
  return h || `<span class="tag ok">${t("In date")}</span>`;
}
function logIt(text) { state.log.unshift({ who: me().name, text, at: Date.now() }); state.log.length = Math.min(state.log.length, 40); }

/* ---------- feedback: toast, sound, confetti ---------- */
function hideToast() {
  toastEl.classList.remove("show");
  clearTimeout(toast.clearId);
  toast.clearId = setTimeout(() => {
    if (!toastEl.classList.contains("show")) {
      toastEl.textContent = "";
      toastEl.hidden = true;
    }
  }, 240);
}
function toast(msg, undo) {
  (dlg.open ? dlg : document.body).appendChild(toastEl);
  clearTimeout(toast.id); clearTimeout(toast.clearId);
  toastEl.hidden = false;
  toastEl.textContent = msg;
  if (undo) { const b = document.createElement("button"); b.type = "button"; b.className = "btn quiet sm"; b.textContent = t("Undo"); b.onclick = () => { hideToast(); undo(); }; toastEl.appendChild(b); }
  toastEl.classList.add("show");
  toast.id = setTimeout(hideToast, undo ? 6000 : 2600);
}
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
    c.style.cssText = `left:${Math.random() * 100}vw;background:${["#0b6b4f", "#e89a12", "#c8323c", "#2f5d9e", "#fff"][i % 5]};animation-delay:${Math.random() * .5}s`;
    document.body.appendChild(c); setTimeout(() => c.remove(), 2500);
  }
}

function customSelect({ name = "", value = "", options = [], cls = "btn quiet sm", extra = "", disabled = false }) {
  const sel = options.find(([v]) => String(v) === String(value)) || options[0] || ["", ""];
  return `<div class="ms-dd">
    ${name ? `<input type="hidden" name="${esc(name)}" value="${esc(sel[0])}">` : ""}
    <button type="button" class="${cls} ms-dd-btn" data-dd-toggle aria-expanded="false" ${extra} ${disabled ? "disabled" : ""}>${esc(sel[1])}</button>
    <div class="ms-dd-pop" hidden>${options.map(([v, l]) => `<button type="button" data-dd-val="${esc(v)}" ${extra} aria-current="${String(v) === String(sel[0])}">${esc(l)}</button>`).join("")}</div>
  </div>`;
}

function setField(form, name, val) {
  const el = form[name];
  if (!el) return;
  el.value = val;
  const dd = el.closest?.(".ms-dd");
  if (dd) {
    const opt = $$(".ms-dd-pop button", dd).find(b => b.dataset.ddVal === String(val));
    if (opt) {
      $(".ms-dd-btn", dd).textContent = opt.textContent;
      $$(".ms-dd-pop button", dd).forEach(b => b.setAttribute("aria-current", b === opt ? "true" : "false"));
    }
  }
}
function inShoppingList(m) {
  if ((isLow(m) || isExpired(m)) && !(state.shopHide || []).includes(m.id)) return true;
  return (state.shopExtra || []).some(x => x.medId === m.id);
}
function shoppingEntries() {
  const hide = new Set(state.shopHide || []);
  const auto = state.meds
    .filter(m => (isLow(m) || isExpired(m)) && !hide.has(m.id))
    .map(m => ({
      kind: "auto",
      medId: m.id,
      label: `${m.name}${m.strength ? ` ${m.strength}` : ""}`,
      sub: isExpired(m) ? t("Expired") : `${m.qty} ${unitLabel(m.unit)}`,
      rx: !!m.rx,
      done: bought.has(m.id)
    }));
  const extra = (state.shopExtra || []).map(x => ({
    kind: "extra",
    extraId: x.id,
    medId: x.medId || 0,
    label: x.name,
    sub: x.note || (x.medId ? t("Cabinet") : t("Future buy")),
    rx: !!x.rx,
    done: !!x.done
  }));
  return [...auto, ...extra];
}
function renderShoppingPanel(inSidebar = false) {
  const entries = shoppingEntries();
  const listHtml = entries.length
    ? `<ul class="lines">${entries.map(x => x.kind === "auto"
      ? `<li class="${x.done ? "done" : ""}">
          <label class="shop-item-label"><input type="checkbox" class="tick" data-buy="${x.medId}" ${x.done ? "checked" : ""}><span class="shop-item-txt"><strong>${esc(x.label)}</strong>${x.rx ? ` <small class="muted">(${t("Prescription")})</small>` : ""}<small class="muted" style="display:block">${esc(x.sub)}</small></span></label>
          <span class="shop-row-actions">
            <button type="button" class="btn quiet sm" data-act="edit" data-id="${x.medId}" ${lock()}>${t("Restocked")}</button>
            <button type="button" class="btn quiet sm shop-ico-btn del" data-shop-rm-auto="${x.medId}" title="${t("Remove")}" aria-label="${t("Remove")} ${esc(x.label)}" ${lock()}>&times;</button>
          </span>
        </li>`
      : `<li class="${x.done ? "done" : ""}">
          <label class="shop-item-label"><input type="checkbox" class="tick" data-buy-extra="${x.extraId}" ${x.done ? "checked" : ""}><span class="shop-item-txt"><strong>${esc(x.label)}</strong>${x.rx ? ` <small class="muted">(${t("Prescription")})</small>` : ""}${x.sub ? `<small class="muted" style="display:block">${esc(x.sub)}</small>` : ""}</span></label>
          <span class="shop-row-actions">
            <button type="button" class="btn quiet sm shop-ico-btn" data-shop-edit="${x.extraId}" title="${t("Edit")}" aria-label="${t("Edit")} ${esc(x.label)}" ${lock()}>&#9998;</button>
            <button type="button" class="btn quiet sm shop-ico-btn del" data-shop-rm-extra="${x.extraId}" title="${t("Remove")}" aria-label="${t("Remove")} ${esc(x.label)}" ${lock()}>&times;</button>
          </span>
        </li>`).join("")}</ul>`
    : `<p class="muted" style="margin-top:.55rem">${t("Nothing to buy.")}</p>`;

  return `<aside class="panel rb-spotlight ${inSidebar ? "cab-shop-panel" : ""}">
    <div class="row between">
      <h2 style="border:0;padding:0">${t("Shopping list")} <small class="muted" style="font-size:.82rem;font-weight:600">(${entries.length})</small></h2>
    </div>
    ${!inSidebar ? `<p class="muted" style="margin:.25rem 0 0">${t("Low or expired items. Tick them off at the shop. Check prescription items with the doctor or pharmacist.")}</p>` : ""}
    <form class="shop-add-form" data-shop-add-form="1">
      <input name="name" required maxlength="60" placeholder="${t("Add medicine to buy...")}" aria-label="${t("Add medicine to buy...")}" ${lock()}>
      <button class="btn quiet sm" ${lock()}>${t("Add")}</button>
    </form>
    ${listHtml}
    ${entries.length ? `<div class="row" style="margin-top:.85rem;gap:.45rem"><button type="button" class="btn quiet sm" data-act="copylist">${t("Copy list")}</button><button type="button" class="btn quiet sm" data-act="copyListImg">${t("Copy list image")}</button><button type="button" class="btn quiet sm" data-act="sharelist">${t("Share / WhatsApp")}</button></div>` : ""}
  </aside>`;
}

function cardStudioImg(m) {
  if (m.photo) return m.photo;
  const f = (m.form || "").toLowerCase();
  const u = (m.unit || "").toLowerCase();
  if (f === "sachet" || f === "sachets" || u.startsWith("sachet") || /\bsachet\b/i.test(m.name || "")) return "assets/med-sachets.jpg";
  if (f === "capsule" || f === "capsules" || u.startsWith("capsule")) return "assets/med-capsules.jpg";
  if (f === "ointment" || f === "cream" || f === "gel" || u.startsWith("tube")) return "assets/med-ointment.jpg";
  if (f === "syrup") return "assets/med-syrup.jpg";
  if (f === "drops") return "assets/med-drops.jpg";
  if (f === "other" && u.startsWith("bottle")) return "assets/med-syrup.jpg";
  return "assets/med-tablets.jpg?v=2";
}
function featuredStockCard(compact = false) {
  const total = state.meds.length;
  const allPlaces = places();
  const iss = issues();
  const lowOnlyCount = state.meds.filter(m => isLow(m) || m.qty <= 0).length;
  const hasExpired = state.meds.some(isExpired);
  const badgeTone = !total ? "empty" : (hasExpired || lowOnlyCount) ? "bad" : iss.length ? "warn" : "ok";
  const badgeLabel = !total ? t("Empty") : iss.length ? `${iss.length} ${t("flagged")}` : t("Healthy");
  const okCount = Math.max(0, total - iss.length);
  const pct = total ? Math.max(8, Math.round((okCount / total) * 100)) : 0;
  const pillLabel = !total
    ? t("Empty cabinet")
    : lowOnlyCount
      ? (lang === "hi" ? `${lowOnlyCount} ${t("Low stock")}` : `${lowOnlyCount} ${t(lowOnlyCount === 1 ? "Low stock" : "Low stocks")}`)
      : iss.length
        ? (lang === "hi" ? `${iss.length} ${t("flagged")}` : `${iss.length} ${t("flagged")}`)
        : t("All stocked");
  const summaryLine = total
    ? (lang === "hi"
      ? `${total} ${t(total === 1 ? "item" : "items")} &bull; ${allPlaces.length} ${t("places")}`
      : `${total} ${t(total === 1 ? "item" : "items")} across ${allPlaces.length} ${allPlaces.length === 1 ? "place" : "places"}`)
    : t("Tap to add your first medicine");
  const glassInner = `<div class="spot-glass-head">
      <div class="spot-glass-title">
        <strong>${canEdit() ? t("Add medicine to stock") : t("Household stock")}</strong>
        <small>${summaryLine}</small>
      </div>
      <span class="spot-badge ${badgeTone}">${esc(badgeLabel)}</span>
    </div>
    <div class="spot-meter"><i class="${badgeTone}" style="width:${pct}%"></i></div>`;
  return `<section class="stock-spotlight ${compact ? "is-compact" : ""} rb-spotlight" data-rb="tilt-card" data-tilt-max="4" ${ac({ trigger: "mount", distance: 30, duration: 0.58 })}>
    <img src="assets/med-jar-hero.jpg" alt="" class="stock-spot-bg" aria-hidden="true">
    <div class="stock-spot-scrim" aria-hidden="true"></div>
    <div class="stock-spot-top">
      <span class="spot-pill"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10H12V2Z" opacity=".92"/></svg><span>${esc(pillLabel)}</span></span>
      ${canEdit() ? `<button type="button" class="btn sm btn-ico spot-add-btn" data-act="add" aria-label="${t("Add medicine")}" title="${t("Add medicine")}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>` : ""}
    </div>
    ${canEdit() ? `<a href="#home" class="spot-glass" data-act="add">${glassInner}</a>` : `<div class="spot-glass static">${glassInner}</div>`}
  </section>`;
}
function homePackItem(m) {
  const canTake = !isExpired(m) && m.qty > 0 && canEdit();
  const inShop = inShoppingList(m);
  const pTag = priorityTag(m);
  const cap = capOf(m);
  const pct = Math.max(8, Math.min(100, Math.round((m.qty / cap) * 100)));
  const meterTone = isExpired(m) || isLow(m) ? "bad" : isSoon(m) ? "warn" : "ok";
  const sub = `${esc(m.strength || formLabel(m.form))} &bull; ${fmtExp(m)}`;
  return `<div class="slot rb-anim-item">
    <div class="item pack-card ${m.rx ? "rx" : ""} ${isExpired(m) ? "expired" : ""}" data-rb="tilt-card" data-tilt-max="7">
      <a href="#home" class="pack-open-link" data-open="${m.id}">
        <span class="pack-thumb is-studio">
          <img class="pack-studio-img" src="${esc(cardStudioImg(m))}" alt="" loading="lazy" draggable="false">
          <span class="pack-thumb-scrim" aria-hidden="true"></span>
          ${pTag}${m.rx ? `<span class="rx-stamp">Rx</span>` : ""}
          <span class="pack-stock-glass">
            <span class="pack-stock-row"><span>${m.qty} ${esc(unitLabel(m.unit))}</span><small>${m.low ? `${t("Alert at")} ${m.low}` : esc(formLabel(m.form))}</small></span>
            <span class="pack-meter"><i class="${meterTone}" style="width:${pct}%"></i></span>
          </span>
        </span>
        <span class="pack-body">
          <strong>${esc(m.name)}</strong>
          <span class="pack-meta">${sub}</span>
        </span>
      </a>
      ${canEdit() ? `<div class="pack-quick-bar">
        <button type="button" class="btn ${inShop ? "" : "quiet "}sm quick-shop-btn" data-shop-toggle="${m.id}" aria-pressed="${inShop}" title="${t(inShop ? "In list" : "+ List")}">${inShop ? `&#10003; ${t("In list")}` : t("+ List")}</button>
        ${canTake ? `<button type="button" class="btn quiet sm quick-use-btn" data-quick-use="${m.id}" title="${t("Used 1")}" aria-label="Take 1 of ${esc(m.name)}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></svg><span>${t("Take")}</span></button>` : ""}
      </div>` : ""}
    </div>
  </div>`;
}
function item(m) {
  const hasFilter = q() || personFilter !== "all";
  const found = hasFilter ? (matches(m) ? "found" : "dim") : "";
  const canTake = !isExpired(m) && m.qty > 0 && canEdit();
  const inShop = inShoppingList(m);
  const pTag = priorityTag(m);
  const sub = easy === "on"
    ? `${m.qty} ${esc(unitLabel(m.unit))}`
    : `${m.qty} ${esc(unitLabel(m.unit))} &bull; ${fmtExp(m)}`;
  return `<div class="slot rb-anim-item">
    <div class="item pack-card ${m.rx ? "rx" : ""} ${isExpired(m) ? "expired" : ""} ${found}" data-drag="${m.id}" data-rb="tilt-card" data-tilt-max="7">
      <a href="#cabinet" class="pack-open-link" data-open="${m.id}">
        <span class="pack-thumb">
          <span class="art">${packArt(m)}</span>
          ${pTag}${m.rx ? `<span class="rx-stamp">Rx</span>` : ""}
        </span>
        <span class="pack-body">
          <strong>${esc(m.name)}</strong>
          <span class="pack-meta">${sub}</span>
        </span>
      </a>
      ${canEdit() ? `<div class="pack-quick-bar">
        <button type="button" class="btn quiet sm quick-shop-btn" data-shop-toggle="${m.id}" aria-pressed="${inShop}" title="${t(inShop ? "In list" : "+ List")}">${inShop ? `&#10003; ${t("In list")}` : t("+ List")}</button>
        ${canTake ? `<button type="button" class="btn quiet sm quick-use-btn" data-quick-use="${m.id}" title="${t("Used 1")}" aria-label="Take 1 of ${esc(m.name)}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></svg><span>${t("Take")}</span></button>` : ""}
      </div>` : ""}
    </div>
  </div>`;
}
function listRow(m) {
  const hasFilter = q() || personFilter !== "all";
  const found = hasFilter ? (matches(m) ? "found" : "dim") : "";
  const canTake = !isExpired(m) && m.qty > 0 && canEdit();
  const inShop = inShoppingList(m);
  const pTag = priorityTag(m) || `<span class="tag ok">${t("In date")}</span>`;
  return `<tr class="rb-anim-item ${found}" data-drag="${m.id}">
    <td><button type="button" class="list-pack-btn" data-open="${m.id}"><span class="mini">${packArt(m)}<span><strong>${esc(m.name)}${m.rx ? ` <span class="rx-stamp">Rx</span>` : ""}</strong><small class="muted">${esc(placeLabel(m.location))} &bull; ${fmtExp(m)}</small></span></span></button></td>
    <td>${pTag}</td>
    <td><span class="row" style="justify-content:flex-end;gap:.35rem"><strong>${m.qty} ${esc(unitLabel(m.unit))}</strong>${canEdit() ? `<button type="button" class="btn quiet sm" data-shop-toggle="${m.id}" aria-pressed="${inShop}">${inShop ? `&#10003; ${t("In list")}` : t("+ List")}</button>` : ""}${canTake ? `<button type="button" class="btn quiet sm quick-use-btn" data-quick-use="${m.id}" title="${t("Used 1")}" aria-label="Take 1 of ${esc(m.name)}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></svg><span>${t("Take")}</span></button>` : ""}</span></td>
  </tr>`;
}
function placeRow() {
  const hasFilter = q() || personFilter !== "all" || statusFilter !== "all";
  const iss = issues();
  const warnIco = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>`;
  return `<button type="button" class="room-tab" data-place="all" aria-pressed="${place === "all"}">${placeArt("shelves")}<span>${t("All places")}</span><small class="room-cnt">${state.meds.length}</small></button>` +
    places().map((loc, i) => {
      const list = state.meds.filter(m => m.location === loc);
      const bad = list.filter(m => isExpired(m) || isSoon(m) || isLow(m) || !!storageIssue(m)).length;
      const cls = hasFilter ? (list.some(matches) ? "hit" : "dim") : "";
      return `<button type="button" class="room-tab ${cls}" data-place="${i}" aria-pressed="${place === i}">${placeArt(loc)}<span>${esc(placeLabel(loc))}</span><small class="room-cnt">${list.length}</small>${bad ? `<span class="dot" title="${bad} ${t("need attention")}">${bad}</span>` : ""}</button>`;
    }).join("") +
    (iss.length ? `<span class="room-sep" aria-hidden="true"></span><button type="button" class="room-tab attn" data-place="attn" aria-pressed="${place === "attn"}">${warnIco}<span>${t("Needs attention")}</span><span class="dot">${iss.length}</span></button>` : "") +
    (canEdit() ? `<button type="button" class="btn quiet sm add-room-btn" data-act="addPlaceDlg">+ ${t("Add place")}</button>` : "");
}
function cabinet(loc) {
  const list = state.meds.filter(m => m.location === loc && (easy !== "on" || matchesPerson(m)) && (statusFilter === "all" || matchesStatus(m)));
  if (statusFilter !== "all" && place === "all" && !list.length) return "";
  const last = state.checks[loc];
  const metaHeader = place === "all"
    ? `<div class="cab-head"><div><h2>${esc(placeLabel(loc))}</h2><span class="tag info">${t(kindLabels[placeKind(loc)])}</span></div><span class="muted">${last ? `${t("Checked")} ${fmtDay(last.at)}` : t("Not checked yet")}</span></div>`
    : `<div class="cab-subhead"><div><strong>${esc(placeLabel(loc))}</strong><span class="tag info">${t(kindLabels[placeKind(loc)])}</span></div><span class="muted">${last ? `${t("Checked")} ${fmtDay(last.at)} — ${esc(last.who)}` : t("Not checked yet")}</span></div>`;
  const body = list.length
    ? (cabView === "list"
      ? `<div class="table-wrap"><table class="alerts-table cab-table"><tbody ${ac({ trigger: "mount", distance: 20, duration: 0.45, stagger: 0.035 })}>${list.map(listRow).join("")}</tbody></table></div>`
      : `<div class="items" ${ac({ trigger: "mount", distance: 26, duration: 0.5, stagger: 0.04 })}>${list.map(item).join("")}</div>`)
    : `<p class="muted">${t("Nothing stored here yet. Add a medicine, or drag one in from another place.")}</p>`;
  return `<section class="cabinet" ${ac({ trigger: "mount", distance: 24, duration: 0.5, blur: 2 })}>${metaHeader}<div class="inside">${body}</div></section>`;
}
function attentionSection() {
  const gone = state.meds.filter(isExpired), soon = state.meds.filter(isSoon), stor = state.meds.map(m => [m, storageIssue(m)]).filter(([, msg]) => msg);
  const dryPlace = state.locations.find(l => placeKind(l) === "dry");
  const rows = [
    ...gone.map(m => {
      const op = openStatus(m);
      return { m, kind: "bad", tag: t(op?.expiredByOpen ? "Opened expired" : "Expired"), note: op?.expiredByOpen ? openedAgoNote(op) : `${t("Exp")}: ${fmtExp(m)}`, action: `<button type="button" class="btn danger sm" data-act="dispose" data-id="${m.id}" ${lock()}>${t("Set aside for disposal")}</button>` };
    }),
    ...soon.map(m => {
      const op = openStatus(m);
      return { m, kind: "warn", tag: t(op?.soonByOpen ? "Opened soon" : "Expires soon"), note: op?.soonByOpen ? openedNote(op) : `${t("Exp")}: ${fmtExp(m)}`, action: `<button type="button" class="btn quiet sm" data-open="${m.id}">${t("Open")}</button>` };
    }),
    ...stor.map(([m, msg]) => ({ m, kind: "warn", tag: t("Storage check"), note: msg, action: `${dryPlace && m.location !== dryPlace && placeKind(m.location) === "humid" ? `<button type="button" class="btn quiet sm" data-act="quickDry" data-id="${m.id}" ${lock()}>${t("Move to")} ${esc(placeLabel(dryPlace))}</button> ` : ""}<button type="button" class="btn quiet sm" data-open="${m.id}">${t("Open")}</button>` }))
  ];
  return `<section class="cabinet" ${ac({ trigger: "mount", distance: 24, duration: 0.5, blur: 2 })}>
    <div class="cab-subhead"><div><strong>${t("Needs attention")}</strong><span class="tag warn">${rows.length}</span></div><span class="muted">${t("Storage checks")} &bull; ${t("Expired")}</span></div>
    <div class="inside" style="padding:${rows.length ? "0" : "1rem 1.2rem"}">${rows.length
      ? `<div class="table-wrap"><table class="alerts-table"><thead><tr><th>${t("Medicine")}</th><th>${t("Room")}</th><th>${t("Issue")}</th><th>${t("Action")}</th></tr></thead><tbody>${rows.map(r => `<tr data-row="${r.m.id}"><td><button type="button" class="list-pack-btn" data-open="${r.m.id}"><span class="mini">${packArt(r.m)}<span><strong>${esc(r.m.name)}</strong><small class="muted">${r.m.qty} ${esc(unitLabel(r.m.unit))}</small></span></span></button></td><td>${esc(placeLabel(r.m.location))}</td><td><span class="tag ${r.kind}">${esc(r.tag)}</span><p class="issue-note">${esc(r.note)}</p></td><td><span class="table-actions">${r.action}</span></td></tr>`).join("")}</tbody></table></div>`
      : `<p class="muted">${t("No expired strips, 28-day deadlines, or room warnings.")}</p>`}</div>
  </section>`;
}
function stage() {
  const all = places();
  if (place === "attn") return attentionSection();
  if (place === "all" && cabView === "list") {
    const allList = state.meds.filter(m => easy !== "on" || matchesPerson(m));
    return `<section class="cabinet" ${ac({ trigger: "mount", distance: 24, duration: 0.5 })}><div class="inside">${allList.length ? `<div class="table-wrap"><table class="alerts-table cab-table"><tbody ${ac({ trigger: "mount", distance: 20, duration: 0.45, stagger: 0.035 })}>${allList.map(listRow).join("")}</tbody></table></div>` : `<p class="muted">${t("Nothing stored here yet. Add a medicine, or drag one in from another place.")}</p>`}</div></section>`;
  }
  return place === "all" ? all.map(cabinet).join("") : cabinet(all[place] ?? all[0] ?? "Cabinet");
}
function answer() {
  if (!q() && personFilter === "all" && statusFilter === "all") return "";
  const hits = state.meds.filter(matches);
  if (!hits.length) {
    return q()
      ? (lang === "hi"
        ? "घर में इस नाम की कोई दवा नहीं मिली। यहाँ सिर्फ दवा, साल्ट, जगह या व्यक्ति के नाम से खोजा जाता है, लक्षण से नहीं।"
        : "No medicine by that name at home. Search uses names, salts, places and people, not symptoms.")
      : statusFilter !== "all"
        ? (lang === "hi" ? "इस श्रेणी में अभी कोई दवा नहीं है।" : "No medicines match this filter right now.")
        : (lang === "hi"
          ? `${esc(personLabel(personFilter))} के लिए कोई दवा नहीं मिली।`
          : `No medicines assigned to ${esc(personFilter)}.`);
  }
  return hits.length === 1
    ? `${esc(hits[0].name)} → ${esc(placeLabel(hits[0].location))}`
    : (lang === "hi"
      ? `${hits.length} दवाएँ मिलीं।`
      : `${hits.length} packs shown.`);
}
function searchChanged() {
  if ((q() || personFilter !== "all" || statusFilter !== "all") && place !== "all") {
    const all = places(), here = state.meds.some(m => m.location === all[place] && matches(m)), hit = state.meds.find(matches);
    swing = !here && !!hit; if (swing) place = all.indexOf(hit.location);
  } else swing = false;
  $("#places").innerHTML = placeRow(); $("#stage").innerHTML = stage(); $("#answer").innerHTML = answer(); swing = false;
}

/* ---------- live medicine info search (OpenFDA + NLM RxTerms + Indian brand mapping) ---------- */
const SYMPTOM_TERMS = new Set([
  "fever", "bukhar", "headache", "sir dard", "cough", "khansi", "cold", "jukham", "pain", "dard",
  "stomach ache", "stomach pain", "pet dard", "acidity", "vomiting", "ulti", "diarrhea", "loose motion",
  "rash", "itching", "khujli", "sore throat", "body ache", "dizziness", "chakkar", "bp", "sugar", "insomnia"
]);
function resolveBrandEntry(raw) {
  const s = (raw || "").trim().toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ");
  if (!s) return null;
  if (Object.hasOwn(BRAND_SALTS, s)) return { brand: raw.trim(), ...BRAND_SALTS[s] };
  const first = s.split(" ")[0];
  if (first.length >= 3 && Object.hasOwn(BRAND_SALTS, first)) return { brand: raw.trim(), ...BRAND_SALTS[first] };
  const partial = Object.entries(BRAND_SALTS).find(([k]) => s.length >= 3 && k.startsWith(s));
  return partial ? { brand: raw.trim(), ...partial[1] } : null;
}
function looksLikeSymptom(raw) {
  const s = (raw || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!s || resolveBrandEntry(raw)) return false;
  return SYMPTOM_TERMS.has(s);
}
function cleanFdaText(arr, maxLen = 420) {
  const raw = (Array.isArray(arr) ? arr[0] : arr || "").replace(/\s+/g, " ").trim();
  if (!raw) return "";
  const stripped = raw
    .replace(/^(?:\d+(?:\.\d+)?\s+)?(?:INDICATIONS(?:\s+AND\s+USAGE)?|PURPOSE|USES?|WARNINGS?(?:\s+AND\s+PRECAUTIONS?)?|STORAGE(?:\s+AND\s+HANDLING)?|HOW\s+SUPPLIED\/STORAGE\s+AND\s+HANDLING|DO\s+NOT\s+USE)\b[:.\s-]*/i, "")
    .trim();
  if (stripped.length <= maxLen) return stripped;
  const cut = stripped.slice(0, maxLen);
  const lastPeriod = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return (lastPeriod > maxLen * 0.45 ? cut.slice(0, lastPeriod + 1) : cut + "...").trim();
}
function extractFdaWarnings(doc) {
  const parts = [];
  for (const field of [doc.boxed_warning, doc.do_not_use, doc.warnings, doc.warnings_and_cautions, doc.ask_doctor]) {
    const txt = cleanFdaText(field, 520);
    if (!txt) continue;
    for (const sent of txt.split(/(?<=[.!?])\s+/)) {
      const clean = sent.trim();
      if (clean.length > 18 && !parts.some(p => p === clean)) parts.push(clean.length > 190 ? clean.slice(0, 187) + "..." : clean);
      if (parts.length >= 4) break;
    }
    if (parts.length >= 4) break;
  }
  return parts.length ? parts : ["Read the full printed pack leaflet and consult a doctor or pharmacist before use."];
}
function toTitleCase(s) {
  return String(s || "").toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
}
function parseOpenFdaResults(results, rawQuery, brandHit) {
  const seen = new Set();
  const out = [];
  for (const doc of results || []) {
    const genericRaw = doc.openfda?.generic_name?.[0] || doc.openfda?.substance_name?.[0] || doc.openfda?.brand_name?.[0] || rawQuery;
    const generic = toTitleCase(genericRaw).slice(0, 72);
    const slug = generic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const uses = summarizeMedicineUses(cleanFdaText(doc.indications_and_usage || doc.purpose, 420), 210) || "General medicine summary on DailyMed. Ask a doctor or pharmacist before use.";
    const storageNote = cleanFdaText(doc.storage_and_handling || doc.how_supplied, 260) || "Store in a cool, dry place away from heat and moisture unless stated otherwise on the label.";
    const storageRule = /refrigerat|2°?\s*c\s*(to|-|–)\s*8°?\s*c|36°?\s*f/i.test(storageNote) ? "fridge" : "dry";
    const rev = doc.effective_time && /^\d{8}$/.test(doc.effective_time) ? `${doc.effective_time.slice(0, 4)}-${doc.effective_time.slice(4, 6)}` : "FDA Label";
    const labelTitle = brandHit && brandHit.brand.toLowerCase() !== generic.toLowerCase() ? `${generic} (${brandHit.brand})` : generic;
    out.push([`live:${slug}`, {
      key: `live:${slug}`,
      isLive: true,
      liveTag: "OpenFDA",
      name: labelTitle,
      generic,
      brandHint: brandHit ? brandHit.brand : "",
      uses,
      warnings: extractFdaWarnings(doc),
      storageNote,
      storageRule,
      source: "OpenFDA Drug Label",
      url: `https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(generic)}`,
      revised: rev
    }]);
  }
  return out;
}
function parseRxTermsFallback(data, rawQuery, brandHit) {
  const names = Array.isArray(data?.[3]) ? data[3] : [];
  const extra = data?.[2] || {};
  const forms = Array.isArray(extra.STRENGTHS_AND_FORMS) ? extra.STRENGTHS_AND_FORMS : [];
  const out = [];
  const seen = new Set();
  names.forEach((row, i) => {
    const rawName = Array.isArray(row) ? row[0] : String(row || "");
    const cleanName = rawName.replace(/\s*\([^)]*\)\s*/g, "").trim();
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!cleanName || !slug || seen.has(slug)) return;
    seen.add(slug);
    const strengthList = Array.isArray(forms[i]) ? forms[i].slice(0, 4).join(", ") : "";
    out.push([`live:nlm-${slug}`, {
      key: `live:nlm-${slug}`,
      isLive: true,
      liveTag: "NLM RxTerms",
      name: brandHit ? `${cleanName} (${brandHit.brand})` : cleanName,
      generic: cleanName,
      brandHint: brandHit ? brandHit.brand : "",
      uses: "",
      strengthList,
      warnings: ["Ask a doctor or pharmacist before starting or combining medicines.", "Check full precautions and drug interactions on DailyMed or MedlinePlus."],
      storageNote: "Follow the temperature and moisture instructions printed on the pack.",
      storageRule: "dry",
      source: "NLM RxTerms / DailyMed",
      url: `https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=${encodeURIComponent(cleanName)}`,
      revised: "NLM"
    }]);
  });
  return out;
}
function summarizeMedicineUses(rawText, maxLen = 210) {
  const clean = String(rawText || "").replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const isJargon = s => /\b(monocarboxylic|carboxylic|ester of|enantiomer|conjugate (acid|base)|it has a role as|ec \d+\.\d+|molecular (weight|formula)|iupac|derivative of|member of the class)\b/i.test(s);
  const isUse = s => /\b(used (to|for|in)|indicated for|treats?|treating|reliev(e|es|ing)|reduces?|manag(e|es|ing|ement)|pain|fever|allergy|inflammation|swelling|infection|acidity|ulcer|nausea|vomiting|cough|blood pressure|sugar|diabetes|diarrhea|constipation|disorder|atrophy|disease|symptom)\b/i.test(s);
  const sents = clean.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
  const useful = sents.filter(s => !isJargon(s) && isUse(s));
  const picked = useful.length ? useful : sents.filter(s => !isJargon(s));
  let out = (picked.slice(0, 2).join(" ") || sents[0] || clean).trim();
  if (out.length > maxLen) {
    const cut = out.slice(0, maxLen);
    const dot = cut.lastIndexOf(". ");
    out = (dot > maxLen * 0.45 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, "") + "...").trim();
  }
  return out;
}
function findExactLocalRefKey(rawQuery, brandHit) {
  const qLower = String(rawQuery || "").trim().toLowerCase();
  if (brandHit?.ref && Object.hasOwn(REFERENCES, brandHit.ref)) return brandHit.ref;
  if (Object.hasOwn(REFERENCES, qLower)) return qLower;
  const hit = Object.entries(REFERENCES).find(([, r]) => r.name.toLowerCase() === qLower);
  return hit ? hit[0] : "";
}
function parseGlobalDrugFallback(pubDesc, wikiSummary, searchTerm, rawQuery, brandHit) {
  const infos = Array.isArray(pubDesc?.InformationList?.Information) ? pubDesc.InformationList.Information : [];
  const pubCid = infos.find(x => x?.CID)?.CID || "";
  const pubTexts = infos
    .map(x => String(x?.Description || "").trim())
    .filter(s => s.length > 32);
  const pubUseText = pubTexts.map(s => summarizeMedicineUses(s, 220)).find(Boolean) || pubTexts.sort((a, b) => b.length - a.length)[0] || "";
  const wikiOk = wikiSummary && wikiSummary.type === "standard" && typeof wikiSummary.extract === "string" &&
    /\b(medication|medicine|drug|nsaid|anti-inflammatory|analgesic|antibiotic|antihistamine|proton[- ]pump|antidiabetic|antihypertensive|pain|fever|acid|treat|pharmacology|pharmaceutical|tablet|capsule|injection|therapy|disorder|disease|atrophy)\b/i.test(`${wikiSummary.description || ""} ${wikiSummary.extract}`);
  const wikiUseText = wikiOk ? summarizeMedicineUses(wikiSummary.extract, 220) : "";
  const uses = wikiUseText || pubUseText;
  if (!uses) return [];
  const titleBase = toTitleCase((wikiOk && wikiSummary.title) || searchTerm || rawQuery);
  const labelTitle = brandHit && brandHit.brand.toLowerCase() !== titleBase.toLowerCase() ? `${titleBase} (${brandHit.brand})` : titleBase;
  const slug = titleBase.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "global";
  const hasPub = !!pubTexts.length;
  const liveTag = wikiUseText ? (hasPub ? "PubChem + Wiki" : "Wikipedia INN") : "NIH PubChem";
  const source = wikiUseText && hasPub ? "NIH PubChem + Wikipedia" : wikiUseText ? "Wikipedia Pharmacology" : "NIH PubChem";
  const url = pubCid
    ? `https://pubchem.ncbi.nlm.nih.gov/compound/${pubCid}`
    : (wikiSummary?.content_urls?.desktop?.page || `https://pubchem.ncbi.nlm.nih.gov/#query=${encodeURIComponent(titleBase)}`);
  return [[`live:global-${slug}`, {
    key: `live:global-${slug}`,
    isLive: true,
    liveTag,
    name: labelTitle,
    generic: titleBase,
    brandHint: brandHit ? brandHit.brand : "",
    uses,
    warnings: [
      "Read the printed pack leaflet for exact local instructions.",
      "Ask a doctor or pharmacist before starting, combining medicines, or taking during pregnancy."
    ],
    storageNote: "Follow the temperature and moisture instructions printed on the pack.",
    storageRule: "dry",
    source,
    url,
    revised: "Global"
  }]];
}
async function fetchGlobalDrugUses(termName, rawQuery, brandHit) {
  const safe = String(termName || "").replace(/"/g, "").trim();
  if (!safe) return [];
  const termCap = encodeURIComponent(toTitleCase(safe));
  const termRaw = encodeURIComponent(safe);
  const [rPub, rWiki] = await Promise.allSettled([
    fetch(`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${termRaw}/description/JSON`),
    fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${termCap}`)
  ]);
  const pubDesc = rPub.status === "fulfilled" && rPub.value.ok ? await rPub.value.json().catch(() => null) : null;
  const wikiSummary = rWiki.status === "fulfilled" && rWiki.value.ok ? await rWiki.value.json().catch(() => null) : null;
  return parseGlobalDrugFallback(pubDesc, wikiSummary, safe, rawQuery, brandHit);
}
async function searchLiveInfo(force = false) {
  const raw = infoQuery.trim();
  if (raw.length < 2) {
    liveInfoResults = []; liveInfoLoading = false; liveInfoErr = ""; liveInfoQueryDone = "";
    refreshInfoGrid(false);
    return;
  }
  if (looksLikeSymptom(raw)) {
    liveInfoResults = []; liveInfoLoading = false; liveInfoErr = "symptom"; liveInfoQueryDone = raw;
    refreshInfoGrid(false);
    return;
  }
  const brandHit = resolveBrandEntry(raw);
  const localRefKey = findExactLocalRefKey(raw, brandHit);
  if (localRefKey) {
    infoSel = localRefKey;
    liveInfoResults = []; liveInfoLoading = false; liveInfoErr = ""; liveInfoQueryDone = raw;
    refreshInfoGrid(true);
    return;
  }
  const searchTerm = (brandHit ? brandHit.salt : raw).trim();
  const cacheKey = searchTerm.toLowerCase();
  if (!force && liveInfoCache.has(cacheKey)) {
    liveInfoResults = liveInfoCache.get(cacheKey);
    liveInfoLoading = false; liveInfoErr = ""; liveInfoQueryDone = raw;
    if (liveInfoResults.length && !infoSel.startsWith("live:")) infoSel = liveInfoResults[0][0];
    refreshInfoGrid(true);
    return;
  }
  if (typeof globalThis.fetch !== "function") return;
  liveInfoLoading = true; liveInfoErr = ""; liveInfoQueryDone = raw;
  refreshInfoGrid(false);
  try {
    const safeTerm = searchTerm.replace(/"/g, "");
    const fdaUrl = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(`(openfda.generic_name:"${safeTerm}"+openfda.brand_name:"${safeTerm}"+openfda.substance_name:"${safeTerm}")`)}&limit=6`;
    let items = [];
    const r1 = await fetch(fdaUrl);
    if (r1.ok) {
      const d1 = await r1.json();
      items = parseOpenFdaResults(d1.results, raw, brandHit);
    }
    if (!items.length) {
      const rxUrl = `https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?terms=${encodeURIComponent(searchTerm)}&ef=DISPLAY_NAME,STRENGTHS_AND_FORMS&maxList=6`;
      const r2 = await fetch(rxUrl);
      let rxItems = [];
      if (r2.ok) {
        const d2 = await r2.json();
        rxItems = parseRxTermsFallback(d2, raw, brandHit);
      }
      const resolvedName = rxItems[0]?.[1]?.generic || safeTerm;
      if (rxItems.length && resolvedName.toLowerCase() !== safeTerm.toLowerCase()) {
        const r1b = await fetch(`https://api.fda.gov/drug/label.json?search=${encodeURIComponent(`(openfda.generic_name:"${resolvedName}"+openfda.substance_name:"${resolvedName}")`)}&limit=4`);
        if (r1b.ok) {
          const d1b = await r1b.json();
          items = parseOpenFdaResults(d1b.results, raw, brandHit);
        }
      }
      if (!items.length) {
        const globalItems = await fetchGlobalDrugUses(resolvedName, raw, brandHit);
        if (globalItems.length) {
          const gRef = globalItems[0][1];
          if (rxItems.length) {
            items = rxItems.map(([k, rx], idx) => [k, {
              ...rx,
              uses: idx === 0
                ? `${gRef.uses}${rx.strengthList ? ` Available packs: ${rx.strengthList}.` : ""}`
                : `${gRef.uses}`,
              source: `${gRef.source} + NLM`,
              url: gRef.url || rx.url
            }]);
          } else {
            items = globalItems;
          }
        } else if (rxItems.length) {
          items = rxItems.map(([k, rx]) => [k, {
            ...rx,
            uses: `Ask a doctor or pharmacist what this medicine is used for${rx.strengthList ? ` (common packs: ${rx.strengthList})` : ""}.`
          }]);
        }
      }
    }
    if (infoQuery.trim() !== raw) return;
    liveInfoCache.set(cacheKey, items);
    liveInfoResults = items;
    liveInfoLoading = false;
    liveInfoErr = "";
    if (items.length) infoSel = items[0][0];
  } catch (err) {
    if (infoQuery.trim() !== raw) return;
    liveInfoLoading = false;
    liveInfoErr = "offline";
    liveInfoResults = [];
  }
  if (current() === "info") refreshInfoGrid(true);
}
function getInfoEntry(key) {
  if (Object.hasOwn(REFERENCES, key)) return { ref: REFERENCES[key], isLive: false };
  const live = liveInfoResults.find(([k]) => k === key);
  return live ? { ref: live[1], isLive: true } : null;
}

function timeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return t("Good morning!");
  if (h < 17) return t("Good afternoon!");
  return t("Good evening!");
}
function homeFilteredMeds() {
  const hq = homeQuery.trim().toLowerCase();
  const score = x => (isExpired(x) ? 4 : isLow(x) ? 3 : isSoon(x) ? 2 : 0) + (1 - Math.min(1, x.qty / capOf(x)));
  return state.meds.filter(m => {
    const okF = homeFilter === "all"
      || (homeFilter === "low" && (isLow(m) || m.qty <= 0))
      || (homeFilter === "soon" && (isSoon(m) || isExpired(m)));
    if (!okF) return false;
    if (!hq) return true;
    const r = ref(m), rt = refText(r);
    return [m.name, m.location, m.forWhom, r?.name, rt?.name, m.notes].join(" ").toLowerCase().includes(hq);
  }).sort((a, b) => score(b) - score(a));
}
function renderHomeFilteredSection() {
  const list = homeFilteredMeds();
  const shown = list.slice(0, 4);
  const label = homeFilter === "low" ? t("Low stock")
    : homeFilter === "soon" ? t("Expiring soon")
      : t("Matching packs");
  if (!state.meds.length && canEdit()) {
    return `<div class="empty-start">
      <div><strong>${t("Start your household cabinet in 30 seconds")}</strong><p class="muted" style="margin:.2rem 0 0">${t("Add a common pack in one tap, or use + on the jar card.")}</p></div>
      <div class="row">
        <button class="btn quiet sm" data-quick-add="Dolo 650">+ Dolo 650</button>
        <button class="btn quiet sm" data-quick-add="ORS sachets">+ ORS sachets</button>
        <button class="btn quiet sm" data-quick-add="Cetzine">+ Cetzine</button>
      </div>
    </div>`;
  }
  const countMeta = list.length > shown.length
    ? (lang === "hi" ? `(${shown.length} / ${list.length})` : `(${shown.length} of ${list.length})`)
    : `(${list.length})`;
  return `<div class="ph-packs-head">
      <h2>${label} <small class="muted">${countMeta}</small></h2>
      <a href="#cabinet" class="btn quiet sm">${t("Open cabinet")} &rarr;</a>
    </div>
    ${shown.length
      ? `<div class="ph-pack-grid">${shown.map(homePackItem).join("")}</div>`
      : `<div class="panel"><p class="muted" style="margin:0">${t("No packs match this filter")}</p></div>`}`;
}
function refreshHomeFiltered() {
  $$("[data-ph-filter]").forEach(btn => {
    const active = btn.dataset.phFilter === homeFilter;
    btn.className = active ? "btn sm" : "btn quiet sm";
    btn.setAttribute("aria-pressed", String(active));
  });
  const box = $("#phHomePacksWrap");
  if (!box) return;
  box.innerHTML = renderHomeFilteredSection();
  initTiltedCards(box);
}

/* ---------- views ---------- */
const views = {
  home() {
    const hh = currentHousehold();
    const openedPacks = state.meds
      .map(m => ({ m, op: openStatus(m) }))
      .filter(x => !!x.op)
      .sort((a, b) => a.op.left - b.op.left);

    const clocksHtml = openedPacks.length
      ? `<div class="open-clock-list rb-anim-list">${openedPacks.map(({ m, op }) => {
        const pct = Math.min(100, Math.round((op.daysAgo / op.limit) * 100));
        const tone = op.expiredByOpen ? "bad" : op.soonByOpen ? "warn" : "";
        const badge = op.expiredByOpen ? `<span class="tag bad">${t("Opened expired")}</span>` : `<span class="tag ${op.soonByOpen ? "warn" : "ok"}">${lang === "hi" ? `${op.left} दिन बाकी` : `${op.left}d left`}</span>`;
        return `<a href="#home" class="open-clock-row rb-anim-item" data-rb="tilt-card" data-tilt-max="4" data-open="${m.id}">
            <div class="row between"><span><strong>${esc(m.name)}</strong> <small class="muted">&bull; ${esc(placeLabel(m.location))}</small></span>${badge}</div>
            <div class="open-clock-track"><i class="${tone}" style="width:${pct}%"></i></div>
            <small class="muted">${lang === "hi" ? `खुलने के ${op.daysAgo} / ${op.limit} दिन` : `${op.daysAgo} of ${op.limit} days since opened`}</small>
          </a>`;
      }).join("")}</div>`
      : `<div class="empty-note"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>${t("No drops or syrups marked opened yet.")}</span></div>`;

    const placesHtml = `<div class="open-clock-list rb-anim-list">${places().map((loc, i) => {
      const cnt = state.meds.filter(m => m.location === loc).length;
      const c = state.checks?.[loc];
      return `<a href="#home" class="open-clock-row rb-anim-item" data-rb="tilt-card" data-tilt-max="4" data-open-check="${i}">
          <div class="row between"><span><strong>${esc(placeLabel(loc))}</strong></span><span class="tag info">${cnt} ${t(cnt === 1 ? "item" : "items")}</span></div>
          <small class="muted">${t(kindLabels[placeKind(loc)])} &bull; ${c ? `${t("Checked")} ${fmtDay(c.at)}` : t("Not checked yet")}</small>
        </a>`;
    }).join("")}</div>`;

    const dupList = duplicates();
    const dupWarn = dupList.length
      ? `<div class="banner warn" style="margin:0"><strong>${t("Same salt in more than one pack")}:</strong> ${dupList.map(([r, a]) => `${esc(refText(r).name)} (${a.map(m => esc(m.name)).join(" + ")})`).join("; ")}. ${t("Taking both together can mean a double dose.")}</div>`
      : "";

    const logHtml = state.log.length
      ? `<ul class="lines compact-log rb-anim-list">${state.log.slice(0, 4).map(e => `<li class="rb-anim-item"><span>${formatLogEntry(e, true)}</span><span class="log-date">${fmtDay(e.at)}</span></li>`).join("")}</ul>`
      : `<p class="muted" style="margin-top:.5rem">${t("Changes made by anyone in the household appear here.")}</p>`;

    return `<div class="home-dna-stage">
      <canvas class="home-dna-canvas" id="homeDnaCanvas" aria-hidden="true"></canvas>
      <div class="home-dna-foreground">
        <section class="ph-hero" ${ac({ trigger: "mount", distance: 20, duration: 0.5, blur: 3 })}>
        <p class="ph-hello">${t("Hello,")} ${esc(me().name)}</p>
        <h1 class="ph-greet">${timeGreeting()}</h1>
        <div class="ph-filter-row">
          <div class="ph-search-box ${homeSearchOpen || homeQuery ? "is-open" : ""}" id="phSearchBox">
            <button type="button" class="btn sm btn-ico ph-search-circle" id="phSearchToggle" data-ph-search="1" aria-label="${t("Search")}" aria-expanded="${homeSearchOpen || !!homeQuery}">
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            </button>
            <input type="search" id="phHomeSearch" class="ph-search-input" placeholder="${t("Search medicines or salts...")}" aria-label="${t("Search medicines or salts...")}" value="${esc(homeQuery)}" tabindex="${homeSearchOpen || homeQuery ? "0" : "-1"}">
          </div>
          <div class="ph-chip-strip" role="group" aria-label="${t("Quick status filters")}">
            <button type="button" class="${homeFilter === "all" ? "btn sm" : "btn quiet sm"}" data-ph-filter="all" aria-pressed="${homeFilter === "all"}">${t("All packs")}</button>
            <button type="button" class="${homeFilter === "low" ? "btn sm" : "btn quiet sm"}" data-ph-filter="low" aria-pressed="${homeFilter === "low"}">${t("Low stock")}</button>
            <button type="button" class="${homeFilter === "soon" ? "btn sm" : "btn quiet sm"}" data-ph-filter="soon" aria-pressed="${homeFilter === "soon"}">${t("Expiring soon")}</button>
          </div>
        </div>
      </section>
      <div class="ph-home-grid">
        <div class="ph-spot-col">
          ${featuredStockCard(false)}
          ${dupWarn}
          <section class="ph-packs-sec" id="phHomePacksWrap" ${ac({ trigger: "mount", distance: 26, duration: 0.55, delay: 0.06 })}>
            ${renderHomeFilteredSection()}
          </section>
        </div>
        <div class="ph-right-col">
          <section class="panel rb-spotlight" style="margin-top:0" ${ac({ trigger: "mount", distance: 28, duration: 0.58, delay: 0.1 })}>
            <h2>${t("Recent changes")}</h2>
            ${hh?.code ? `<div class="code-line"><span>${t("Family code")}: <strong>${esc(hh.code)}</strong></span><button type="button" class="btn quiet sm" data-act="copyCode" data-code="${esc(hh.code)}">${t("Copy code")}</button></div>` : ""}
            ${logHtml}
          </section>
          ${state.meds.length ? `<section class="panel rb-spotlight" style="margin-top:0" ${ac({ trigger: "mount", distance: 28, duration: 0.58, delay: 0.14 })}>
            <h2>${t("Opened bottle clocks")}</h2>
            ${clocksHtml}
          </section>` : ""}
          <section class="panel rb-spotlight" style="margin-top:0" ${ac({ trigger: "mount", distance: 28, duration: 0.58, delay: 0.18 })}>
            <div class="home-panel-head">
              <h2>${t("Storage places & shelf check")}</h2>
              <button type="button" class="btn quiet sm" data-act="openCheckDlg" ${state.meds.length && canEdit() ? "" : "disabled"}>${t("Check shelves")}</button>
            </div>
            ${placesHtml}
          </section>
        </div>
      </div>
      </div>
    </div>`;
  },

  cabinet() {
    statusFilter = "all";
    const total = state.meds.length, ppl = peopleList();
    const placesHtml = `<div class="open-clock-list rb-anim-list">${places().map((loc, i) => {
      const cnt = state.meds.filter(m => m.location === loc).length;
      const c = state.checks?.[loc];
      return `<a href="#home" class="open-clock-row rb-anim-item" data-rb="tilt-card" data-tilt-max="4" data-open-check="${i}">
          <div class="row between"><span><strong>${esc(placeLabel(loc))}</strong></span><span class="tag info">${cnt} ${t(cnt === 1 ? "item" : "items")}</span></div>
          <small class="muted">${t(kindLabels[placeKind(loc)])} &bull; ${c ? `${t("Checked")} ${fmtDay(c.at)}` : t("Not checked yet")}</small>
        </a>`;
    }).join("")}</div>`;

    const dupList = duplicates();
    const dupHtml = dupList.length
      ? `<div class="banner warn" style="margin:0"><strong>${t("Same salt in more than one pack")}:</strong> ${dupList.map(([r, a]) => `${esc(refText(r).name)} (${a.map(m => esc(m.name)).join(" + ")})`).join("; ")}. ${t("Taking both together can mean a double dose.")}</div>`
      : "";
    const disposalHtml = state.disposal.length
      ? `<div class="panel rb-spotlight"><h2>${t("Disposal bag")} (${state.disposal.length})</h2><p class="muted">${t("Keep separated from usable medicines and hand over to a pharmacy take-back or safe municipal disposal.")}</p><ul class="lines">${state.disposal.map(d => `<li><span><strong>${esc(d.name)}</strong> (${esc(d.strength)}) — ${fmtDay(d.at)}</span><button type="button" class="btn quiet sm" data-act="confirmDispose" data-id="${d.id}" ${lock()}>${t("Confirm disposed")}</button></li>`).join("")}</ul></div>`
      : "";
    const emptyStarter = !total && canEdit() ? `<div class="empty-start">
      <div><strong>${t("Start your household cabinet in 30 seconds")}</strong><p class="muted" style="margin:.2rem 0 0">${t("Add a common pack in one tap, or use + Add medicine above.")}</p></div>
      <div class="row">
        <button class="btn quiet sm" data-quick-add="Dolo 650">+ Dolo 650</button>
        <button class="btn quiet sm" data-quick-add="ORS sachets">+ ORS sachets</button>
        <button class="btn quiet sm" data-quick-add="Cetzine">+ Cetzine</button>
      </div>
    </div>` : "";
    return `<div class="home-head" style="margin-bottom:.9rem" ${ac({ trigger: "mount", distance: 22, duration: 0.48, blur: 3 })}>
        <div>
          <h1 data-rb="blur-text">${t("Cabinet")}</h1>
          <p class="subhead" style="margin:0">${lang === "hi" ? `${places().length} ${t("places")} &bull; ${total} ${t(total === 1 ? "item" : "items")}` : `${places().length} places &bull; ${total} ${total === 1 ? "item" : "items"}`}</p>
        </div>
      </div>
      <div class="cab-bar" ${ac({ trigger: "mount", distance: 22, duration: 0.48 })}>
        <input class="cab-search" id="q" type="search" placeholder="${t("Search by medicine name or salt")}" aria-label="${t("Search by medicine name or salt")}" value="${esc(query)}">
        <div class="row">
          ${customSelect({ value: personFilter, options: [["all", t("All family")], ...ppl.map(p => [p, personLabel(p)])], extra: 'data-person-select="1"' })}
          <div class="seg seg-sm cab-view-seg" role="group" aria-label="View mode">
            <button type="button" data-cab-view="cards" aria-pressed="${cabView === "cards"}">${t("Cards")}</button><button type="button" data-cab-view="list" aria-pressed="${cabView === "list"}">${t("List")}</button>
          </div>
        <button type="button" class="btn sm rb-magnet" data-act="add" ${lock()}>+ ${t("Add medicine")}</button>
        </div>
      </div>
      <p class="answer" id="answer" role="status">${answer()}</p>
      <div class="room-tabs" id="places">${placeRow()}</div>
      <div class="cab-layout">
        <div class="cab-main">${emptyStarter}${dupHtml}<div id="stage">${stage()}</div></div>
        <div class="cab-shop-col" ${ac({ trigger: "mount", distance: 30, duration: 0.58, delay: 0.08 })}><div id="cabShop">${renderShoppingPanel(true)}</div>${disposalHtml}</div>
      </div>`;
  },

  infoCards() {
    const iq = infoQuery.trim().toLowerCase();
    if (looksLikeSymptom(infoQuery)) {
      return `<div class="panel"><p><strong>${t("Safety boundary:")}</strong> ${lang === "hi"
        ? `"${esc(infoQuery.trim())}" एक लक्षण लगता है। MediShelf लक्षण देखकर कोई दवा नहीं बताता — कृपया डॉक्टर या केमिस्ट से सलाह लें, या पैक पर लिखा दवा का नाम/साल्ट लिखकर खोजें।`
        : `"${esc(infoQuery.trim())}" looks like a symptom. MediShelf does not recommend medicines from symptoms — ask a doctor or pharmacist, or search the exact medicine name or salt printed on your pack.`}</p></div>`;
    }
    const matchingPresetRefs = new Set(
      PRESETS.filter(p => p.name.toLowerCase().includes(iq)).map(p => p.ref)
    );
    const brandMatch = resolveBrandEntry(infoQuery);
    const localEntries = Object.entries(REFERENCES).filter(([k, r]) => {
      if (infoInHomeOnly && !state.meds.some(m => m.ref === k)) return false;
      if (!iq) return true;
      const rt = refText(r);
      return matchingPresetRefs.has(k) || (brandMatch?.ref === k) ||
        [k, r.name, rt.name, r.uses, rt.uses, rt.storageNote].join(" ").toLowerCase().includes(iq);
    });
    const entries = [...localEntries, ...(iq.length >= 2 && !infoInHomeOnly ? liveInfoResults : [])];
    const skeletonHtml = `<div class="sk-grid" aria-hidden="true">${Array.from({ length: 3 }, () => `<div class="sk-card"><span class="sk-line w-65"></span><span class="sk-line w-90"></span><span class="sk-line w-40"></span></div>`).join("")}</div>`;
    const statusBanner = liveInfoLoading
      ? `<div class="banner info" style="margin:0 0 .85rem;display:flex;align-items:center;gap:.55rem"><span class="btn-spin" aria-hidden="true"></span><span>${lang === "hi" ? `OpenFDA और NLM पर "${esc(infoQuery.trim())}" खोजा जा रहा है...` : `Searching OpenFDA &amp; NLM for "${esc(infoQuery.trim())}"...`}</span></div>${skeletonHtml}`
      : liveInfoErr === "offline"
        ? `<div class="banner warn" style="margin:0 0 .85rem">${lang === "hi" ? "ऑनलाइन मेडिकल डेटाबेस अभी उपलब्ध नहीं है। नीचे ऑफलाइन जानकारी देखें या इंटरनेट जाँचें।" : `Could not reach OpenFDA/NLM right now. Check your connection or browse the ${Object.keys(REFERENCES).length} offline guides below.`}</div>`
        : "";
    if (!entries.length) {
      if (liveInfoLoading) return statusBanner;
      return `${statusBanner}<div class="panel"><p>${lang === "hi"
        ? `"${esc(infoQuery || t("In home"))}" से मिलती कोई जानकारी नहीं मिली। 'ऑनलाइन खोजें' दबाएँ, या पैक पर लिखा पर्चा पढ़ें / केमिस्ट से पूछें।`
        : `No guide entry matched "${esc(infoQuery || "In home")}". Try clicking <strong>Search online</strong>, check the spelling of the salt, or ask a pharmacist.`}</p></div>`;
    }
    const selEntry = entries.find(([k]) => k === infoSel) || entries[0];
    infoSel = selEntry[0];
    const [selKey, selRef] = selEntry;
    const isLive = !!selRef.isLive;
    const rt = isLive ? selRef : refText(selRef);
    const inHome = isLive ? [] : state.meds.filter(m => m.ref === selKey);

    const detailHtml = `<article class="info-spotlight-hero rb-spotlight" id="infoReader" ${ac({ trigger: "mount", distance: 32, duration: 0.6, blur: 4 })}>
      <div class="info-hero-head">
        <div style="min-width:0;flex:1 1 18rem">
          <h2 data-rb="blur-text">${esc(cleanSlash(rt.name))}</h2>
          <div class="row" style="margin-top:.4rem">
            ${isLive ? `<span class="tag ok">${esc(selRef.liveTag || "OpenFDA")}</span>` : ""}
            <span class="tag info">${t(kindLabels[rt.storageRule] || "Cool & dry")}</span>
            ${rt.openDays ? `<span class="tag warn">${lang === "hi" ? `खोलने के ${rt.openDays} दिन के अंदर इस्तेमाल करें` : `Use within ${rt.openDays}d once opened`}</span>` : ""}
          </div>
        </div>
        <div class="row" style="flex:none">
          <button type="button" class="btn quiet sm" data-act="readRef" data-ref="${esc(selKey)}">${t("Read aloud")}</button>
          <button type="button" class="btn sm" data-act="addRef" data-ref="${esc(selKey)}" ${lock()}>+ ${t("Add to cabinet")}</button>
        </div>
      </div>
      ${isLive && lang === "hi" ? `<p class="muted" style="font-size:.86rem;margin:.55rem 0 0">ऑनलाइन सरकारी मेडिकल डेटाबेस (OpenFDA / NLM) से मिली यह जानकारी मूल अंग्रेज़ी में है।</p>` : ""}
      ${inHome.length ? `<div class="row" style="margin-top:.75rem">${inHome.map(m => `<button type="button" class="btn quiet sm" data-open="${m.id}">${t("In home")}: ${esc(m.name)} (${esc(placeLabel(m.location))})</button>`).join("")}</div>` : ""}
      <div class="info-bento">
        <div class="info-bento-card" data-rb="tilt-card" data-tilt-max="4">
          <h3>${t("Uses")}</h3>
          <p>${esc(rt.uses)}</p>
          <div class="banner info" style="margin:.4rem 0 0"><strong>${t("Storage guide")}:</strong> ${esc(rt.storageNote)}</div>
        </div>
        <div class="info-bento-card" data-rb="tilt-card" data-tilt-max="4">
          <h3>${t("Warnings")}</h3>
          <ul class="warn-anim-list rb-anim-list">${rt.warnings.map(w => `<li class="rb-anim-item">${esc(w)}</li>`).join("")}</ul>
        </div>
      </div>
      <div class="info-source-bar muted">
        <span>${t("Source")}: <a href="${esc(rt.url)}" target="_blank" rel="noopener">${esc(rt.source)}</a> (${esc(rt.revised)})</span>
        <span>${t("Not reviewed by a pharmacist.")}</span>
      </div>
    </article>`;

    const cardsHtml = `<p class="info-section-label">${lang === "hi" ? `उपलब्ध दवा जानकारी (${entries.length})` : `Browse medicines &amp; salts (${entries.length})`}</p>
      <div class="info-cards-grid" ${ac({ trigger: "mount", distance: 36, duration: 0.6, stagger: 0.045, delay: 0.06 })} role="listbox" aria-label="Verified medicines">
        ${entries.map(([k, r]) => {
      const live = !!r.isLive;
      const itemT = live ? r : refText(r);
      const homeCnt = live ? 0 : state.meds.filter(m => m.ref === k).length;
      return `<button type="button" class="info-choice-card rb-spotlight rb-anim-item" data-rb="tilt-card" data-tilt-max="7" data-info-ref="${esc(k)}" aria-current="${k === selKey}">
            <div class="info-card-top">
              <strong>${esc(cleanSlash(itemT.name))}</strong>
              ${live ? `<span class="tag info">${esc(r.liveTag || "Live")}</span>` : homeCnt ? `<span class="tag ok">${t("In home")} (${homeCnt})</span>` : ""}
            </div>
            <p class="info-card-snippet">${esc(itemT.uses)}</p>
            <div class="info-card-foot">
              <small class="muted">${t(kindLabels[itemT.storageRule] || "Cool & dry")}${itemT.openDays ? ` &bull; ${lang === "hi" ? `खोलने के ${itemT.openDays} दिन` : `${itemT.openDays}d open`}` : ""}</small>
            </div>
          </button>`;
    }).join("")}
      </div>`;

    return `${statusBanner}${detailHtml}${cardsHtml}`;
  },

  info() {
    const quickChips = [["", lang === "hi" ? "सभी" : "All"], ["paracetamol", "Paracetamol"], ["cetirizine", "Cetirizine"], ["pantoprazole", "Pantoprazole"], ["metformin", "Metformin"], ["ors", "ORS"]];
    return `<div class="page-top" ${ac({ trigger: "mount", distance: 26, duration: 0.55, blur: 3 })}>
      <h1 data-rb="blur-text">${t("Medicine info")}</h1>
      <p class="subhead" style="margin:0">${t("Search verified general uses, warnings, and storage rules across common household salts.")}</p>
      <div class="inner-search-box" style="margin-top:.85rem">
        <input class="search" id="iq" type="search" placeholder="${t("Search verified medicines or salts")}" aria-label="${t("Search verified medicines or salts")}" value="${esc(infoQuery)}">
        <button type="button" class="btn sm" id="iqSearchBtn" ${liveInfoLoading ? "disabled" : ""}>${liveInfoLoading ? `<span class="btn-spin" aria-hidden="true"></span> ` : ""}${t("Search online")}</button>
      </div>
      <div class="info-chips">
        <button type="button" class="btn quiet sm" data-info-inhome="1" aria-pressed="${infoInHomeOnly}">${t("In home")}</button>
        ${quickChips.map(([val, lbl]) => `<button type="button" class="btn quiet sm" data-info-quick="${esc(val)}" aria-pressed="${!infoInHomeOnly && infoQuery.trim().toLowerCase() === val}">${esc(lbl)}</button>`).join("")}
      </div>
      <div class="banner warn" style="margin-top:.85rem;margin-bottom:0"><strong>${t("Safety boundary:")}</strong> ${t("MediShelf provides general, sourced information only. It never recommends a medicine based on symptoms or suggests doses. Ask a doctor or pharmacist.")}</div>
    </div>
    <div id="infoGrid">${views.infoCards()}</div>`;
  },

  settings() {
    const colour = i => ["#0b6b4f", "#8b522c", "#2f5d9e", "#6a4c93", "#a5333b"][i % 5];
    const hh = currentHousehold();
    const curMe = me();
    const editCount = state.members.filter(m => m.role === "edit").length;
    const canToggleCurRole = canEdit() && (curMe.role === "view" || editCount > 1);
    const placeList = places();
    const countLabel = (n, sg, pl) => `${n} ${t(n === 1 ? sg : pl)}`;
    const hhMeta = `${countLabel(state.members.length, "member", "members")} &bull; ${countLabel(placeList.length, "place", "places")} &bull; ${countLabel(state.meds.length, "item", "items")}`;
    const bannerHtml = session?.type === "demo"
      ? `<div class="settings-banner" ${ac({ trigger: "mount", distance: 26, duration: 0.55 })}>
          <div class="settings-banner-info">
            <div class="row" style="gap:.5rem">
              <strong>${t("Local Demo User")}</strong>
              <span class="pill ok">${t("Try demo")}</span>
            </div>
            <small class="muted">${hhMeta}</small>
          </div>
          <div class="settings-banner-actions">
            <button type="button" class="btn quiet sm settings-code-pill" data-act="copyCode" data-code="${DEMO_CODE}" title="${t("Copy code")}">
              <span class="muted">${t("Family code")}:</span> <strong>${DEMO_CODE}</strong>
            </button>
            <button type="button" class="btn quiet sm" data-act="resetDemo">${t("Reset demo data")}</button>
          </div>
        </div>`
      : hh?.code
        ? `<div class="settings-banner" ${ac({ trigger: "mount", distance: 26, duration: 0.55 })}>
            <div class="settings-banner-info">
              <div class="row" style="gap:.5rem">
                <strong>${esc(hh.name)}</strong>
                ${hh.cloud ? `<span class="cloud-pill" style="${cloudStatus === "error" ? "background:var(--red-soft);color:var(--red)" : ""}"><i class="cloud-dot" style="${cloudStatus === "error" ? "background:var(--red)" : ""}"></i>${cloudStatus === "syncing" ? "Syncing..." : cloudStatus === "error" ? "Sync issue" : t("Cloud sync")}</span>` : ""}
              </div>
              <small class="muted">${hhMeta}</small>
              ${hh.cloud && cloudErrMsg ? `<p class="auth-err" style="margin:.3rem 0 0;font-size:.82rem">${esc(cloudErrMsg)}</p>` : ""}
            </div>
            <div class="settings-banner-actions">
              <button type="button" class="btn quiet sm settings-code-pill" data-act="copyCode" data-code="${esc(hh.code)}" title="${t("Copy code")}">
                <span class="muted">${t("Family code")}:</span> <strong>${esc(hh.code)}</strong>
              </button>
              ${hh.cloud ? `<button type="button" class="btn quiet sm" data-act="syncNow">Sync now</button>` : ""}
              ${canEdit() ? `<button type="button" class="btn quiet sm" data-act="regenCode">${t("New code")}</button>` : ""}
            </div>
          </div>`
        : "";
    return `<div class="home-head" style="margin-bottom:.85rem" ${ac({ trigger: "mount", distance: 24, duration: 0.5, blur: 3 })}>
        <div>
          <h1 data-rb="blur-text">${t("Settings")}</h1>
          <p class="subhead" style="margin:0">${t("Manage household members, storage places, display accessibility, and backups in one place.")}</p>
        </div>
      </div>
      ${bannerHtml}
      <div class="settings-grid" ${ac({ trigger: "mount", distance: 36, duration: 0.65, stagger: 0.08, delay: 0.05 })}>
        <div class="panel rb-spotlight" style="margin-top:0">
          <div class="settings-panel-head">
            <div>
              <p class="settings-kicker">${t("Household")}</p>
              <h2>${t("People & places")}</h2>
            </div>
          </div>
          <div class="settings-block">
            <div class="row between" style="margin-bottom:.5rem">
              <strong>${t("Who is using MediShelf?")}</strong>
              <span class="settings-active-tag">${t("Viewing as")} <strong>${esc(curMe.name)}</strong></span>
            </div>
            <div class="settings-group">
              <div class="row" style="gap:.45rem">${state.members.map((m, i) => `<button class="person" data-member="${m.id}" aria-pressed="${m.id === curMe.id}"><span class="avatar" style="background:${colour(i)}">${esc(m.name[0]?.toUpperCase())}</span><span><strong>${esc(m.name)}</strong> <small class="muted" style="display:inline">&bull; ${t(m.role === "edit" ? "Can update" : "View only")}</small></span></button>`).join("")}</div>
              ${(canToggleCurRole || (canEdit() && state.members.length > 1)) ? `<div class="member-pill-actions">
                ${canToggleCurRole ? `<button type="button" class="btn quiet sm" data-toggle-role="${curMe.id}">${curMe.role === "edit" ? t("Make view only") : t("Allow updates")} (${esc(curMe.name)})</button>` : ""}
                ${canEdit() && state.members.length > 1 ? `<button type="button" class="btn danger sm" data-del-member="${curMe.id}">${t("Remove member")} ${esc(curMe.name)}</button>` : ""}
              </div>` : ""}
              <form id="addMember" class="row settings-add-member"><input name="name" placeholder="${t("Name")}" aria-label="${t("Name")}" required maxlength="30" style="flex:1 1 8rem" ${lock()}>${customSelect({ name: "role", value: "edit", options: [["edit", t("Can update")], ["view", t("View only")]], disabled: !canEdit() })}<button class="btn sm" ${lock()}>${t("Add person")}</button></form>
            </div>
          </div>
          <div class="settings-block">
            <div class="row between" style="margin-bottom:.5rem">
              <strong>${t("Storage places")}</strong>
              <button type="button" class="btn sm" data-act="addPlaceDlg" ${lock()}>+ ${t("Add place")}</button>
            </div>
            <div class="settings-group place-list-group">${placeList.map(loc => {
      const cnt = state.meds.filter(m => m.location === loc).length;
      const delReason = !canEdit()
        ? t("View-only members cannot delete places")
        : placeList.length <= 1
          ? t("Keep at least one storage place")
          : (cnt > 0 || !state.locations.includes(loc))
            ? t("Cannot delete non-empty location")
            : "";
      return `<div class="place-setting-row"><span class="place-setting-left"><span class="place-setting-ico">${placeArt(loc)}</span><span><strong>${esc(placeLabel(loc))}</strong> <small class="muted" style="display:inline">${cnt ? countLabel(cnt, "item", "items") : t("Empty")}</small></span></span>${customSelect({ value: placeKind(loc), options: Object.entries(kindLabels).map(([k, lbl]) => [k, t(lbl)]), extra: `data-kind="${esc(loc)}"`, disabled: !canEdit() })}<button type="button" class="btn quiet sm place-del-btn" data-act="delPlace" data-place-name="${esc(loc)}" ${delReason ? `disabled title="${esc(delReason)}"` : `title="${esc(t("Delete"))}"`} aria-label="${esc(`${t("Delete")} ${placeLabel(loc)}${delReason ? ` (${delReason})` : ""}`)}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg></button></div>`;
    }).join("")}</div>
          </div>
          ${(() => {
        const savedCodes = Object.entries(state.barcodeMap || {});
        return `<div class="settings-block">
              <div class="row between" style="margin-bottom:.45rem">
                <strong class="settings-sublabel" style="margin:0">${t("Saved barcodes")}</strong>
                <button type="button" class="btn quiet sm" data-act="addScan" ${lock()}>${t("Scan a box")}</button>
              </div>
              <div class="settings-group">
                ${savedCodes.length
            ? `<div class="settings-barcode-list">${savedCodes.slice(0, 4).map(([code, entry]) => `<div class="settings-barcode-chip"><span><strong>${esc(entry?.name || "Medicine")}</strong> <small class="muted">${esc(code)}</small></span>${canEdit() ? `<button type="button" class="btn quiet sm place-del-btn" data-act="delBarcode" data-barcode="${esc(code)}" title="${t("Remove")}" aria-label="${t("Remove")} ${esc(code)}">&times;</button>` : ""}</div>`).join("")}</div>`
            : `<small class="muted" style="display:block">${t("Scanned boxes you save appear here for 1-tap lookup next time.")}</small>`}
              </div>
            </div>`;
      })()}
          <div class="settings-block settings-panel-foot">
            <div class="settings-group settings-print-card">
              <div>
                <strong>${t("Fridge & cupboard sheet")}</strong>
                <small class="muted" style="display:block">${t("Keep a clean paper copy of your medicines and rooms on the fridge.")}</small>
              </div>
              <button type="button" class="btn quiet sm" data-act="printSheet">${t("Print sheet")}</button>
            </div>
          </div>
        </div>

        <div class="panel rb-spotlight" style="margin-top:0">
          <div class="settings-panel-head">
            <div>
              <p class="settings-kicker">${t("Preferences")}</p>
              <h2>${t("Comfort & backup")}</h2>
            </div>
          </div>
          <div class="settings-block">
            <strong class="settings-sublabel">${t("Display & sound")}</strong>
            <div class="settings-group settings-list-group">
              <div class="setting-row setting-pair">
                <div><strong>${t("Language")}</strong><small>${t("Switch UI, reference summaries, and Read Aloud voice.")}</small></div>
                <div class="seg seg-sm" role="group" aria-label="${t("Language")}">
                  <button type="button" data-set-lang="en" aria-pressed="${lang === "en"}">English</button><button type="button" data-set-lang="hi" aria-pressed="${lang === "hi"}">हिन्दी</button>
                </div>
              </div>
              <div class="setting-row setting-pair">
                <div><strong>${t("Text size")}</strong><small>${t("Scale labels and buttons across the app.")}</small></div>
                <div class="seg seg-sm" role="group" aria-label="Text size">
                  <button type="button" data-size="1" aria-pressed="${size === "1"}">A</button><button type="button" data-size="1.15" aria-pressed="${size === "1.15"}">A+</button><button type="button" data-size="1.3" aria-pressed="${size === "1.3"}">A++</button>
                </div>
              </div>
              <div class="setting-row setting-pair">
                <div><strong>${t("Easy mode")}</strong><small>${t("Larger cards with simplified pack details for seniors.")}</small></div>
                <div class="seg seg-sm" id="easy" role="group" aria-label="${t("Easy mode")}">
                  <button type="button" data-easy="off" aria-pressed="${easy !== "on"}">${t("Off")}</button><button type="button" data-easy="on" aria-pressed="${easy === "on"}">${t("On")}</button>
                </div>
              </div>
              <div class="setting-row setting-pair">
                <div><strong>${t("Sound")}</strong><small>${t("Play gentle chimes when popping tablets or checking shelves.")}</small></div>
                <div class="seg seg-sm" id="sound" role="group" aria-label="${t("Sound")}">
                  <button type="button" data-sound="off" aria-pressed="${sound !== "on"}">${t("Off")}</button><button type="button" data-sound="on" aria-pressed="${sound === "on"}">${t("On")}</button>
                </div>
              </div>
            </div>
          </div>
          <div class="settings-block">
            <strong class="settings-sublabel">${t("Alerts")}</strong>
            <div class="settings-group settings-list-group">
              <div class="setting-row setting-pair setting-pair-wrap">
                <div><strong>${t("Expiry alert window")}</strong><small>${t("Warn before expiry")}</small></div>
                <div class="seg seg-sm" role="group" aria-label="${t("Expiry alert window")}">
                  <button type="button" data-warn-days="30" aria-pressed="${warnDays === 30}">${t("30 days")}</button><button type="button" data-warn-days="60" aria-pressed="${warnDays === 60}">${t("60 days")}</button><button type="button" data-warn-days="90" aria-pressed="${warnDays === 90}">${t("90 days")}</button>
                </div>
              </div>
            </div>
          </div>
          <div class="settings-block">
            <strong class="settings-sublabel">${t("Backup & household data")}</strong>
            <div class="settings-group">
              <small class="muted" style="display:block">${t("Save a file, copy backup text, or share a cabinet link.")}</small>
              <div class="settings-backup-grid">
                <button type="button" class="btn quiet sm" data-act="downloadBackup">${t("Save file")}</button>
                <button type="button" class="btn quiet sm" data-act="shareCabinet">${t("Copy link")}</button>
                <button type="button" class="btn quiet sm" data-act="backup">${t("Copy backup")}</button>
                <button type="button" class="btn quiet sm" data-act="restore" ${lock()}>${t("Restore backup")}</button>
              </div>
            </div>
          </div>
          <div class="settings-danger-box settings-panel-foot">
            <div class="row between" style="gap:.6rem">
              <strong class="settings-danger-title">${t("Danger zone")}</strong>
              <div class="row" style="gap:.45rem">
                <button type="button" class="btn danger sm" data-act="clear" ${lock()}>${t("Remove all medicines")}</button>
                ${session?.type !== "demo" ? `<button type="button" class="btn danger sm" data-act="deleteAccount">${t("Delete account")}</button>` : ""}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }
};
const TABS = [["home", "Home"], ["cabinet", "Cabinet"], ["info", "Info"], ["settings", "Settings"]];
function tabArt(k) {
  const svgs = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9 20v-6h6v6"/>',
    cabinet: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 14h18"/><path d="M12 7v4"/><path d="M10 9h4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    check: '<path d="M9 11l3 3L21 5"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
  };
  return `<svg class="tab-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${svgs[k] || ""}</svg>`;
}
const current = () => { const h = location.hash.split("=")[0].slice(1); if (h === "alerts") return "cabinet"; if (h === "family") return "settings"; return views[h] ? h : "home"; };

function authMarkup() {
  const titleKey = authMode === "signup" ? "Create account" : authMode === "code" ? "Family code" : "Sign in";
  return `<div class="row between" style="margin-bottom:.65rem">
      <h2 style="margin:0">${t(titleKey)}</h2>
      <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
    </div>
    ${pendingShare ? `<div class="banner info">${t("Sign in or use the Demo User below to import the shared household link.")}</div>` : ""}
    <div class="auth-tabs" role="tablist">
      <button type="button" data-auth-tab="login" aria-pressed="${authMode === "login"}">${t("Sign in")}</button>
      <button type="button" data-auth-tab="code" aria-pressed="${authMode === "code"}">${t("Family code")}</button>
      <button type="button" data-auth-tab="signup" aria-pressed="${authMode === "signup"}">${t("Create account")}</button>
    </div>
    ${authMode === "login" ? `<form id="loginForm" class="auth-form">
      <label class="full">${t("Email or username")}<input name="username" required maxlength="60" autocomplete="username"></label>
      <label class="full">${t("Password")}<input name="password" type="password" required minlength="4" maxlength="60" autocomplete="current-password"></label>
      <p class="auth-err" role="alert">${esc(authErr)}</p>
      <button class="btn full" ${authBusy ? "disabled" : ""}>${authBusy === "login" ? `<span class="btn-spin" aria-hidden="true"></span> ${t("Signing in...")}` : t("Sign in")}</button>
    </form>` : authMode === "code" ? `<form id="codeLoginForm" class="auth-form">
      <label class="full">${t("Family code")}<input name="code" required maxlength="10" placeholder="${t("6-char code")}" style="text-transform:uppercase;letter-spacing:.12em;font-weight:700"></label>
      <label class="full">${t("Your name (optional)")}<input name="memberName" maxlength="40" placeholder="${t("e.g. Dadaji or Meera")}"></label>
      <p class="auth-err" role="alert">${esc(authErr)}</p>
      <button class="btn full" ${authBusy ? "disabled" : ""}>${authBusy === "code" ? `<span class="btn-spin" aria-hidden="true"></span> ${t("Joining...")}` : t("Sign in with family code")}</button>
    </form>` : `<form id="signupForm" class="auth-form">
      <label>${t("Your name")}<input name="fullName" required maxlength="40" autocomplete="name"></label>
      <label>${t("Email or username")}<input name="username" required maxlength="60" autocomplete="username"></label>
      <label>${t("Password")}<input name="password" type="password" required minlength="4" maxlength="60" autocomplete="new-password"></label>
      <label>${t("Household name (optional)")}<input name="householdName" maxlength="40" placeholder="${t("e.g. Sharma Home")}"></label>
      <label class="full">${t("Join household code (optional)")}<input name="joinCode" maxlength="10" placeholder="${t("6-char code")}"></label>
      <p class="auth-err" role="alert">${esc(authErr)}</p>
      <button class="btn full" ${authBusy ? "disabled" : ""}>${authBusy === "signup" ? `<span class="btn-spin" aria-hidden="true"></span> ${t("Creating...")}` : t("Create account")}</button>
    </form>`}
    <div class="auth-divider">${t("or")}</div>
    <button type="button" class="btn btn-google" data-act="googleSignIn" style="margin-bottom:.75rem" ${authBusy ? "disabled" : ""}>
      ${authBusy === "google" ? `<span class="btn-spin" aria-hidden="true"></span>` : `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.1-6.9-5H1.1v3.1C3.1 21.4 7.2 24 12 24Z"/><path fill="#FBBC05" d="M5.1 14.3c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3V6.6H1.1C.4 8.2 0 10.1 0 12s.4 3.8 1.1 5.4l4-3.1Z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.2 0 3.1 2.6 1.1 6.6l4 3.1c1-2.9 3.7-4.9 6.9-4.9Z"/></svg>`}
      ${authBusy === "google" ? t("Connecting Google...") : pendingJoinCode ? `${t("Continue with Google")} &amp; ${t("Join")} ${esc(pendingJoinCode)}` : t("Continue with Google")}
    </button>
    <div class="demo-box">
      <div style="flex:1 1 14rem"><strong>${t("Local Demo User")}</strong><p class="muted" style="margin:.15rem 0 0;font-size:.86rem">${t("Explore sample cabinet (Asha, Ravi & Meera) in one tap.")}</p></div>
      <button type="button" class="btn quiet sm" data-act="signInDemo">${t("Sign in as Demo User")}</button>
    </div>`;
}

function openAuthModal(mode) {
  if (mode) authMode = mode;
  openDialog(authMarkup());
}

function landingView() {
  const hi = lang === "hi";
  const idx = (landStoryIdx % landStories.length + landStories.length) % landStories.length;
  const rawSt = landStories[idx];
  const st = hi && rawSt.hi ? rawSt.hi : rawSt;

  return `<div class="land-page">
    <section class="land-hero" id="top">
      <div class="hero-3d-wrap" aria-hidden="true">
        <canvas class="hero-dna-canvas" id="heroDnaCanvas"></canvas>
        <div class="hero-3d-card c1" data-hero-depth="18">${packArt({ form: "Capsule", qty: 10, pack: 10 })}</div>
        <div class="hero-3d-card c2" data-hero-depth="-22">${placeArt("Kitchen cabinet")}</div>
      </div>
      <div class="wrap">
        <div class="land-hero-center" ${ac({ trigger: "mount", distance: 38, duration: 0.72, ease: "power3.out", blur: 3, stagger: 0.08 })}>
          <h1 class="land-h1 land-brand-h1" data-rb="blur-text">Medi<em>Shelf.</em></h1>
          <p class="land-sub">${hi ? "घर में कौन-सी दवा कहाँ रखी है, तुरंत पता चल जाए।" : "Know what medicines are at home, before anyone has to look."}</p>
          <div class="land-cta" style="margin-top:.55rem">
            <button type="button" class="btn rb-magnet" data-act="signInDemo">${hi ? "डेमो घर देख कर समझें" : "Open sample home"} &rarr;</button>
            <button type="button" class="btn quiet rb-magnet" data-act="openAuth" data-mode="signup">${hi ? "अपना घर जोड़ें" : "Set up your home"} &rarr;</button>
          </div>
          <p class="land-note"><span>${hi ? "क्या आपके पास पहले से फैमिली कोड है?" : "Already have a family code?"}</span><button type="button" class="land-link-inline" data-act="openAuth" data-mode="code">${hi ? "कोड से खोलें" : "Join with your code"}</button></p>
        </div>
        <div class="hero-facts" ${ac({ trigger: "mount", distance: 26, tilt: 10, duration: 0.65, stagger: 0.06, delay: 0.16 })}>
          <div class="hero-fact" data-rb="tilt-card" data-tilt-max="6"><strong>${Object.keys(REFERENCES).length} ${hi ? "आम घरेलू दवाएँ" : "everyday medicines"}</strong><span>${hi ? "अंग्रेज़ी और सरल हिंदी में" : "Ready to read in English & हिन्दी"}</span></div>
          <div class="hero-fact" data-rb="tilt-card" data-tilt-max="6"><strong>${hi ? "कोई भी दवा खोजें" : "Search any brand name"}</strong><span>${hi ? "पैक पर लिखे नाम से सही जानकारी" : "Trusted info for Indian & global packs"}</span></div>
          <div class="hero-fact" data-rb="tilt-card" data-tilt-max="6"><strong>${hi ? "एक्सपायरी और 28-दिन अलर्ट" : "Expiry & 28-day check"}</strong><span>${hi ? "खुली आई ड्रॉप्स व सिरप खराब होने से बचाए" : "Reminds before drops & syrups spoil"}</span></div>
          <div class="hero-fact" data-rb="tilt-card" data-tilt-max="6"><strong>${hi ? "परिवार की सुरक्षा पहले" : "Family safe guide"}</strong><span>${hi ? "डोज़ नहीं बताता — डॉक्टर से पूछने को कहे" : "Never suggests doses — asks your doctor"}</span></div>
        </div>
      </div>
    </section>

    <section class="land-sec soft-band" id="overview">
      <canvas class="molecular-bg-canvas" id="overviewMolCanvas" aria-hidden="true"></canvas>
      <div class="wrap land-intro-grid">
        <div ${ac({ distance: 34, tilt: 8, duration: 0.68, blur: 3, threshold: 0.12 })}>
          <p class="land-kicker">${hi ? "MediShelf क्यों" : "WHY MEDISHELF"}</p>
          <h2 class="serif-h2" style="margin-bottom:.85rem">${hi ? "पूरे घर की दवाओं की सीधी और साफ लिस्ट।" : "One simple household list, <em>without the guesswork.</em>"}</h2>
          <p class="land-lead" style="margin:0">${hi
      ? "हर घर में आधी बची गोलियों के पत्ते, सिरप और आई ड्रॉप्स अलग-अलग कमरों, दराज़ और फ्रिज में रखे रहते हैं। MediShelf इन सबको एक साफ जगह सँभाल कर रखता है, ताकि घर का कोई भी व्यक्ति देख सके कि कौन-सी दवा कहाँ है, तारीख बची है या नहीं, और वह किस काम आती है।"
      : "Every home ends up with half-used tablet strips, syrups, and eye drops scattered across kitchen shelves, bedroom drawers, and the fridge. MediShelf keeps one simple list for your household so anyone can check where something is kept, see if it has expired, and read plain medicine info — without guessing."}</p>
        </div>
        <div class="hero-visual" ${ac({ direction: "horizontal", distance: 56, tilt: 12, duration: 0.78, scale: 0.96, threshold: 0.12 })}>
          <div class="hero-sage-shape rb-spotlight" data-rb="tilt-card" data-tilt-max="10">
            <img src="assets/hero-meds.jpg" alt="Medicine capsule and dropper bottle" class="hero-img" data-scroll-3d="1">
          </div>
        </div>
      </div>
    </section>

    <section class="land-sec" id="features">
      <div class="wrap">
        <div class="land-sec-head" ${ac({ distance: 34, tilt: 8, duration: 0.65, blur: 3, threshold: 0.12 })}>
          <p class="land-kicker">${hi ? "यह वेबसाइट क्या करती है" : "WHAT IT HANDLES"}</p>
          <h2 class="serif-h2">${hi ? "रोज़मर्रा की भागदौड़ में काम आने वाली बातें" : "Simple things that save time at home"}</h2>
        </div>
        <div class="care-grid" ${ac({ distance: 56, tilt: 12, duration: 0.72, blur: 4, stagger: 0.08, threshold: 0.1 })}>
          <div class="care-card rb-spotlight" data-rb="tilt-card" data-tilt-max="7">
            <div class="care-card-top"><span class="care-ico">${placeArt("Kitchen cabinet")}</span><span class="care-num">01</span></div>
            <h3>${hi ? "तुरंत जानें दवा कहाँ रखी है" : "Find where things are kept"}</h3>
            <p>${hi ? "जब किसी को पैरासिटामोल या ORS चाहिए हो, तो हर अलमारी खोलनी नहीं पड़ेगी। तुरंत दिखेगा कि दवा किस कमरे या दराज़ में है।" : "No more opening every cupboard when someone asks for Paracetamol or ORS. See right away whether it is in the bedroom drawer, fridge, or travel bag."}</p>
          </div>
          <div class="care-card rb-spotlight" data-rb="tilt-card" data-tilt-max="7">
            <div class="care-card-top"><span class="care-ico">${packArt({ form: "Drops", qty: 5, pack: 10 })}</span><span class="care-num">02</span></div>
            <h3>${hi ? "एक्सपायर दवा और खुली बोतल पर नज़र" : "Catch expired strips and old bottles"}</h3>
            <p>${hi ? "पत्ते की तारीख के साथ-साथ यह भी याद रहता है कि आई ड्रॉप या सिरप कब खोला गया था, क्योंकि खुलने के 28 दिन बाद वे खराब हो सकते हैं।" : "Spot packs past their expiry date, and keep track of when eye drops or syrups were opened — since open bottles often go bad after 28 days."}</p>
          </div>
          <div class="care-card rb-spotlight" data-rb="tilt-card" data-tilt-max="7">
            <div class="care-card-top"><span class="care-ico">${packArt({ form: "Tablet", qty: 10, pack: 10 })}</span><span class="care-num">03</span></div>
            <h3>${hi ? "दवा के काम और सावधानी की सीधी जानकारी" : "Plain notes on what a medicine is for"}</h3>
            <p>${hi ? "आम दवाओं के बारे में भरोसेमंद जानकारी देखें — वे किस काम आती हैं, क्या सावधानी रखें, और उन्हें फ्रिज या ठंडी सूखी जगह में रखना है या नहीं।" : "Look up medicines at home or type any pack name — see what they are used for, key warnings, and whether kitchen steam can spoil them."}</p>
          </div>
          <div class="care-card rb-spotlight" data-rb="tilt-card" data-tilt-max="7">
            <div class="care-card-top"><span class="care-ico">${placeArt("Travel pouch")}</span><span class="care-num">04</span></div>
            <h3>${hi ? "बुज़ुर्गों के लिए आसान और परिवार के साथ शेयर" : "Easy for elders and shared with family"}</h3>
            <p>${hi ? "एक छोटे 6-अक्षर के कोड से घर के सभी लोग जुड़ सकते हैं। बड़े अक्षर, आसान हिंदी और बोलकर सुनने की सुविधा बुज़ुर्गों के लिए बहुत मददगार है।" : "One 6-character family code connects everyone at home. Parents can switch to bigger text, turn on Hindi, or listen instead of reading tiny labels."}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="land-sec" id="about">
      <div class="wrap about-grid">
        <div class="about-photo-wrap" data-rb="tilt-card" data-tilt-max="8" ${ac({ direction: "horizontal", reverse: true, distance: 56, tilt: 10, duration: 0.78, wipe: "left", threshold: 0.12 })}>
          <img src="assets/home-care.jpg" alt="Mother and daughter sorting home medicine packs together" class="about-photo">
        </div>
        <div class="about-body" ${ac({ direction: "horizontal", distance: 56, duration: 0.78, stagger: 0.06, threshold: 0.12 })}>
          <p class="land-kicker">${hi ? "MediShelf के बारे में" : "THE MEDISHELF DIFFERENCE"}</p>
          <h2 class="serif-h2">${hi ? "घर की दवा संभालने के लिए,<br><em>इलाज बताने के लिए नहीं।</em>" : "Made for organizing your shelf,<br><em>never for prescribing.</em>"}</h2>
          <p class="muted">${hi
      ? "ज़्यादातर ऐप सिर्फ रोज़ दवा खाने का अलार्म लगाते हैं। MediShelf एक दूसरी रोज़ की परेशानी हल करता है: घर में पहले से रखी दवाओं का हिसाब रखना, कौन-सी दवा किस दराज़ में है यह जानना, और एक ही साल्ट की दवा दोबारा खरीदने से बचना।"
      : "Most health apps just send daily pill alarms. MediShelf solves a simpler everyday problem: keeping track of the medicines your household already bought, knowing which drawer they sit in, and spotting duplicate strips before anyone buys the same medicine twice."}</p>
          <p class="muted" style="margin-top:.65rem">${hi
      ? "सुरक्षा के लिए, यह वेबसाइट लक्षण देखकर कभी कोई दवा नहीं बताती — यह सिर्फ लिखी हुई जानकारी दिखाती है और सही सलाह के लिए डॉक्टर या केमिस्ट से पूछने को कहती है।"
      : "To keep everyone safe, MediShelf never tells anyone what medicine to take for symptoms — it only shows verified pack information and reminds you to ask a doctor or pharmacist."}</p>
          <div class="row" style="margin-top:1.1rem">
            <button type="button" class="btn rb-magnet" data-act="signInDemo">${hi ? "डेमो देख कर समझें" : "Open sample home"} &rarr;</button>
          </div>
          <div class="about-points">
            <div class="about-pt">
              <span class="pt-icon">${placeArt("Bedroom drawer")}</span>
              <div><strong>${hi ? "अंग्रेज़ी और आसान हिंदी" : "English &amp; everyday Hindi"}</strong><small>${hi ? "पूरी वेबसाइट और बोलकर सुनने की सुविधा दोनों भाषाओं में" : "Read everything or tap Listen in whichever language feels easiest"}</small></div>
            </div>
            <div class="about-pt">
              <span class="pt-icon">${placeArt("Fridge door")}</span>
              <div><strong>${hi ? "गलत जगह रखने पर अलर्ट" : "Heat &amp; kitchen warnings"}</strong><small>${hi ? "किचन की भाप या नमी वाली जगह में दवा रखी हो तो तुरंत बताता है" : "Get a quick heads-up if tablets sit near stove steam or moisture"}</small></div>
            </div>
            <div class="about-pt">
              <span class="pt-icon">${placeArt("Shelf")}</span>
              <div><strong>${hi ? "अपनी पसंद की जगह बनाएँ" : "Your own room names"}</strong><small>${hi ? "किचन अलमारी, मम्मी की दराज़, फ्रिज या सफर का बैग अलग जोड़ें" : "Add places like kitchen shelf, Mum's drawer, fridge door, or travel bag"}</small></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="land-sec" id="testimonials">
      <canvas class="molecular-bg-canvas" id="testimonialsMolCanvas" aria-hidden="true"></canvas>
      <div class="wrap">
        <div class="land-sec-head center" ${ac({ distance: 30, duration: 0.6, blur: 3, threshold: 0.12 })}>
          <p class="land-kicker">${hi ? "रोज़मर्रा के उदाहरण" : "EVERYDAY MOMENTS"}</p>
          <h2 class="serif-h2">${hi ? "घर में कब सबसे ज़्यादा काम आता है" : "Where this helps most"}</h2>
        </div>
        <div class="story-carousel" ${ac({ distance: 44, tilt: 10, scale: 0.96, duration: 0.72, threshold: 0.12 })}>
          <div class="story-quote-card rb-spotlight" id="storyCard" data-rb="tilt-card" data-tilt-max="5">
            <span class="quote-mark">&ldquo;</span>
            <p>${esc(st.quote)}</p>
            <strong>${esc(st.name)}</strong>
            <small class="muted">${esc(st.role)}</small>
          </div>
          <div class="story-controls">
            <button type="button" class="btn quiet story-nav" data-land-story="-1" aria-label="Previous example">&larr;</button>
            <span class="story-step">${idx + 1} / ${landStories.length}</span>
            <button type="button" class="btn quiet story-nav" data-land-story="1" aria-label="Next example">&rarr;</button>
          </div>
        </div>
      </div>
    </section>

    <section class="wrap cta-banner-wrap">
      <div class="cta-banner" data-rb="tilt-card" data-tilt-max="4" ${ac({ distance: 44, tilt: 8, duration: 0.75, wipe: "up", scale: 0.97, threshold: 0.1 })}>
        <div class="cta-banner-left">
          <span class="cta-ico">${placeArt("Kitchen cabinet")}</span>
          <div>
            <h2>${hi ? "अपने घर की दवाएँ एक जगह साफ-सुथरी रखें" : "Keep your home medicines tidy in one place"}</h2>
            <p>${hi ? "चाहें तो पहले डेमो घर देख कर समझें, या एक मिनट में अपने घर का नया खाता शुरू करें।" : "Look around the ready-made sample home first, or start a clean list for your own family in under a minute."}</p>
          </div>
        </div>
        <button type="button" class="btn cta-white rb-magnet" data-act="openAuth" data-mode="signup">${hi ? "नया घर शुरू करें" : "Set up your home"} &rarr;</button>
      </div>
    </section>

    <footer class="land-foot">
      <div class="wrap land-foot-in">
        <div class="land-foot-brand">
          <a class="brand foot-brand" href="#top">
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <rect x="2" y="3" width="28" height="26" rx="3" />
              <path d="M2 20h28" />
              <path class="plus" d="M16 7v9M11.5 11.5h9" />
            </svg>
            MediShelf
          </a>
          <p class="foot-note">${t("MediShelf shares general medicine info only — ask a doctor or pharmacist before taking anything.")}</p>
        </div>
        <div class="land-foot-links">
          <a href="#top">${t("Home")}</a>
          <a href="#features">${t("How it helps")}</a>
          <a href="#about">${t("About")}</a>
          <a class="foot-emerg" href="tel:112" aria-label="Call 112 emergency helpline"><span class="foot-dot" aria-hidden="true"></span><span>${t("Emergency (India): 112")}</span></a>
        </div>
        <div class="seg seg-sm" role="group" aria-label="${t("Language")}">
          <button type="button" data-set-lang="en" aria-pressed="${lang === "en"}">EN</button><button type="button" data-set-lang="hi" aria-pressed="${lang === "hi"}">हिन्दी</button>
        </div>
      </div>
    </footer>
  </div>`;
}

const AC_WIPES = {
  up: "linear-gradient(to top, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))",
  down: "linear-gradient(to bottom, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))",
  left: "linear-gradient(to left, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))",
  right: "linear-gradient(to right, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))",
  center: "radial-gradient(farthest-corner at 50% 50%, #000 calc(var(--ac-wipe) * 140% - 40%), transparent calc(var(--ac-wipe) * 140%))"
};
let acCleanups = [];

function cleanupAnimatedContent() {
  while (acCleanups.length) {
    try { acCleanups.pop()(); } catch (e) { }
  }
}

/* Port of React Bits <AnimatedContent /> powered by GSAP + ScrollTrigger */
function mountAnimatedContent(el, opts = {}) {
  const g = globalThis.gsap;
  if (!el || !g) return;
  const {
    container = null,
    distance = 100,
    direction = "vertical",
    reverse = false,
    duration = 0.8,
    ease = "power3.out",
    initialOpacity = 0,
    animateOpacity = true,
    scale = 1,
    blur = 0,
    rotate = 0,
    tilt = 0,
    wipe = "none",
    threshold = 0.1,
    delay = 0,
    stagger = 0,
    staggerFrom = "start",
    trigger = "scroll",
    once = true,
    scrub = false,
    disappearAfter = 0,
    disappearDuration = 0.5,
    disappearEase = "power3.in"
  } = opts;

  let scroller = container || null;
  if (typeof scroller === "string") scroller = document.querySelector(scroller);

  const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  if (reduce) {
    g.set(el, { visibility: "visible" });
    return;
  }

  const ctx = g.context(() => {
    const targets = stagger > 0 && el.children?.length ? Array.from(el.children) : [el];
    const horizontal = direction === "horizontal";
    const axis = horizontal ? "x" : "y";
    const sign = reverse ? -1 : 1;
    const mask = AC_WIPES[wipe];

    g.set(el, { visibility: "visible" });

    const from = {
      [axis]: distance * sign,
      scale,
      opacity: animateOpacity ? initialOpacity : 1
    };
    const to = {
      [axis]: 0,
      scale: 1,
      opacity: 1,
      duration,
      ease
    };

    if (blur > 0) {
      from.filter = `blur(${blur}px)`;
      to.filter = "blur(0px)";
    }
    if (rotate) {
      from.rotation = rotate * sign;
      to.rotation = 0;
    }
    if (tilt) {
      const tiltAxis = horizontal ? "rotationY" : "rotationX";
      from[tiltAxis] = horizontal ? -tilt * sign : tilt * sign;
      to[tiltAxis] = 0;
      from.transformPerspective = 900;
      to.transformPerspective = 900;
    }
    if (mask) {
      g.set(targets, { maskImage: mask, webkitMaskImage: mask });
      from["--ac-wipe"] = 0;
      to["--ac-wipe"] = 1;
    }
    if (stagger > 0) to.stagger = { each: stagger, from: staggerFrom };

    const settle = () => {
      if (scrub) return;
      g.set(targets, { clearProps: mask ? "filter,transform,maskImage,webkitMaskImage" : "filter,transform" });
    };

    const disappear = () => {
      if (disappearAfter <= 0) return;
      const out = {
        [axis]: -distance * sign,
        scale: 0.8,
        opacity: animateOpacity ? initialOpacity : 0,
        delay: disappearAfter,
        duration: disappearDuration,
        ease: disappearEase
      };
      if (blur > 0) out.filter = `blur(${blur}px)`;
      if (stagger > 0) out.stagger = { each: stagger, from: staggerFrom };
      g.to(targets, out);
    };

    const tl = g.timeline({
      paused: true,
      onComplete() {
        settle();
        if (once && !scrub) disappear();
      }
    });
    tl.fromTo(targets, from, to, scrub ? 0 : Math.max(delay, 0));

    if (trigger === "mount" || !globalThis.ScrollTrigger) {
      tl.play();
      return;
    }

    const start = `top ${(1 - threshold) * 100}%`;
    if (scrub) {
      globalThis.ScrollTrigger.create({
        trigger: el,
        scroller,
        start,
        end: `top ${Math.max((1 - threshold) * 100 - 45, 5)}%`,
        scrub: scrub === true ? true : Math.max(Number(scrub) || 0, 0.01),
        animation: tl
      });
      return;
    }

    globalThis.ScrollTrigger.create({
      trigger: el,
      scroller,
      start,
      once,
      onEnter: () => tl.play(),
      onLeaveBack: once
        ? undefined
        : () => {
          if (mask) g.set(targets, { maskImage: mask, webkitMaskImage: mask });
          tl.reverse();
        }
    });
  }, el);

  acCleanups.push(() => ctx.revert());
}

function triggerStageMotion(dir = 1) {
  const st = $("#stage");
  if (!st) return;
  if (globalThis.gsap && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    swipeStageEl(st, dir, 22);
  } else {
    st.classList?.remove("stage-enter");
    void st.offsetWidth;
    st.classList?.add("stage-enter");
  }
  initReactBits(st);
}

function refreshInfoGrid(animateReader = false) {
  const g = $("#infoGrid");
  if (!g) return;
  g.innerHTML = views.infoCards();
  initReactBits(g);
  if (animateReader) {
    const reader = $("#infoReader", g);
    if (reader && globalThis.gsap && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      globalThis.gsap.fromTo(reader, { opacity: 0.45, y: 10 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out", clearProps: "transform" });
    }
    const rRect = reader?.getBoundingClientRect?.();
    if (rRect && (rRect.top < 72 || rRect.top > (globalThis.innerHeight || 900) * 0.65)) {
      reader.scrollIntoView?.({ behavior: "smooth", block: "start" });
    }
  }
}

let gsapPluginsReady = false, lenisInst = null;
function initSmoothScroll() {
  const g = globalThis.gsap, st = globalThis.ScrollTrigger, LenisCtor = globalThis.Lenis;
  if (!g || !LenisCtor || lenisInst || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || globalThis.matchMedia?.("(pointer: coarse)")?.matches) return;
  try {
    lenisInst = new LenisCtor({
      lerp: 0.14,
      wheelMultiplier: 1.0,
      smoothWheel: true,
      prevent: node => !!node?.closest?.("dialog, .ms-dd-pop, .table-wrap, [data-drag]")
    });
    document.documentElement?.classList?.add("lenis", "lenis-smooth");
    if (st) lenisInst.on("scroll", st.update);
    g.ticker.add(time => { if (!dlg.open) lenisInst.raf(time * 1000); });
    g.ticker.lagSmoothing(0);
  } catch (e) { }
}
function initTiltedCards(scope) {
  const g = globalThis.gsap;
  if (!g || globalThis.matchMedia?.("(pointer: coarse)")?.matches) return;
  $$('[data-rb="tilt-card"]', scope).forEach(card => {
    if (card.dataset.rbTiltDone) return;
    card.dataset.rbTiltDone = "1";
    if (!$(".rb-glare", card)) {
      const glare = document.createElement("span");
      glare.className = "rb-glare";
      glare.setAttribute("aria-hidden", "true");
      card.appendChild(glare);
    }
    const maxTilt = Number(card.dataset.tiltMax) || 7;
    const rxTo = g.quickTo(card, "rotationX", { duration: 0.32, ease: "power3.out" });
    const ryTo = g.quickTo(card, "rotationY", { duration: 0.32, ease: "power3.out" });
    const sTo = g.quickTo(card, "scale", { duration: 0.32, ease: "power3.out" });
    g.set(card, { transformPerspective: 1100 });
    card.addEventListener?.("pointermove", e => {
      if (card.disabled || drag?.on) return;
      const r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      rxTo((0.5 - py) * 2 * maxTilt);
      ryTo((px - 0.5) * 2 * maxTilt);
      sTo(1.012);
      card.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
    });
    card.addEventListener?.("pointerleave", () => { rxTo(0); ryTo(0); sTo(1); });
  });
}
function spawnClickSpark(x, y) {
  const g = globalThis.gsap;
  if (!g || !Number.isFinite(x) || !Number.isFinite(y) || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS?.(ns, "svg");
  if (!svg) return;
  svg.setAttribute("class", "click-spark");
  svg.setAttribute("viewBox", "0 0 44 44");
  svg.style.left = `${x}px`;
  svg.style.top = `${y}px`;
  const lines = [];
  for (let i = 0; i < 8; i++) {
    const line = document.createElementNS(ns, "line");
    const ang = (i * Math.PI) / 4;
    line.setAttribute("x1", "22"); line.setAttribute("y1", "22");
    line.setAttribute("x2", "22"); line.setAttribute("y2", "22");
    line._ang = ang;
    svg.appendChild(line);
    lines.push(line);
  }
  document.body.appendChild(svg);
  const stateObj = { p: 0 };
  g.to(stateObj, {
    p: 1, duration: 0.38, ease: "power2.out",
    onUpdate() {
      const r1 = 6 + stateObj.p * 14, r2 = 10 + stateObj.p * 18;
      lines.forEach(l => {
        l.setAttribute("x1", String(22 + Math.cos(l._ang) * r1));
        l.setAttribute("y1", String(22 + Math.sin(l._ang) * r1));
        l.setAttribute("x2", String(22 + Math.cos(l._ang) * r2));
        l.setAttribute("y2", String(22 + Math.sin(l._ang) * r2));
        l.style.opacity = String(1 - stateObj.p);
      });
    },
    onComplete() { svg.remove(); }
  });
}

const pillCache = new Map();
let lastAuthMode = authMode, prevRoomKey = null;
function syncPillContainer(container, activeSel, cacheKey, animate = true) {
  if (!container) return;
  const active = $(activeSel, container);
  if (!active || !(active.offsetWidth > 0)) return;
  const next = { x: active.offsetLeft, y: active.offsetTop, w: active.offsetWidth, h: active.offsetHeight };
  let glider = $(".pill-glider", container);
  const existingGlider = !!glider;
  if (!glider) {
    glider = document.createElement("span");
    glider.className = "pill-glider";
    glider.setAttribute("aria-hidden", "true");
    container.prepend(glider);
  }
  container.classList.add("has-glider");
  if (container.scrollWidth > container.clientWidth + 4) {
    active.scrollIntoView?.({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }
  const prev = pillCache.get(cacheKey);
  pillCache.set(cacheKey, next);
  const g = globalThis.gsap;
  const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const changed = prev && (Math.abs(prev.x - next.x) > 1 || Math.abs(prev.y - next.y) > 1 || Math.abs(prev.w - next.w) > 1);
  if (animate && changed && !reduce) {
    const dx = Math.abs(next.x - prev.x);
    if (g) {
      g.killTweensOf(glider);
      const fromX = existingGlider ? (Number(g.getProperty?.(glider, "x")) || prev.x) : prev.x;
      const fromY = existingGlider ? (Number(g.getProperty?.(glider, "y")) || prev.y) : prev.y;
      const fromW = existingGlider ? (glider.offsetWidth || prev.w) : prev.w;
      const fromH = existingGlider ? (glider.offsetHeight || prev.h) : prev.h;
      g.fromTo(glider,
        { x: fromX, y: fromY, width: fromW, height: fromH },
        { x: next.x, y: next.y, width: next.w, height: next.h, duration: 0.44, ease: "power2.inOut" }
      );
      if (dx > 30) {
        g.fromTo(glider, { scaleX: 1 }, { scaleX: 1.07, duration: 0.18, yoyo: true, repeat: 1, ease: "sine.inOut" });
      }
      return;
    }
    glider.style.transition = "none";
    glider.style.transform = `translate3d(${prev.x}px, ${prev.y}px, 0)`;
    glider.style.width = `${prev.w}px`;
    glider.style.height = `${prev.h}px`;
    glider.offsetWidth;
    glider.style.transition = "transform .42s cubic-bezier(.34,1.18,.6,1),width .42s cubic-bezier(.34,1.18,.6,1),height .42s cubic-bezier(.34,1.18,.6,1)";
  } else {
    if (g) {
      g.killTweensOf(glider);
      g.set(glider, { x: next.x, y: next.y, width: next.w, height: next.h, scaleX: 1 });
      return;
    }
    glider.style.transition = "none";
  }
  glider.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
  glider.style.width = `${next.w}px`;
  glider.style.height = `${next.h}px`;
}
function syncAllPillGliders(animate = true) {
  syncPillContainer($("#tabs"), '[aria-current="page"]', "main-tabs", animate);
  syncPillContainer($(".land-links"), ".pill-active", "land-nav", animate);
  syncPillContainer($(".room-tabs"), '[aria-pressed="true"]', "room-tabs", animate);
  $$(".seg", document).forEach((seg, idx) => {
    const k = seg.getAttribute("aria-label") || seg.className || `seg-${idx}`;
    syncPillContainer(seg, '[aria-pressed="true"]', `seg:${k}`, animate);
  });
  syncPillContainer($(".auth-tabs", dlg), '[aria-pressed="true"]', "auth-tabs", animate);
}
function swipeStageEl(el, dir = 1, dist = 28) {
  const g = globalThis.gsap;
  if (!el || !g || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  g.killTweensOf(el);
  g.fromTo(el, { x: dir * dist, opacity: 0.45 }, { x: 0, opacity: 1, duration: 0.34, ease: "power3.out", clearProps: "transform" });
}
window.addEventListener("resize", () => syncAllPillGliders(false));

function drawDnaHelix(ctx, { samples, rungs, turns, baseAmp, totalPhase, baseAlpha, spineAt }) {
  const ptsA = [], ptsB = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const spine = spineAt(t);
    const theta = t * turns * Math.PI * 2 + totalPhase;
    const amp = baseAmp * (0.82 + 0.18 * Math.sin(t * Math.PI));
    const off = Math.sin(theta) * amp;
    const zA = Math.cos(theta);
    ptsA.push({ x: spine.x + spine.nx * off, y: spine.y + spine.ny * off, z: zA, veil: spine.veil ?? 1 });
    ptsB.push({ x: spine.x - spine.nx * off, y: spine.y - spine.ny * off, z: -zA, veil: spine.veil ?? 1 });
  }

  const drawables = [];
  for (let i = 0; i < samples; i++) {
    const a0 = ptsA[i], a1 = ptsA[i + 1];
    drawables.push({ kind: "seg", p0: a0, p1: a1, z: (a0.z + a1.z) * 0.5, strand: 0, veil: (a0.veil + a1.veil) * 0.5 });
    const b0 = ptsB[i], b1 = ptsB[i + 1];
    drawables.push({ kind: "seg", p0: b0, p1: b1, z: (b0.z + b1.z) * 0.5, strand: 1, veil: (b0.veil + b1.veil) * 0.5 });
  }
  for (let r = 1; r < rungs; r++) {
    const idx = Math.round((r / rungs) * samples);
    const a = ptsA[idx], b = ptsB[idx];
    if (!a || !b) continue;
    drawables.push({ kind: "rung", a, b, z: (a.z + b.z) * 0.5 - 0.02, warm: r % 3 === 0, veil: (a.veil + b.veil) * 0.5 });
    drawables.push({ kind: "node", p: a, z: a.z + 0.04, warm: false, veil: a.veil });
    drawables.push({ kind: "node", p: b, z: b.z + 0.04, warm: r % 3 === 0, veil: b.veil });
  }

  drawables.sort((u, v) => u.z - v.z);
  ctx.lineCap = "round";
  for (const item of drawables) {
    const depth = (item.z + 1) * 0.5;
    const alphaScale = baseAlpha * item.veil;
    if (item.kind === "rung") {
      const mxp = (item.a.x + item.b.x) * 0.5;
      const myp = (item.a.y + item.b.y) * 0.5;
      const rungAlpha = (0.14 + depth * 0.28) * alphaScale;
      ctx.lineWidth = 1.15 + depth * 1.15;
      ctx.strokeStyle = `rgba(22, 84, 72, ${rungAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(item.a.x, item.a.y);
      ctx.lineTo(mxp, myp);
      ctx.stroke();

      ctx.strokeStyle = item.warm
        ? `rgba(184, 121, 74, ${(rungAlpha * 0.92).toFixed(3)})`
        : `rgba(11, 107, 79, ${rungAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(mxp, myp);
      ctx.lineTo(item.b.x, item.b.y);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${(0.45 + depth * 0.4) * alphaScale})`;
      ctx.beginPath();
      ctx.arc(mxp, myp, 1.4 + depth * 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === "seg") {
      const segAlpha = (0.16 + depth * 0.46) * alphaScale;
      ctx.lineWidth = 1.65 + depth * 2.15;
      ctx.strokeStyle = item.strand === 0
        ? `rgba(22, 84, 72, ${segAlpha.toFixed(3)})`
        : `rgba(11, 107, 79, ${segAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(item.p0.x, item.p0.y);
      ctx.lineTo(item.p1.x, item.p1.y);
      ctx.stroke();
    } else if (item.kind === "node") {
      const rad = 2.6 + depth * 2.6;
      const nodeAlpha = (0.24 + depth * 0.58) * alphaScale;
      ctx.fillStyle = item.warm
        ? `rgba(184, 121, 74, ${nodeAlpha.toFixed(3)})`
        : `rgba(22, 84, 72, ${nodeAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(item.p.x, item.p.y, rad, 0, Math.PI * 2);
      ctx.fill();
      if (depth > 0.42) {
        ctx.fillStyle = `rgba(255, 255, 255, ${((depth - 0.35) * 0.72 * alphaScale).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(item.p.x - rad * 0.28, item.p.y - rad * 0.28, rad * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function initLandingDna(scope = document) {
  const canvas = $("#heroDnaCanvas", scope);
  if (!canvas || canvas.dataset.dnaInit) return;
  const ctx = canvas.getContext?.("2d");
  if (!ctx) return;
  canvas.dataset.dnaInit = "1";
  const hero = canvas.closest(".land-hero");
  const reduced = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  let w = 0, h = 0, dpr = 1, raf = 0, visible = true;
  let mx = 0, my = 0, tx = 0, ty = 0;
  let lastTs = 0, phase = 0.65;

  const resize = () => {
    const r = (hero || canvas).getBoundingClientRect?.();
    w = Math.max(320, Math.round(r?.width || globalThis.innerWidth || 1200));
    h = Math.max(420, Math.round(r?.height || 680));
    dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const onMove = e => {
    const r = (hero || canvas).getBoundingClientRect?.();
    if (!r?.width || !r?.height) return;
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  };
  hero?.addEventListener?.("pointermove", onMove, { passive: true });
  hero?.addEventListener?.("pointerleave", () => { tx = 0; ty = 0; }, { passive: true });

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  if (ro && hero) ro.observe(hero);
  const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(entries => {
    visible = !!entries[0]?.isIntersecting;
    if (visible && !raf && !reduced) raf = requestAnimationFrame(tick);
  }, { threshold: 0.02 }) : null;
  if (io && hero) io.observe(hero);

  const cubic = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    const tt = t * t, uu = u * u;
    const uuu = uu * u, ttt = tt * t;
    const x = uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x;
    const y = uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y;
    const dx = 3 * uu * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * tt * (p3.x - p2.x);
    const dy = 3 * uu * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * tt * (p3.y - p2.y);
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, nx: -dy / len, ny: dx / len };
  };

  const drawFrame = currentPhase => {
    ctx.clearRect(0, 0, w, h);
    const mobile = w < 768;
    const shiftX = mx * (mobile ? 6 : 16);
    const shiftY = my * (mobile ? 4 : 10);

    // Sweeping diagonal trajectory: desktop (top-right -> bottom-center-right), mobile (under Sign in -> bottom-left)
    const p0 = mobile ? { x: w * 0.89 + shiftX * 0.4, y: -h * 0.02 } : { x: w * 0.855 + shiftX * 0.5, y: -h * 0.05 };
    const p1 = mobile ? { x: w * 0.70 + shiftX * 0.8, y: h * 0.28 + shiftY } : { x: w * 0.775 + shiftX * 0.8, y: h * 0.30 + shiftY };
    const p2 = mobile ? { x: w * 0.42 + shiftX, y: h * 0.62 + shiftY } : { x: w * 0.615 + shiftX, y: h * 0.63 + shiftY };
    const p3 = mobile ? { x: w * 0.20 + shiftX * 0.6, y: h * 1.05 } : { x: w * 0.495 + shiftX * 0.6, y: h * 1.07 };

    const SAMPLES = 128;
    const RUNGS = 24;
    const turns = mobile ? 2.85 : 3.35;
    const baseAmp = mobile ? Math.min(36, Math.max(24, w * 0.088)) : Math.min(54, Math.max(30, w * 0.04));
    const scrollTwist = (globalThis.scrollY || 0) * 0.0045;
    const totalPhase = currentPhase + scrollTwist + mx * 0.25;
    const baseAlpha = mobile ? 0.72 : 0.88;

    // Subtle lower-left secondary DNA echo balancing the right-hand foreground strand
    const lx = mx * (mobile ? 4 : 12), ly = my * (mobile ? 3 : 8);
    const ep0 = mobile ? { x: w * 0.04, y: h * 1.04 } : { x: w * 0.07 + lx * 0.4, y: h * 1.06 };
    const ep1 = mobile ? { x: w * 0.14, y: h * 0.78 + ly } : { x: w * 0.14 + lx * 0.6, y: h * 0.76 + ly };
    const ep2 = mobile ? { x: w * 0.22, y: h * 0.56 + ly } : { x: w * 0.20 + lx * 0.8, y: h * 0.52 + ly };
    const ep3 = mobile ? { x: w * 0.28, y: h * 0.34 } : { x: w * 0.25 + lx, y: h * 0.30 };
    const echoAmp = mobile ? 28 : 58;
    const echoAlpha = mobile ? 0.22 : 0.32;
    ctx.save();
    ctx.lineCap = "round";
    const eA = [], eB = [];
    for (let i = 0; i <= 72; i++) {
      const et = i / 72;
      const sp = cubic(ep0, ep1, ep2, ep3, et);
      const th = et * Math.PI * 4.4 - currentPhase * 0.68 + scrollTwist * 0.7;
      const off = Math.sin(th) * echoAmp * (0.7 + 0.3 * Math.sin(et * Math.PI));
      const fade = Math.sin(et * Math.PI);
      eA.push({ x: sp.x + sp.nx * off, y: sp.y + sp.ny * off, a: fade });
      eB.push({ x: sp.x - sp.nx * off, y: sp.y - sp.ny * off, a: fade });
    }
    for (let r = 2; r < 70; r += 5) {
      ctx.strokeStyle = `rgba(22, 84, 72, ${(echoAlpha * 0.45 * eA[r].a).toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(eA[r].x, eA[r].y);
      ctx.lineTo(eB[r].x, eB[r].y);
      ctx.stroke();
    }
    [eA, eB].forEach((arr, si) => {
      for (let i = 0; i < arr.length - 1; i++) {
        ctx.strokeStyle = si === 0
          ? `rgba(22, 84, 72, ${(echoAlpha * arr[i].a).toFixed(3)})`
          : `rgba(11, 107, 79, ${(echoAlpha * arr[i].a).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(arr[i].x, arr[i].y);
        ctx.lineTo(arr[i + 1].x, arr[i + 1].y);
        ctx.stroke();
      }
    });
    ctx.restore();

    drawDnaHelix(ctx, {
      samples: SAMPLES,
      rungs: RUNGS,
      turns,
      baseAmp,
      totalPhase,
      baseAlpha,
      spineAt: t => {
        const sp = cubic(p0, p1, p2, p3, t);
        const distCenter = Math.abs(sp.x - w * 0.5);
        const inHeroBand = sp.y > h * 0.14 && sp.y < h * 0.66;
        sp.veil = (inHeroBand && distCenter < (mobile ? w * 0.28 : 250)) ? 0.52 : 1;
        return sp;
      }
    });
  };

  const onVis = () => {
    if (document.visibilityState === "visible" && visible && !raf && !reduced && canvas.isConnected) {
      lastTs = 0;
      raf = requestAnimationFrame(tick);
    }
  };
  document.addEventListener?.("visibilitychange", onVis);

  const cleanup = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    ro?.disconnect?.();
    io?.disconnect?.();
    hero?.removeEventListener?.("pointermove", onMove);
    document.removeEventListener?.("visibilitychange", onVis);
  };

  const tick = ts => {
    if (!canvas.isConnected) return cleanup();
    if (!visible || document.visibilityState === "hidden") {
      raf = 0;
      lastTs = 0;
      return;
    }
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    phase += dt * 0.92;
    mx += (tx - mx) * 0.075;
    my += (ty - my) * 0.075;
    drawFrame(phase);
    raf = requestAnimationFrame(tick);
  };

  drawFrame(phase);
  canvas.classList.add("is-ready");
  if (!reduced) raf = requestAnimationFrame(tick);
}

function mountMolecularCanvas(canvasSel, hostSel, scope, cfg) {
  const canvas = $(canvasSel, scope);
  if (!canvas || canvas.dataset.molInit) return;
  const ctx = canvas.getContext?.("2d");
  if (!ctx) return;
  canvas.dataset.molInit = "1";
  const sec = canvas.closest(hostSel);
  const reduced = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  let w = 0, h = 0, dpr = 1, raf = 0, visible = true;
  let mx = 0, my = 0, tx = 0, ty = 0, lastTs = 0, phase = cfg.phase || 0.45;

  const resize = () => {
    const r = (sec || canvas).getBoundingClientRect?.();
    w = Math.max(320, Math.round(r?.width || globalThis.innerWidth || 1200));
    h = Math.max(320, Math.round(r?.height || 480));
    dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const onMove = e => {
    const r = (sec || canvas).getBoundingClientRect?.();
    if (!r?.width || !r?.height) return;
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  };
  sec?.addEventListener?.("pointermove", onMove, { passive: true });
  sec?.addEventListener?.("pointerleave", () => { tx = 0; ty = 0; }, { passive: true });

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  if (ro && sec) ro.observe(sec);
  const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(entries => {
    visible = !!entries[0]?.isIntersecting;
    if (visible && !raf && !reduced) raf = requestAnimationFrame(tick);
  }, { threshold: 0.02 }) : null;
  if (io && sec) io.observe(sec);

  const drawPillPath = (len, th) => {
    const r = th * 0.5, hw = len * 0.5 - r;
    ctx.beginPath();
    ctx.moveTo(-hw, -r);
    ctx.lineTo(hw, -r);
    ctx.arc(hw, 0, r, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.lineTo(-hw, r);
    ctx.arc(-hw, 0, r, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
  };

  const drawFrame = tVal => {
    ctx.clearRect(0, 0, w, h);
    const mobile = w < 768;
    const lx = mx * (mobile ? 5 : 14);
    const ly = my * (mobile ? 4 : 10);
    const scale = mobile ? 0.68 : 1;
    const [c1, c2, c3] = cfg.colors;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const project3D = (vx, vy, vz, cosR, sinR, cosP, sinP, cosY, sinY, cx, cy) => {
      const x1 = vx * cosR - vy * sinR;
      const y1 = vx * sinR + vy * cosR;
      const y2 = y1 * cosP - vz * sinP;
      const z2 = y1 * sinP + vz * cosP;
      const x3 = x1 * cosY + z2 * sinY;
      const z3 = -x1 * sinY + z2 * cosY;
      const persp = 320 / (320 - z3);
      return { x: cx + x3 * persp, y: cy + y2 * persp, z: z3, persp };
    };

    const drawables = [];

    cfg.rings.forEach((rg, idx) => {
      const rx = mobile && cfg.mobileEdge ? (rg.xr < 0.5 ? 0.08 : 0.92) : rg.xr;
      const cx = w * rx + lx * (0.65 + idx * 0.14) + Math.sin(tVal * 0.65 + idx * 1.2) * 7;
      const cy = h * rg.yr + ly * (0.65 + idx * 0.14) + Math.cos(tVal * 0.55 + idx * 1.4) * 8;
      const rad = rg.rad * scale;
      const veil = cfg.veil ? cfg.veil(cx, cy, w, h, mobile) : 1;
      const baseA = (mobile ? 0.36 : 0.72) * (rg.alt ? 0.9 : 1) * veil;

      const roll = tVal * rg.spd + idx * 0.85;
      const pitch = 0.42 + Math.sin(tVal * 0.46 + idx * 1.3) * 0.48 + my * 0.22;
      const yaw = Math.cos(tVal * 0.38 + idx * 1.1) * 0.52 + mx * 0.28;
      const cosR = Math.cos(roll), sinR = Math.sin(roll);
      const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);

      const verts = [];
      for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        verts.push(project3D(Math.cos(a) * rad, Math.sin(a) * rad, 0, cosR, sinR, cosP, sinP, cosY, sinY, cx, cy));
      }
      const centerP = project3D(0, 0, 0, cosR, sinR, cosP, sinP, cosY, sinY, cx, cy);

      // 6 outer covalent bonds + alternating aromatic double bonds
      for (let s = 0; s < 6; s++) {
        const p0 = verts[s], p1 = verts[(s + 1) % 6];
        const avgZ = (p0.z + p1.z) * 0.5;
        drawables.push({ kind: "bond", p0, p1, z: avgZ, normZ: avgZ / (rad * 1.35), baseA, dbl: s % 2 === 0, centerP, alt: rg.alt });
      }
      // 2 small functional-group side branches
      [0, 3].forEach((vi, bi) => {
        const a = (vi / 6) * Math.PI * 2 + (bi === 1 ? 0.22 : -0.18);
        const tip = project3D(Math.cos(a) * rad * 1.46, Math.sin(a) * rad * 1.46, (bi === 0 ? 1 : -1) * rad * 0.22, cosR, sinR, cosP, sinP, cosY, sinY, cx, cy);
        const base = verts[vi];
        const avgZ = (base.z + tip.z) * 0.5;
        drawables.push({ kind: "bond", p0: base, p1: tip, z: avgZ, normZ: avgZ / (rad * 1.45), baseA, dbl: false, alt: true });
        drawables.push({ kind: "atom", p: tip, z: tip.z + 2, normZ: tip.z / (rad * 1.45), baseA, warm: bi === 0, small: true });
      });
      // 6 ring carbon atom spheres
      verts.forEach((vp, s) => {
        drawables.push({ kind: "atom", p: vp, z: vp.z + 2, normZ: vp.z / (rad * 1.35), baseA, warm: s === 1 && !rg.alt, small: false });
      });
    });

    // Global painter's sort back-to-front
    drawables.sort((u, v) => u.z - v.z);

    for (const item of drawables) {
      const depth = Math.max(0, Math.min(1, (item.normZ + 1) * 0.5));
      if (item.kind === "bond") {
        const al = (0.20 + depth * 0.48) * item.baseA;
        const lw = (1.5 + depth * 2.1) * scale;
        ctx.strokeStyle = item.alt ? `rgba(${c2}, ${al.toFixed(3)})` : `rgba(${c1}, ${al.toFixed(3)})`;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(item.p0.x, item.p0.y);
        ctx.lineTo(item.p1.x, item.p1.y);
        ctx.stroke();

        // Cylindrical specular ridge on bond stick
        if (depth > 0.35) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${((depth - 0.3) * 0.55 * item.baseA).toFixed(3)})`;
          ctx.lineWidth = lw * 0.34;
          ctx.beginPath();
          ctx.moveTo(item.p0.x, item.p0.y);
          ctx.lineTo(item.p1.x, item.p1.y);
          ctx.stroke();
        }
        // Inner aromatic double-bond line
        if (item.dbl && item.centerP) {
          const ix0 = item.p0.x + (item.centerP.x - item.p0.x) * 0.22;
          const iy0 = item.p0.y + (item.centerP.y - item.p0.y) * 0.22;
          const ix1 = item.p1.x + (item.centerP.x - item.p1.x) * 0.22;
          const iy1 = item.p1.y + (item.centerP.y - item.p1.y) * 0.22;
          ctx.strokeStyle = `rgba(${c3}, ${(al * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(1, lw * 0.58);
          ctx.beginPath();
          ctx.moveTo(ix0 + (ix1 - ix0) * 0.14, iy0 + (iy1 - iy0) * 0.14);
          ctx.lineTo(ix1 - (ix1 - ix0) * 0.14, iy1 - (iy1 - iy0) * 0.14);
          ctx.stroke();
        }
      } else if (item.kind === "atom") {
        const r = ((item.small ? 2.5 : 3.2) + depth * (item.small ? 2.4 : 3.3)) * scale;
        const al = (0.28 + depth * 0.62) * item.baseA;
        const col = item.warm ? "184, 121, 74" : c1;
        ctx.fillStyle = `rgba(${col}, ${al.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(item.p.x, item.p.y, r, 0, Math.PI * 2);
        ctx.fill();
        if (depth > 0.32) {
          ctx.fillStyle = `rgba(255, 255, 255, ${((depth - 0.25) * 0.85 * item.baseA).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(item.p.x - r * 0.3, item.p.y - r * 0.3, r * 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 3D glossy volumetric capsules
    cfg.capsules.forEach((cp, idx) => {
      if (mobile && idx === 0 && cfg.hideFirstOnMobile) return;
      const cx = w * cp.xr + lx * 0.85 + Math.cos(tVal * 0.72 + idx) * 6;
      const cy = h * cp.yr + ly * 0.85 + Math.sin(tVal * 0.8 + idx * 1.3) * 7;
      const len = cp.len * scale, th = cp.th * scale;
      const veil = cfg.veil ? cfg.veil(cx, cy, w, h, mobile) : 1;
      const ca = (mobile ? 0.34 : 0.62) * veil;
      const tiltY = 0.86 + 0.14 * Math.cos(tVal * 0.8 + idx);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(cp.rot + Math.sin(tVal * cp.spd + idx) * 0.16);
      ctx.scale(1, tiltY);

      // Soft ambient drop shadow
      ctx.save();
      ctx.translate(1.5, 3);
      drawPillPath(len, th);
      ctx.fillStyle = `rgba(${c1}, ${(ca * 0.16).toFixed(3)})`;
      ctx.fill();
      ctx.restore();

      // Volumetric cylindrical capsule shading
      const grad = ctx.createLinearGradient(0, -th * 0.5, 0, th * 0.5);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(ca * 0.88).toFixed(3)})`);
      grad.addColorStop(0.35, `rgba(232, 224, 244, ${(ca * 0.82).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${c2}, ${(ca * 0.42).toFixed(3)})`);
      drawPillPath(len, th);
      ctx.fillStyle = grad;
      ctx.fill();

      // Shaded purple half
      ctx.save();
      drawPillPath(len, th);
      ctx.clip();
      const gHalf = ctx.createLinearGradient(0, -th * 0.5, 0, th * 0.5);
      gHalf.addColorStop(0, `rgba(${c3}, ${(ca * 0.48).toFixed(3)})`);
      gHalf.addColorStop(0.45, `rgba(${c1}, ${(ca * 0.68).toFixed(3)})`);
      gHalf.addColorStop(1, `rgba(74, 48, 112, ${(ca * 0.82).toFixed(3)})`);
      ctx.fillStyle = gHalf;
      ctx.fillRect(0, -th * 0.5, len * 0.52, th);
      ctx.restore();

      drawPillPath(len, th);
      ctx.strokeStyle = `rgba(${c1}, ${(ca * 0.68).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Glossy highlight arc along upper capsule rim
      ctx.strokeStyle = `rgba(255, 255, 255, ${(ca * 0.85).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, th * 0.14);
      ctx.beginPath();
      ctx.moveTo(-len * 0.30, -th * 0.24);
      ctx.lineTo(len * 0.28, -th * 0.24);
      ctx.stroke();
      ctx.restore();
    });
  };

  const onVis = () => {
    if (document.visibilityState === "visible" && visible && !raf && !reduced && canvas.isConnected) {
      lastTs = 0;
      raf = requestAnimationFrame(tick);
    }
  };
  document.addEventListener?.("visibilitychange", onVis);

  const cleanup = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    ro?.disconnect?.();
    io?.disconnect?.();
    sec?.removeEventListener?.("pointermove", onMove);
    document.removeEventListener?.("visibilitychange", onVis);
  };

  const tick = ts => {
    if (!canvas.isConnected) return cleanup();
    if (!visible || document.visibilityState === "hidden") {
      raf = 0;
      lastTs = 0;
      return;
    }
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    phase += dt * 0.85;
    mx += (tx - mx) * 0.075;
    my += (ty - my) * 0.075;
    drawFrame(phase);
    raf = requestAnimationFrame(tick);
  };

  drawFrame(phase);
  canvas.classList.add("is-ready");
  if (!reduced) raf = requestAnimationFrame(tick);
}

function initOverviewMolecular(scope = document) {
  mountMolecularCanvas("#overviewMolCanvas", "#overview", scope, {
    phase: 0.35,
    colors: ["106, 76, 147", "124, 92, 176", "139, 108, 184"],
    mobileEdge: false,
    hideFirstOnMobile: false,
    veil: (x, y, w, h, mobile) => mobile
      ? (y < h * 0.48 && x > w * 0.10 && x < w * 0.90 ? 0.38 : 0.78)
      : (x > w * 0.08 && x < w * 0.48 && y > h * 0.22 && y < h * 0.76 ? 0.34 : 0.95),
    rings: [
      { xr: 0.06, yr: 0.22, rad: 34, spd: 0.24, alt: false },
      { xr: 0.33, yr: 0.14, rad: 25, spd: -0.30, alt: true },
      { xr: 0.085, yr: 0.80, rad: 38, spd: -0.22, alt: false },
      { xr: 0.36, yr: 0.88, rad: 23, spd: 0.28, alt: true }
    ],
    capsules: [
      { xr: 0.04, yr: 0.52, len: 28, th: 12, rot: -0.52, spd: 0.48 },
      { xr: 0.22, yr: 0.90, len: 22, th: 10, rot: 0.42, spd: -0.52 },
      { xr: 0.44, yr: 0.24, len: 20, th: 9, rot: -0.35, spd: 0.40 }
    ]
  });
}

function initTestimonialsMolecular(scope = document) {
  mountMolecularCanvas("#testimonialsMolCanvas", "#testimonials", scope, {
    phase: 0.5,
    colors: ["106, 76, 147", "124, 92, 176", "139, 108, 184"],
    mobileEdge: true,
    hideFirstOnMobile: true,
    rings: [
      { xr: 0.095, yr: 0.28, rad: 44, spd: 0.22, alt: false },
      { xr: 0.135, yr: 0.64, rad: 28, spd: -0.28, alt: true },
      { xr: 0.875, yr: 0.26, rad: 48, spd: -0.20, alt: false },
      { xr: 0.845, yr: 0.68, rad: 23, spd: 0.26, alt: true }
    ],
    capsules: [
      { xr: 0.20, yr: 0.46, len: 34, th: 14, rot: -0.52, spd: 0.45 },
      { xr: 0.06, yr: 0.78, len: 24, th: 10, rot: 0.42, spd: -0.55 },
      { xr: 0.78, yr: 0.50, len: 30, th: 13, rot: 0.48, spd: 0.40 }
    ]
  });
}

function initHomeDna(scope = document) {
  const canvas = $("#homeDnaCanvas", scope);
  if (!canvas || canvas.dataset.dnaInit) return;
  const ctx = canvas.getContext?.("2d");
  if (!ctx) return;
  canvas.dataset.dnaInit = "1";
  const stage = canvas.closest(".home-dna-stage");
  const reduced = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  let w = 0, h = 0, dpr = 1, raf = 0, visible = true;
  let mx = 0, my = 0, tx = 0, ty = 0, lastTs = 0, phase = 0.5;

  const resize = () => {
    const r = stage?.getBoundingClientRect?.();
    w = Math.max(320, Math.round(globalThis.innerWidth || r?.width || 1200));
    h = Math.max(640, Math.round((r?.height || 960) + 72));
    dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const onMove = e => {
    tx = (e.clientX / (globalThis.innerWidth || w) - 0.5) * 2;
    ty = (e.clientY / (globalThis.innerHeight || 800) - 0.5) * 2;
  };
  document.addEventListener?.("pointermove", onMove, { passive: true });
  window.addEventListener?.("resize", resize, { passive: true });

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  if (ro && stage) ro.observe(stage);
  const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(entries => {
    visible = !!entries[0]?.isIntersecting;
    if (visible && !raf && !reduced) raf = requestAnimationFrame(tick);
  }, { threshold: 0.01 }) : null;
  if (io && stage) io.observe(stage);

  const spineRight = (t, mobile) => {
    const y = -20 + t * (h + 40);
    const wave = mobile
      ? (0.90 - 0.62 * t + 0.14 * Math.sin(t * Math.PI * 2.3 + 0.25))
      : (0.91 - 0.38 * t + 0.15 * Math.sin(t * Math.PI * 2.2 + 0.45));
    const x = w * wave + mx * (mobile ? 6 : 16) * Math.sin(t * Math.PI) + my * 4 * Math.cos(t * Math.PI);
    return { x, y };
  };

  const spineLeft = (t, mobile) => {
    const y = -20 + t * (h + 40);
    const wave = mobile
      ? (0.14 + 0.64 * t - 0.13 * Math.sin(t * Math.PI * 2.2 + 0.2))
      : (0.15 + 0.48 * t - 0.14 * Math.sin(t * Math.PI * 2.3 + 0.35));
    const x = w * wave - mx * (mobile ? 5 : 14) * Math.sin(t * Math.PI) + my * 4 * Math.cos(t * Math.PI);
    return { x, y };
  };

  const sampleSpine = (pointFn, mobile, t) => {
    const dt = 0.004;
    const pPrev = pointFn(Math.max(0, t - dt), mobile);
    const pNext = pointFn(Math.min(1, t + dt), mobile);
    const p = pointFn(t, mobile);
    const dx = pNext.x - pPrev.x, dy = pNext.y - pPrev.y;
    const len = Math.hypot(dx, dy) || 1;
    const inGreeting = p.y < 215 && p.x < w * 0.52;
    return { x: p.x, y: p.y, nx: -dy / len, ny: dx / len, veil: inGreeting ? 0.48 : 0.94 };
  };

  const drawFrame = currentPhase => {
    ctx.clearRect(0, 0, w, h);
    const mobile = w < 768;
    const samples = Math.min(340, Math.max(150, Math.round(h / 5)));
    const rungs = Math.min(64, Math.max(26, Math.round(h / 30)));
    const turns = Math.max(4.4, h / (mobile ? 210 : 190));
    const baseAmp = mobile ? Math.min(34, Math.max(22, w * 0.08)) : Math.min(50, Math.max(30, w * 0.036));
    const scrollTwist = (globalThis.scrollY || 0) * 0.0042;
    const totalPhase = currentPhase + scrollTwist + mx * 0.25;
    const baseAlpha = mobile ? 0.64 : 0.84;

    drawDnaHelix(ctx, {
      samples,
      rungs,
      turns,
      baseAmp: baseAmp * 0.92,
      totalPhase: -totalPhase * 0.88 + 1.15,
      baseAlpha: baseAlpha * 0.9,
      spineAt: t => sampleSpine(spineLeft, mobile, t)
    });

    drawDnaHelix(ctx, {
      samples,
      rungs,
      turns,
      baseAmp,
      totalPhase,
      baseAlpha,
      spineAt: t => sampleSpine(spineRight, mobile, t)
    });
  };

  const onVis = () => {
    if (document.visibilityState === "visible" && visible && !raf && !reduced && canvas.isConnected) {
      lastTs = 0;
      raf = requestAnimationFrame(tick);
    }
  };
  document.addEventListener?.("visibilitychange", onVis);

  const cleanup = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    ro?.disconnect?.();
    io?.disconnect?.();
    document.removeEventListener?.("pointermove", onMove);
    window.removeEventListener?.("resize", resize);
    document.removeEventListener?.("visibilitychange", onVis);
  };

  const tick = ts => {
    if (!canvas.isConnected) return cleanup();
    if (!visible || document.visibilityState === "hidden") {
      raf = 0;
      lastTs = 0;
      return;
    }
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    phase += dt * 0.88;
    mx += (tx - mx) * 0.075;
    my += (ty - my) * 0.075;
    drawFrame(phase);
    raf = requestAnimationFrame(tick);
  };

  drawFrame(phase);
  canvas.classList.add("is-ready");
  if (!reduced) raf = requestAnimationFrame(tick);
}

function initReactBits(scope = document) {
  initLandingDna(scope);
  initHomeDna(scope);
  initOverviewMolecular(scope);
  initTestimonialsMolecular(scope);
  const g = globalThis.gsap;
  if (!g || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  if (!gsapPluginsReady && globalThis.ScrollTrigger) {
    g.registerPlugin?.(globalThis.ScrollTrigger);
    gsapPluginsReady = true;
  }
  initSmoothScroll();
  initTiltedCards(scope);

  /* 0. AnimatedContent elements */
  $$("[data-ac]", scope).forEach(el => {
    if (el.dataset.acDone) return;
    el.dataset.acDone = "1";
    let opts = {};
    try { opts = JSON.parse(el.dataset.ac || "{}"); } catch (e) { }
    mountAnimatedContent(el, opts);
  });

  /* 0b. 3D floating hero parallax shapes + gentle image scroll depth */
  $$("[data-hero-depth]", scope).forEach(el => {
    if (el.dataset.rbDepthDone) return;
    el.dataset.rbDepthDone = "1";
    const d = Number(el.dataset.heroDepth) || 18;
    const xTo = g.quickTo(el, "x", { duration: 0.7, ease: "power2.out" });
    const yTo = g.quickTo(el, "y", { duration: 0.7, ease: "power2.out" });
    const ryTo = g.quickTo(el, "rotationY", { duration: 0.7, ease: "power2.out" });
    const hero = el.closest(".land-hero");
    hero?.addEventListener?.("pointermove", e => {
      const r = hero.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      xTo(nx * d * 1.4);
      yTo(ny * d);
      ryTo(nx * 14);
    });
    if (globalThis.ScrollTrigger) {
      g.to(el, { y: d * 1.5, rotationZ: d > 0 ? 6 : -6, ease: "none", scrollTrigger: { trigger: ".land-hero", start: "top top", end: "bottom top", scrub: 1 } });
    }
  });
  $$("[data-scroll-3d]", scope).forEach(el => {
    if (el.dataset.rbScrubDone || !globalThis.ScrollTrigger) return;
    el.dataset.rbScrubDone = "1";
    g.fromTo(el, { yPercent: -3, scale: 1.04 }, { yPercent: 3, scale: 1.01, ease: "none", scrollTrigger: { trigger: el.closest(".hero-sage-shape") || el, start: "top 92%", end: "bottom 12%", scrub: 1.1 } });
  });

  /* 1. BlurText with gentle 3D perspective lift: preserve inner tags like <br> and <em> cleanly */
  $$('[data-rb="blur-text"]', scope).forEach(el => {
    if (el.dataset.rbDone) return;
    el.dataset.rbDone = "1";
    const html = el.innerHTML || "";
    if (!html.trim()) return;
    el.innerHTML = html.replace(/(^|>)([^<]+)/g, (_, pre, txt) =>
      pre + txt.split(/(\s+)/).map(tok => (!tok || /^\s+$/.test(tok)) ? tok : `<span class="rb-word">${tok}</span>`).join("")
    );
    const words = $$(".rb-word", el);
    if (words.length) {
      g.fromTo(words, { opacity: 0, filter: "blur(8px)", y: 10, rotationX: 20, transformPerspective: 900 }, { opacity: 1, filter: "blur(0px)", y: 0, rotationX: 0, duration: 0.46, stagger: 0.032, ease: "power3.out", clearProps: "filter,transform" });
    }
  });

  /* 1b. Typewriter greeting (without static cursor bar) */
  $$('[data-rb="typewriter"]', scope).forEach(el => {
    if (el.dataset.rbDone) return;
    el.dataset.rbDone = "1";
    const full = (el.textContent || "").trim();
    if (!full) return;
    el.textContent = "";
    const obj = { n: 0 };
    g.to(obj, {
      n: full.length,
      duration: Math.max(0.55, full.length * 0.055),
      ease: "none",
      onUpdate() { el.textContent = full.slice(0, Math.round(obj.n)); },
      onComplete() { el.textContent = full; }
    });
  });

  /* 2. CountUp metrics */
  $$('[data-rb="count-up"]', scope).forEach(el => {
    if (el.dataset.rbDone) return;
    el.dataset.rbDone = "1";
    const target = Number(el.dataset.val ?? el.textContent) || 0;
    if (target <= 0) { el.textContent = String(target); return; }
    const obj = { v: 0 };
    g.to(obj, { v: target, duration: 0.55, ease: "power2.out", onUpdate() { el.textContent = String(Math.round(obj.v)); } });
  });

  /* 3. AnimatedList stagger */
  $$(".rb-anim-list", scope).forEach(list => {
    if (list.dataset.rbDone) return;
    list.dataset.rbDone = "1";
    const items = $$(".rb-anim-item", list);
    if (items.length) {
      g.fromTo(items, { opacity: 0, y: 12, scale: 0.985 }, { opacity: 1, y: 0, scale: 1, duration: 0.34, stagger: 0.03, ease: "power2.out", clearProps: "transform" });
    }
  });
}

function render() {
  cleanupAnimatedContent();
  document.documentElement.lang = lang;
  document.documentElement.style.setProperty("--scale", easy === "on" && +size < 1.15 ? "1.15" : size);
  document.body.classList.toggle("easy", easy === "on");
  $$("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
  $$("[data-set-lang]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.setLang === lang)));
  const signedIn = !!(session && state);
  document.body.classList.toggle("landing", !signedIn);
  $("#appHeader").hidden = !signedIn;
  $("#appFoot").hidden = !signedIn;
  $("#landNav").hidden = signedIn;
  const whoWrap = $("#whoWrap"); if (whoWrap) whoWrap.hidden = !signedIn;
  const headAlerts = $("#headAlerts"), headAvatar = $("#headAvatar"), phDock = $("#phDock");
  if ($("#signOut")) { $("#signOut").hidden = !signedIn; $("#signOut").title = t("Sign out"); $("#signOut").setAttribute("aria-label", t("Sign out")); }
  if (!signedIn) {
    pillCache.delete("main-tabs");
    if ($("#whoBtn")) $("#whoBtn").textContent = "";
    if ($("#whoPop")) $("#whoPop").innerHTML = "";
    if (headAlerts) headAlerts.hidden = true;
    if (headAvatar) headAvatar.hidden = true;
    if (phDock) { phDock.hidden = true; phDock.innerHTML = ""; }
    $("#tabs").innerHTML = "";
    $("#view").className = "";
    $("#view").innerHTML = landingView();
    if (lastRoute !== "landing") { lastRoute = "landing"; if ((globalThis.scrollY || 0) > 80) window.scrollTo?.(0, 0); }
    initReactBits($("#view"));
    syncAllPillGliders(true);
    if ($("#loginForm", dlg) || $("#codeLoginForm", dlg) || $("#signupForm", dlg)) {
      if (dlg.open) openDialog(authMarkup());
    }
    if (pendingShare && !dlg.open) openAuthModal("login");
    return;
  }
  $("#view").className = "wrap";
  if (personFilter !== "all" && !peopleList().some(p => p.toLowerCase() === personFilter.toLowerCase())) personFilter = "all";
  if (place !== "all" && place !== "attn" && place >= places().length) place = 0;
  const v = current(), n = issues().length;
  const curMember = me();
  if (headAlerts) {
    headAlerts.hidden = false;
    headAlerts.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span>${n}</span>`;
    headAlerts.setAttribute("aria-label", `${n} ${t("flagged")}`);
    headAlerts.dataset.hasIssues = n ? "1" : "0";
  }
  if (headAvatar) {
    headAvatar.hidden = false;
    headAvatar.textContent = (curMember.name?.[0] || "M").toUpperCase();
    headAvatar.title = `${curMember.name} • ${t("Settings")}`;
  }
  if (phDock) {
    phDock.hidden = false;
    const scanBtn = canEdit()
      ? `<button type="button" class="ph-dock-side" data-act="addScan" title="${t("Scan barcode")}" aria-label="${t("Scan barcode")}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg></button>`
      : `<a href="#info" class="ph-dock-side" aria-label="${t("Info")}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></a>`;
    const dockLinks = TABS.map(([k, l]) => `<a href="#${k}" data-tab="${k}" ${k === v ? 'aria-current="page"' : ""} title="${t(l)}" aria-label="${t(l)}">${tabArt(k)}</a>`).join("");
    phDock.innerHTML = `${scanBtn}<div class="ph-dock-capsule">${dockLinks}</div>`;
  }
  if ($("#whoBtn")) $("#whoBtn").textContent = `${curMember.name}${curMember.role === "view" ? ` (${t("View only")})` : ""}`;
  if ($("#whoPop")) $("#whoPop").innerHTML = state.members.map(m => `<button type="button" data-who-id="${m.id}" aria-current="${m.id === curMember.id}">${esc(m.name)}${m.role === "view" ? ` (${t("View only")})` : ""}</button>`).join("");
  const tabsEl = $("#tabs");
  const curLinks = $$("a[data-tab]", tabsEl);
  if (curLinks.length !== TABS.length || tabsEl.dataset.lang !== lang) {
    tabsEl.dataset.lang = lang;
    tabsEl.innerHTML = TABS.map(([k, l]) => `<a href="#${k}" data-tab="${k}" ${k === v ? 'aria-current="page"' : ""}>${tabArt(k)}<span>${t(l)}</span>${k === "cabinet" && n ? ` <span class="count" aria-label="${n} ${t("flagged")}">${n}</span>` : ""}</a>`).join("");
  } else {
    curLinks.forEach(a => {
      if (a.dataset.tab === v) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
      if (a.dataset.tab === "cabinet") {
        let cnt = $(".count", a);
        if (n) {
          if (!cnt) { a.appendChild(document.createTextNode(" ")); cnt = document.createElement("span"); cnt.className = "count"; a.appendChild(cnt); }
          cnt.textContent = String(n);
          cnt.setAttribute("aria-label", `${n} ${t("flagged")}`);
        } else if (cnt) {
          if (cnt.previousSibling?.nodeType === 3) cnt.previousSibling.remove();
          cnt.remove();
        }
      }
    });
  }
  const prevTab = lastRoute;
  $("#view").innerHTML = views[v]();
  if (lastRoute !== v) {
    const had = lastRoute !== "" && lastRoute !== "landing";
    const order = TABS.map(([k]) => k);
    const prevIdx = order.indexOf(prevTab), nextIdx = order.indexOf(v);
    lastRoute = v;
    if (had && (globalThis.scrollY || 0) > 80) {
      if (lenisInst?.scrollTo) lenisInst.scrollTo(0, { immediate: true });
      else window.scrollTo?.(0, 0);
    }
    if (had && prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) swipeStageEl($("#view"), nextIdx > prevIdx ? 1 : -1, 46);
  }
  initReactBits($("#view"));
  syncAllPillGliders(true);
  swing = false;
}

/* ---------- dialogs ---------- */
const dlg = $("#dlg");
function openDialog(html) {
  const keep = toastEl.parentNode === dlg;
  dlg.innerHTML = `<div class="sheet">${html}</div>`;
  if (keep) dlg.appendChild(toastEl);
  if (!dlg.open) dlg.showModal();
  syncPillContainer($(".auth-tabs", dlg), '[aria-pressed="true"]', "auth-tabs", true);
  if ($(".auth-tabs", dlg) && lastAuthMode !== authMode) {
    const authOrder = ["login", "code", "signup"];
    const dIdx = authOrder.indexOf(authMode) - authOrder.indexOf(lastAuthMode);
    lastAuthMode = authMode;
    swipeStageEl($(".auth-form", dlg), dIdx >= 0 ? 1 : -1, 22);
  } else {
    lastAuthMode = authMode;
  }
}
dlg.addEventListener("close", () => { stopBarcodeScanner(); window.speechSynthesis?.cancel(); speakingBtn = null; openId = null; showSeniorTools = false; document.body.appendChild(toastEl); });

function holes(m, cap) {
  const set = new Set((Array.isArray(m.holes) ? m.holes : []).filter(i => Number.isInteger(i) && i < cap));
  for (let i = cap - 1; i >= 0 && cap - set.size > m.qty; i--) set.add(i);
  for (const i of [...set]) { if (cap - set.size >= m.qty) break; set.delete(i); }
  return set;
}

function showMed(id, back = false, flipped = false) {
  const m = byId(id); if (!m) return dlg.close();
  openId = id;
  const r = ref(m), rt = refText(r), cap = capOf(m), usable = canEdit() && !isExpired(m), pills = (m.form === "Tablet" || m.form === "Capsule") && cap <= 30;
  const empty = pills ? holes(m, cap) : null;
  const op = openStatus(m);
  const storWarn = storageIssue(m);
  const needsOpenTrack = r?.openDays || ["Drops", "Syrup", "Ointment"].includes(m.form);

  if (easy === "on" && !back) {
    const safe = !isExpired(m);
    openDialog(`<div class="easy-card">
      <h1>${esc(m.name)} <span class="muted">${esc(m.strength)}</span></h1>
      <div class="banner ${safe ? "" : "bad"}"><strong>${safe ? t("Safe to use") : t("Do not use")}</strong> — ${isBoxExpired(m) ? `${t("Expired")} (${fmtExp(m)})` : op?.expiredByOpen ? `${t("Opened expired")} (${openedRatioNote(op)})` : `${t("Exp")}: ${fmtExp(m)}`}</div>
      <div class="where">${placeArt(m.location)}<div><small>${t("Stored in")}</small>${esc(placeLabel(m.location))}</div></div>
      ${rt ? `<p><strong>${t("Uses")}:</strong> ${esc(rt.uses)}</p>` : ""}
      <button class="btn easy-big-btn" data-act="read" data-id="${id}">${t("Read aloud")}</button>
      <button class="btn quiet easy-big-btn" data-act="flip" data-id="${id}">${t("Uses and warnings")}</button>
      ${usable && m.qty > 0 ? `<button class="btn quiet easy-big-btn" data-act="use" data-id="${id}">${t("Take 1 out")} (${m.qty} ${esc(unitLabel(m.unit))})</button>` : ""}
      <div class="row between"><button class="btn quiet sm" data-act="toggleSeniorTools">${t("Caregiver options")}</button><button class="btn quiet" data-act="close">${t("Close")}</button></div>
      ${showSeniorTools ? `<div class="row"><button class="btn quiet sm" data-act="edit" data-id="${id}" ${lock()}>${t("Edit")}</button><button class="btn danger sm" data-act="del" data-id="${id}" ${lock()}>${t("Delete")}</button></div>` : ""}
    </div>`);
    if (dlg.contains(document.activeElement) === false) $('[data-act="close"]', dlg)?.focus();
    return;
  }

  const openSection = needsOpenTrack
    ? (op
      ? `<div class="banner ${op.expiredByOpen ? "bad" : op.soonByOpen ? "warn" : "info"}">${lang === "hi"
        ? `${op.daysAgo} दिन पहले खोली गई (${esc(m.opened)})। खोलने के ${op.limit} दिन के अंदर इस्तेमाल करें — ${op.expiredByOpen ? "अब इस्तेमाल न करें।" : `${op.left} दिन बाकी हैं।`}`
        : `Opened ${op.daysAgo} day(s) ago (on ${esc(m.opened)}). Use within ${op.limit} days — ${op.expiredByOpen ? "discard now." : `${op.left} day(s) left.`}`}</div>`
      : (canEdit() ? `<p><button class="btn quiet sm" data-act="markOpened" data-id="${id}">${t("Mark as opened today")}</button></p>` : ""))
    : "";

  const front = `<div class="where">${placeArt(m.location)}<div><small>${t("Stored in")}</small>${esc(placeLabel(m.location))}</div></div>
    ${storWarn ? `<div class="banner warn"><strong>${t("Storage check")}:</strong> ${esc(storWarn)}</div>` : ""}
    ${openSection}
    ${m.photo ? `<p><img src="${esc(m.photo)}" alt="Photo of ${esc(m.name)}" style="max-width:100%;max-height:12rem;border-radius:12px"></p>` : ""}
    ${isExpired(m) ? `<div class="banner bad">${t("This pack is expired — do not use it.")}</div>` : ""}
    ${pills ? `<p><strong>${m.qty} ${esc(unitLabel(m.unit))}</strong> &mdash; ${usable ? t("Tap a tablet when you take one out of the strip.") : ""}</p>
      <div class="blister ${m.form === "Capsule" ? "caps" : ""}">${Array.from({ length: cap }, (_, i) => `<button class="pocket ${empty.has(i) ? "gone" : ""}" data-pop="${i}" aria-label="${empty.has(i) ? "Empty" : "Take out one"}" ${usable && !empty.has(i) ? "" : "disabled"}></button>`).join("")}</div>`
      : `<div class="row">${packArt(m)}<p><strong>${m.qty} ${esc(unitLabel(m.unit))}</strong></p><button class="btn sm" data-act="use" data-id="${id}" ${usable && m.qty > 0 ? "" : "disabled"}>${t("Used 1")}</button></div>`}
    <p class="muted">${t("Exp")} ${fmtExp(m)}. ${t("For")}: ${esc(m.forWhom ? personLabel(m.forWhom) : t("not set"))}.${m.rx ? " " + t("Prescription") + "." : ""}${m.notes ? ` ${t("Note")}: ` + esc(m.notes) : ""}</p>
    ${canEdit() ? `<h3>${t("Move to")}</h3><div class="chips">${places().filter(l => l !== m.location).map(l => `<button class="btn quiet sm" data-move="${places().indexOf(l)}">${esc(placeLabel(l))}</button>`).join("")}</div>` : ""}`;

  const about = rt ? `<h3>${t("Uses")}</h3><p>${esc(rt.uses)}</p><h3>${t("Warnings")}</h3><ul>${rt.warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
      <div class="banner info"><strong>${t("Storage guide")}:</strong> ${esc(rt.storageNote)}</div>
      <p class="muted">${t("Source")}: <a href="${esc(rt.url)}" target="_blank" rel="noopener">${esc(rt.source)}, ${esc(rt.name)}</a>. ${esc(rt.revised)}. ${t("Not reviewed by a pharmacist.")}</p>`
    : `<p>${lang === "hi"
      ? "इस दवा के लिए अभी जाँची हुई जानकारी नहीं है। पैक का पर्चा पढ़ें या केमिस्ट से पूछें।"
      : "There is no checked information for this medicine yet. Read the leaflet in the pack or ask a pharmacist."}</p>`;

  openDialog(`<div class="row between" style="margin-bottom:.35rem"><h1>${esc(m.name)} <span class="muted">${esc(m.strength)}</span></h1><button class="btn quiet sm" data-act="close">${t("Close")}</button></div>
    <div class="row between" style="margin-bottom:.45rem"><div class="row">${tags(m)}</div><div class="seg seg-sm" role="group" aria-label="Language"><button type="button" data-set-lang="en" aria-pressed="${lang === "en"}">EN</button><button type="button" data-set-lang="hi" aria-pressed="${lang === "hi"}">हिन्दी</button></div></div>
    <div class="row" style="margin-top:.55rem"><button class="btn sm" data-act="flip" data-id="${id}" data-back="${back ? 1 : ""}">${t(back ? "Back to the pack" : "Uses and warnings")}</button><button class="btn quiet sm" data-act="read" data-id="${id}">${t("Read aloud")}</button></div>
    <div class="${flipped ? "flip" : ""}">${back ? about : front}</div>
    <div class="row" style="margin-top:1.2rem;padding-top:.85rem;border-top:1px solid var(--line)"><button class="btn quiet sm" data-act="edit" data-id="${id}" ${lock()}>${t("Edit")}</button><button class="btn danger sm" data-act="del" data-id="${id}" ${lock()}>${t("Delete")}</button></div>`);
  if (dlg.contains(document.activeElement) === false) $('[data-act="close"]', dlg)?.focus();
}

function takeOne(id, index, openModal = true) {
  const m = byId(id);
  if (!m || !canEdit() || isExpired(m) || m.qty <= 0) return;
  commit(`used 1 of ${m.name}`, () => {
    const cap = capOf(m);
    if (cap <= 30) { const e = holes(m, cap); if (index !== undefined) e.add(index); m.holes = [...e]; }
    m.pack = cap; m.qty -= 1;
  }, lang === "hi" ? `1 निकाली गई। ${m.qty - 1} बाकी हैं।` : `Took out 1. ${m.qty - 1} left.`);
  if (openModal) showMed(id);
}
function move(id, loc) {
  const m = byId(id);
  if (!m || !canEdit() || m.location === loc) return;
  commit(`moved ${m.name} to ${loc}`, () => m.location = loc, lang === "hi" ? `${m.name} को ${placeLabel(loc)} में रखा गया` : `${m.name} moved to ${loc}`);
  beep(300, 520);
}
function dispose(id) {
  const m = byId(id);
  if (!m || !canEdit() || !isExpired(m)) return;
  commit(`set aside expired ${m.name} for disposal`, () => {
    state.disposal.unshift({ id: m.id, name: m.name, strength: m.strength, location: m.location, at: Date.now() });
    state.meds = state.meds.filter(x => x.id !== id);
  }, lang === "hi" ? `${m.name} खराब दवा बैग में रखी गई।` : `${m.name} moved to Disposal bag.`);
  beep(420, 120, .22);
}

/* ---------- Add storage place dialog ---------- */
function showAddPlaceModal() {
  if (!canEdit()) return;
  openDialog(`<div class="row between" style="margin-bottom:.65rem">
      <h2>${t("Add place")}</h2>
      <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
    </div>
    <p class="muted" style="margin-bottom:.85rem">${t("Add a room, drawer, shelf, or bag where household medicines are kept.")}</p>
    <form id="addPlaceModal" class="form">
      <label class="full">${t("Storage place name")}<input name="place" placeholder="${t("e.g. Pooja room shelf")}" required maxlength="40"></label>
      <label class="full">${t("Room condition")}${customSelect({ name: "kind", value: "dry", options: Object.entries(kindLabels).map(([k, lbl]) => [k, t(lbl)]) })}</label>
      <div class="row between full" style="margin-top:.5rem">
        <button type="button" class="btn quiet" data-act="close">${t("Cancel")}</button>
        <button class="btn">${t("Add place")}</button>
      </div>
    </form>`);
  $("input[name=place]", dlg)?.focus();
}

/* ---------- Add / Edit form with presets, dup check, photo scan ---------- */
function checkDupWarning(refKey, editingId) {
  const box = $("#dupWarn");
  if (!box) return;
  if (!refKey) { box.innerHTML = ""; return; }
  const existing = state.meds.filter(m => m.ref === refKey && m.id !== editingId && m.qty > 0 && !isExpired(m));
  if (!existing.length) { box.innerHTML = ""; return; }
  const rt = refText(REFERENCES[refKey]);
  box.innerHTML = `<div class="banner warn"><strong>${lang === "hi" ? "घर में पहले से है:" : "Already at home:"}</strong> ${existing.map(m => `${esc(m.name)} (${esc(placeLabel(m.location))}, ${m.qty} ${esc(unitLabel(m.unit))})`).join(", ")} ${lang === "hi" ? `में भी ${esc(rt.name)} है।` : `also contain(s) ${esc(rt.name)}.`}</div>`;
}

function showForm(id, prefillRef = "", prefillLoc = "", prefillName = "", prefillNote = "") {
  stopBarcodeScanner();
  openId = null;
  const all = places(), here = prefillLoc || (current() === "cabinet" && place !== "all" ? all[place] : all[0]);
  const m = byId(id) || { name: prefillName || "", ref: prefillRef || "", barcode: "", strength: "", form: "Tablet", qty: 10, unit: "tablets", low: 4, expiry: "", opened: "", location: here || "Cabinet", rx: false, forWhom: personFilter !== "all" ? personFilter : "Everyone", notes: prefillNote || "", photo: "" };
  const opt = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(l)}</option>`).join("");
  const datalist = `<datalist id="presetList">${PRESETS.map(p => `<option value="${esc(p.name)}">${esc(refText(REFERENCES[p.ref])?.name || "")}</option>`).join("")}</datalist>`;

  openDialog(`<div class="row between" style="margin-bottom:.75rem"><h1 style="margin:0">${id ? t("Edit") : t("Add medicine")}</h1><button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button></div>
    <form id="medForm" class="form" data-id="${id || ""}">
    ${!id ? `<div class="full chips" aria-label="Quick presets"><span class="muted" style="width:100%;font-size:.88rem">${t("Quick fill common packs:")}</span>${PRESETS.slice(0, 6).map(p => `<button type="button" class="btn quiet sm" data-preset="${esc(p.name)}">${esc(p.name)}</button>`).join("")}</div>` : ""}
    ${!id ? `<div class="full barcode-bar">
      <label>${t("Barcode / QR (optional)")}<input name="barcode" maxlength="180" placeholder="8901148000650" value="${esc(m.barcode || "")}" autocomplete="off"></label>
      <div class="barcode-actions">
        <button type="button" class="btn quiet sm" id="scanBarcodeBtn">${t("Scan barcode")}</button>
        <button type="button" class="btn quiet sm" id="scanFileBtn">${t("Scan image / QR")}</button>
        <button type="button" class="btn quiet sm" id="lookupBarcodeBtn">${t("Look up")}</button>
        <input type="file" id="barcodeFile" accept="image/*" hidden>
      </div>
      <div id="camWrap" class="cam-viewfinder" style="display:none;flex-basis:100%"><video id="camVideo" playsinline muted></video><div class="scan-laser" aria-hidden="true"></div><span class="cam-hint">${t("Point camera at box barcode")}</span></div>
      <div id="barcodeStatus" class="muted" style="flex-basis:100%;font-size:.85rem"></div>
    </div>` : `<input type="hidden" name="barcode" value="${esc(m.barcode || "")}">`}
    <label class="full">${t("Name on the pack")}<input name="name" list="presetList" required maxlength="60" value="${esc(m.name)}" autocomplete="off"></label>
    ${datalist}
    <label class="full">${t("Salt printed on the pack")}${customSelect({ name: "ref", value: m.ref, options: [["", t("Not listed, or a combination")], ...Object.entries(REFERENCES).map(([k, r]) => [k, refText(r).name])] })}</label>
    <div id="dupWarn" class="full"></div>
    <label>${t("Strength")}<input name="strength" maxlength="30" placeholder="500 mg" value="${esc(m.strength)}"></label>
    <label>${t("Form")}${customSelect({ name: "form", value: m.form, options: ["Tablet", "Capsule", "Syrup", "Sachet", "Drops", "Ointment", "Other"].map(f => [f, formLabel(f)]) })}</label>
    <label>${t("Quantity")}<input name="qty" type="number" min="0" required value="${m.qty}"></label>
    <label>${t("Counted in")}<input name="unit" required maxlength="20" value="${esc(m.unit)}"></label>
    <label>${t("Tell me when it drops to")}<input name="low" type="number" min="0" required value="${m.low}"></label>
    <label>${t("Expiry month")}<input name="expiry" type="month" required pattern="\\d{4}-\\d{2}" placeholder="YYYY-MM" value="${esc(m.expiry)}">
      <span class="chips" style="margin-top:.25rem"><button type="button" class="btn quiet sm" data-exp-add="6">+6m</button><button type="button" class="btn quiet sm" data-exp-add="12">+1y</button><button type="button" class="btn quiet sm" data-exp-add="24">+2y</button></span>
    </label>
    <label>${t("Stored in")}${customSelect({ name: "location", value: m.location, options: places().map(l => [l, placeLabel(l)]) })}</label>
    <label>${t("For")}<input name="forWhom" maxlength="30" value="${esc(m.forWhom)}"></label>
    <label class="full">${t("Opened on (optional, for drops / syrups / tubes)")}
      <span class="row"><input name="opened" type="date" max="${localToday()}" value="${esc(m.opened || "")}"><button type="button" class="btn quiet sm" data-open-today="1">${t("Today")}</button></span>
    </label>
    <label class="full check"><input name="rx" type="checkbox" ${m.rx ? "checked" : ""}>${t("Prescription medicine (often marked Rx or with a red line)")}</label>
    <div class="full scan-box">
      <label style="flex:1 1 14rem">${t("Photo of the pack (for identification & strip check)")}<input name="photo" type="file" accept="image/*" capture="environment"></label>
      <input type="hidden" name="removePhoto" value="">
      <img id="scanPrev" class="scan-preview" src="${esc(m.photo || "")}" alt="" style="${m.photo ? "" : "display:none"}">
      ${m.photo ? `<button type="button" class="btn danger sm" id="rmPhotoBtn">${t("Remove photo")}</button>` : ""}
      <div id="scanStatus" class="muted" style="width:100%;font-size:.88rem"></div>
    </div>
    <label class="full">${t("Note")}<textarea name="notes" rows="2" maxlength="200">${esc(m.notes)}</textarea></label>
    <div class="full row between"><button type="button" class="btn quiet" data-act="close">${t("Cancel")}</button><button class="btn">${t("Save")}</button></div></form>`);

  const form = $("#medForm", dlg);
  checkDupWarning(form.ref.value, id || 0);
  form.ref.addEventListener("change", () => checkDupWarning(form.ref.value, id || 0));
  if (!id) {
    form.name.addEventListener("input", () => {
      const val = form.name.value.trim();
      const p = PRESETS.find(x => x.name.toLowerCase() === val.toLowerCase());
      if (p) return applyPreset(form, p, 0);
      if (val.length >= 3 && !form.ref.value) {
        const b = typeof resolveBrandEntry === "function" ? resolveBrandEntry(val) : null;
        if (b?.ref) setField(form, "ref", b.ref);
      }
    });
    const scanBtn = $("#scanBarcodeBtn", form);
    const scanFileBtn = $("#scanFileBtn", form);
    const barcodeFile = $("#barcodeFile", form);
    const lookupBtn = $("#lookupBarcodeBtn", form);
    if (scanBtn) scanBtn.onclick = () => (barcodeStream ? stopBarcodeScanner(form) : startBarcodeScanner(form, 0));
    if (scanFileBtn && barcodeFile) scanFileBtn.onclick = () => barcodeFile.click();
    if (barcodeFile) {
      barcodeFile.addEventListener("change", async () => {
        const bf = barcodeFile.files?.[0];
        if (!bf) return;
        const st = $("#barcodeStatus", form);
        if (st) st.textContent = "Decoding barcode, QR, or pack text...";
        const raw = await detectBarcodeFromFile(bf);
        if (raw) {
          barcodeFile.value = "";
          beep(760, 980, .08);
          await applyBarcodeLookup(form, raw, 0);
          return;
        }
        const ocrRes = await scanImageTextFallback(bf, form, 0, st);
        barcodeFile.value = "";
        if (!ocrRes && st) {
          st.textContent = "No barcode or readable medicine text detected. Try a brighter, close-up photo or type the pack name.";
        }
      });
    }
    if (lookupBtn) lookupBtn.onclick = () => applyBarcodeLookup(form, form.barcode.value, 0);
    form.barcode?.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); applyBarcodeLookup(form, form.barcode.value, 0); } });
  }
  const rmBtn = $("#rmPhotoBtn", form);
  if (rmBtn) rmBtn.onclick = () => { form.removePhoto.value = "1"; $("#scanPrev", form).style.display = "none"; rmBtn.remove(); };
  form.photo.addEventListener("change", async () => {
    const f = form.photo.files?.[0];
    if (!f) return;
    form.removePhoto.value = "";
    try {
      const fullDecode = detectBarcodeFromFile(f);
      const dataUrl = await shrink(f);
      const img = $("#scanPrev", form);
      img.src = dataUrl; img.style.display = "block";
      const decoded = await fullDecode;
      if (decoded && form.barcode) await applyBarcodeLookup(form, decoded, id || 0);
      await tryStripScan(img, form, id || 0);
    } catch (e) { /* ignore preview error */ }
  });
}

function applyPreset(form, p, editingId) {
  setField(form, "name", p.name);
  setField(form, "ref", p.ref);
  setField(form, "strength", p.strength);
  setField(form, "form", p.form);
  setField(form, "qty", p.qty);
  setField(form, "unit", p.unit);
  setField(form, "low", p.low);
  form.rx.checked = p.rx;
  checkDupWarning(p.ref, editingId);
}

let barcodeStream = null, barcodeRaf = 0, barcodeZxing = null;
function stopBarcodeScanner(formEl) {
  globalThis.cancelAnimationFrame?.(barcodeRaf); barcodeRaf = 0;
  if (barcodeZxing) { try { barcodeZxing.reset(); } catch (e) { } barcodeZxing = null; }
  if (barcodeStream) {
    barcodeStream.getTracks().forEach(tr => tr.stop());
    barcodeStream = null;
  }
  const root = formEl || dlg;
  const wrap = $("#camWrap", root);
  if (wrap) wrap.style.display = "none";
  const btn = $("#scanBarcodeBtn", root);
  if (btn) btn.textContent = t("Scan barcode");
}

function parseGs1Barcode(raw) {
  const clean = String(raw || "").trim();
  const norm = clean.replace(/[\x1d()]/g, "");
  let gtin = clean.replace(/\D/g, "");
  let expiry = "";
  const gtinM = norm.match(/^01(\d{14})/);
  if (gtinM) gtin = gtinM[1];
  const tail = gtinM ? norm.slice(gtinM[0].length) : norm;
  const expParen = clean.match(/\(17\)(\d{2})(0[1-9]|1[0-2])(\d{2})/);
  const expTail = gtinM ? tail.match(/^17(\d{2})(0[1-9]|1[0-2])(\d{2})/) : null;
  const expPlain = norm.match(/(?:^|\D)17(\d{2})(0[1-9]|1[0-2])(\d{2})/);
  const em = expParen || expTail || expPlain;
  if (em) expiry = `20${em[1]}-${em[2]}`;
  const digits = gtin.length >= 14 && gtin.startsWith("0") ? gtin.slice(1) : gtin;
  return { raw: clean, digits: digits || clean, gtin, expiry };
}

function mapFdaDosageForm(rawForm) {
  const s = String(rawForm || "").toLowerCase();
  if (/tablet/.test(s)) return ["Tablet", "tablets"];
  if (/capsule/.test(s)) return ["Capsule", "capsules"];
  if (/syrup|solution|suspension|liquid|elixir/.test(s)) return ["Syrup", "bottle"];
  if (/drop|ophthalmic|otic/.test(s)) return ["Drops", "bottle"];
  if (/ointment|cream|gel|lotion/.test(s)) return ["Ointment", "tube"];
  if (/powder|granule|sachet/.test(s)) return ["Sachet", "sachets"];
  return ["Other", "packs"];
}

function findLocalRef(text) {
  const s = String(text || "").trim().toLowerCase();
  if (!s) return "";
  const brand = typeof resolveBrandEntry === "function" ? resolveBrandEntry(s) : null;
  if (brand?.ref && Object.hasOwn(REFERENCES, brand.ref)) return brand.ref;
  if (s.includes("acetaminophen") || s.includes("paracetamol")) return "paracetamol";
  for (const [k, r] of Object.entries(REFERENCES)) {
    if (s.includes(k) || s.includes(String(r.name || "").toLowerCase())) return k;
  }
  return "";
}

function parseQrTextPayload(raw) {
  const clean = String(raw || "").trim();
  if (!clean) return { expiry: "", hit: null };
  // JSON QR payloads e.g. {"name":"Azithral 500","expiry":"2028-03"}
  if (clean.startsWith("{") && clean.endsWith("}")) {
    try {
      const obj = JSON.parse(clean);
      if (obj && typeof obj === "object" && obj.name) {
        const refKey = findLocalRef(obj.salt || obj.ref || obj.name);
        return {
          expiry: /^\d{4}-(0[1-9]|1[0-2])$/.test(obj.expiry || "") ? obj.expiry : "",
          hit: {
            name: String(obj.name).slice(0, 60),
            ref: refKey || "",
            strength: String(obj.strength || ""),
            form: obj.form || "Tablet",
            qty: Number(obj.qty) || 10,
            unit: obj.unit || "tablets",
            low: Number(obj.low) || 4,
            rx: !!obj.rx,
            notes: obj.notes ? String(obj.notes) : ""
          }
        };
      }
    } catch (e) { }
  }
  const expText = clean.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])\b/) || clean.match(/\b(0[1-9]|1[0-2])[-/](20\d{2})\b/);
  const expiry = expText ? (expText[1].length === 4 ? `${expText[1]}-${expText[2]}` : `${expText[2]}-${expText[1]}`) : "";
  if (!/[a-z]/i.test(clean)) return { expiry, hit: null };
  const normalized = clean.replace(/^https?:\/\/[^/]+/i, " ").replace(/[-_/+?&=]+/g, " ");
  const presetHit = PRESETS.find(p => normalized.toLowerCase().includes(p.name.toLowerCase()));
  if (presetHit) return { expiry, hit: { ...presetHit } };
  const brandPair = Object.entries(BRAND_SALTS).find(([k]) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(normalized));
  const brandHit = brandPair ? { brand: toTitleCase(brandPair[0]), ...brandPair[1] } : (typeof resolveBrandEntry === "function" ? resolveBrandEntry(normalized) : null);
  const strengthM = normalized.match(/\b(\d+(?:\.\d+)?\s?(?:mg|ml|mcg|g|%))\b/i);
  if (brandHit) {
    return {
      expiry,
      hit: {
        name: brandHit.brand,
        ref: brandHit.ref || findLocalRef(brandHit.salt),
        strength: strengthM ? strengthM[1] : "",
        form: "Tablet",
        qty: 10,
        unit: "tablets",
        low: 4,
        rx: false,
        notes: `Salt: ${brandHit.label || toTitleCase(brandHit.salt)}`
      }
    };
  }
  const localRef = findLocalRef(normalized);
  if (localRef) {
    const r = REFERENCES[localRef];
    return {
      expiry,
      hit: {
        name: r.name.split(" (")[0],
        ref: localRef,
        strength: strengthM ? strengthM[1] : "",
        form: "Tablet",
        qty: 10,
        unit: "tablets",
        low: 4,
        rx: false
      }
    };
  }
  return { expiry, hit: null };
}

function gs1Region(digits) {
  const d = String(digits || "").replace(/\D/g, "");
  if (d.length < 12) return "";
  if (d.startsWith("890")) return "India";
  const p2 = Number(d.slice(0, 2));
  if (p2 >= 0 && p2 <= 13) return "US / Canada";
  if (p2 >= 30 && p2 <= 37) return "France";
  if (p2 >= 40 && p2 <= 44) return "Germany";
  if (p2 === 45 || p2 === 49) return "Japan";
  if (p2 === 50) return "UK";
  if (d.startsWith("69")) return "China";
  return "";
}
function parseExternalProductHit(pName, prodBrand = "", qtyHint = "", rx = false) {
  const cleanName = String(pName || "").trim();
  if (!cleanName) return null;
  const combined = `${cleanName} ${prodBrand || ""} ${qtyHint || ""}`.trim();
  const brandHit = typeof resolveBrandEntry === "function" ? resolveBrandEntry(cleanName) || resolveBrandEntry(prodBrand) : null;
  const refKey = findLocalRef(cleanName) || brandHit?.ref || findLocalRef(prodBrand || "") || "";
  const [form, unit] = mapFdaDosageForm(combined);
  const strengthM = combined.match(/\b(\d+(?:\.\d+)?\s?(?:mg|ml|mcg|iu|gm?|%))\b/i);
  const cntM = combined.match(/\b(\d{1,2})\s*(?:tablets?|tabs?|capsules?|caps?|sachets?|strips?|pcs?|'?s)\b/i);
  const isSingle = form === "Syrup" || form === "Drops" || form === "Ointment";
  return {
    name: cleanName.slice(0, 60),
    ref: refKey,
    strength: strengthM ? strengthM[1] : "",
    form,
    qty: cntM ? Math.max(1, Number(cntM[1])) : (isSingle ? 1 : 10),
    unit,
    low: isSingle ? 1 : 4,
    rx: !!rx,
    notes: brandHit?.label ? `Salt: ${brandHit.label}` : (prodBrand ? `Brand: ${String(prodBrand).slice(0, 40)}` : "")
  };
}
async function lookupBarcode(rawCode) {
  const parsed = parseGs1Barcode(rawCode);
  const qr = parseQrTextPayload(rawCode);
  const expiry = parsed.expiry || qr.expiry || "";
  const keys = [...new Set([
    parsed.raw,
    parsed.digits,
    parsed.gtin,
    parsed.digits.replace(/^0+/, ""),
    parsed.digits.length === 12 ? "0" + parsed.digits : ""
  ].filter(Boolean))];
  const savedMap = state?.barcodeMap || {};
  for (const k of keys) {
    if (savedMap[k]) return { source: "Household memory", ...parsed, expiry, hit: savedMap[k] };
  }
  const demoMap = typeof DEMO_BARCODES !== "undefined" ? DEMO_BARCODES : {};
  for (const k of keys) {
    if (demoMap[k]) return { source: "Pack database", ...parsed, expiry, hit: demoMap[k] };
  }
  if (qr.hit) {
    return { source: "QR code data", ...parsed, expiry, hit: qr.hit };
  }
  const isNumericBarcode = /^01\d{14}/.test(parsed.raw.replace(/[\x1d()]/g, "")) || !/[a-z]/i.test(parsed.raw);
  const upcDigits = isNumericBarcode ? parsed.digits.replace(/\D/g, "") : "";
  if (upcDigits.length >= 8) {
    if (firebaseConfigured()) {
      try {
        const fb = await ensureFirebase();
        if (fb) {
          for (const k of keys.filter(x => /^\d{8,14}$/.test(x))) {
            const snap = await fb.getDoc(fb.doc(fb.db, "barcodes", k));
            if (snap.exists() && snap.data()?.name) {
              const bd = snap.data();
              return { source: "Global MediShelf community", ...parsed, expiry, hit: { name: bd.name, ref: bd.ref || "", strength: bd.strength || "", form: bd.form || "Tablet", qty: bd.qty || 10, unit: bd.unit || "tablets", low: bd.low ?? 4, rx: !!bd.rx, notes: bd.notes || "" } };
            }
          }
        }
      } catch (e) { /* ignore if rules disallow public barcode reads */ }
    }
    if (typeof fetch === "function") {
      try {
        const candidates = [upcDigits, upcDigits.slice(-12), upcDigits.length === 12 ? "0" + upcDigits : ""].filter(Boolean);
        const q = candidates.map(c => `openfda.upc:"${c}"`).join("+OR+");
        const res = await fetch(`https://api.fda.gov/drug/label.json?search=${encodeURIComponent(q)}&limit=1`);
        if (res.ok) {
          const json = await res.json();
          const doc = json?.results?.[0];
          if (doc) {
            const brand = doc.openfda?.brand_name?.[0] || doc.openfda?.generic_name?.[0] || "";
            const generic = doc.openfda?.generic_name?.[0] || doc.openfda?.substance_name?.[0] || "";
            const rx = /PRESCRIPTION/i.test(doc.openfda?.product_type?.[0] || "");
            const hit = parseExternalProductHit(toTitleCase(brand), generic, doc.openfda?.dosage_form?.[0] || "", rx);
            if (hit) {
              if (!hit.ref && generic) hit.notes = `Salt: ${toTitleCase(generic)}`;
              return { source: "OpenFDA", ...parsed, expiry, hit };
            }
          }
        }
      } catch (e) { /* offline or not indexed on OpenFDA */ }
      for (const [host, label] of [
        ["world.openproductsfacts.org", "OpenProductsFacts"],
        ["world.openfoodfacts.org", "OpenFoodFacts"],
        ["world.openbeautyfacts.org", "OpenBeautyFacts"]
      ]) {
        try {
          const res = await fetch(`https://${host}/api/v2/product/${encodeURIComponent(upcDigits)}.json`);
          if (!res.ok) continue;
          const json = await res.json();
          const prod = json?.product;
          const pName = (prod?.product_name || prod?.generic_name || "").trim();
          if (json?.status === 1 && pName) {
            const hit = parseExternalProductHit(pName, prod?.brands || "", prod?.quantity || "");
            if (hit) return { source: label, ...parsed, expiry, hit };
          }
        } catch (e) { /* continue to next live source */ }
      }
      try {
        const res = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(upcDigits)}`);
        if (res.ok) {
          const json = await res.json();
          const item0 = json?.items?.[0];
          if (item0?.title) {
            const hit = parseExternalProductHit(item0.title, item0.brand || "", item0.size || item0.weight || "");
            if (hit) return { source: "UPCitemdb", ...parsed, expiry, hit };
          }
        }
      } catch (e) { /* UPCitemdb rate limit or CORS fallback */ }
    }
  }
  return { source: "none", region: gs1Region(upcDigits), ...parsed, expiry, hit: null };
}

async function applyBarcodeLookup(form, rawCode, editingId) {
  const clean = String(rawCode || "").trim();
  const status = $("#barcodeStatus", form);
  const lookBtn = $("#lookupBarcodeBtn", form);
  if (!clean) {
    if (status) status.textContent = "Enter or scan a barcode number first.";
    return null;
  }
  if (form.barcode) form.barcode.value = clean;
  if (status) status.textContent = "Checking barcode...";
  if (lookBtn) { lookBtn.disabled = true; lookBtn.innerHTML = `<span class="btn-spin" aria-hidden="true"></span>`; }
  let res;
  try {
    res = await lookupBarcode(clean);
  } finally {
    if (lookBtn) { lookBtn.disabled = false; lookBtn.textContent = t("Look up"); }
  }
  if (res.expiry && form.expiry && !form.expiry.value) form.expiry.value = res.expiry;
  if (res.hit) {
    applyPreset(form, res.hit, editingId);
    if (res.hit.notes && form.notes && !form.notes.value.trim()) setField(form, "notes", res.hit.notes);
    if (status) status.textContent = `Matched "${res.hit.name}" (${res.source})${res.expiry ? ` • Expiry ${res.expiry}` : ""}. Verify strength & expiry on the pack.`;
  } else {
    const originTag = res.region ? ` (${res.region} pack)` : "";
    if (status) status.textContent = `Barcode ${res.digits}${originTag}${res.expiry ? ` • Expiry ${res.expiry}` : ""} — not in global public directories yet. Tap 'Scan image / QR' on the front/text side of the strip or type Name below, and MediShelf will save this barcode globally.`;
    form.name?.focus?.();
  }
  return res;
}

async function detectBarcodeFromFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = fail;
      i.src = url;
    });
    return await detectBarcodeFromImage(img);
  } catch (e) {
    return "";
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function detectBarcodeFromImage(imgEl) {
  if ("BarcodeDetector" in window) {
    try {
      const det = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code", "data_matrix"] });
      const hits = await det.detect(imgEl);
      if (hits?.[0]?.rawValue) return hits[0].rawValue;
    } catch (e) { }
  }
  if (globalThis.ZXing?.BrowserMultiFormatReader) {
    try {
      const reader = new globalThis.ZXing.BrowserMultiFormatReader();
      const res = await reader.decodeFromImageElement(imgEl);
      if (res?.getText?.()) return res.getText();
    } catch (e) { }
  }
  return "";
}

function startZxingStream(video, form, editingId) {
  barcodeZxing = new globalThis.ZXing.BrowserMultiFormatReader();
  barcodeZxing.decodeFromStream(barcodeStream, video, result => {
    if (result?.getText?.() && barcodeStream) {
      const val = result.getText();
      beep(760, 980, .08);
      stopBarcodeScanner(form);
      applyBarcodeLookup(form, val, editingId);
    }
  });
}

async function startBarcodeScanner(form, editingId) {
  const status = $("#barcodeStatus", form);
  const wrap = $("#camWrap", form);
  const video = $("#camVideo", form);
  const btn = $("#scanBarcodeBtn", form);
  if (!navigator.mediaDevices?.getUserMedia) {
    if (status) status.textContent = "Live camera is unavailable here — click 'Scan image / QR' or enter the code manually.";
    return;
  }
  try {
    if (status) status.textContent = "Starting rear camera...";
    barcodeStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    video.srcObject = barcodeStream;
    await video.play();
    if (wrap) wrap.style.display = "block";
    if (btn) btn.textContent = t("Stop camera");
    if (status) status.textContent = "Hold any barcode or QR code inside the green frame.";
    let canNative = false;
    if ("BarcodeDetector" in window) {
      try {
        const fmts = await window.BarcodeDetector.getSupportedFormats?.();
        canNative = !fmts || fmts.length > 0;
      } catch (e) { canNative = false; }
    }
    if (canNative) {
      const det = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code", "data_matrix"] });
      let lastTick = 0;
      const tick = async ts => {
        if (!barcodeStream) return;
        if (ts - lastTick > 150 && video.readyState >= 2) {
          lastTick = ts;
          try {
            const hits = await det.detect(video);
            if (hits?.[0]?.rawValue) {
              beep(760, 980, .08);
              stopBarcodeScanner(form);
              await applyBarcodeLookup(form, hits[0].rawValue, editingId);
              return;
            }
          } catch (e) {
            if (globalThis.ZXing?.BrowserMultiFormatReader) return startZxingStream(video, form, editingId);
          }
        }
        barcodeRaf = requestAnimationFrame(tick);
      };
      barcodeRaf = requestAnimationFrame(tick);
    } else if (globalThis.ZXing?.BrowserMultiFormatReader) {
      startZxingStream(video, form, editingId);
    } else {
      stopBarcodeScanner(form);
      if (status) status.textContent = "Barcode decoder library could not load offline — enter the barcode digits or upload a photo.";
    }
  } catch (e) {
    stopBarcodeScanner(form);
    if (status) status.textContent = "Camera permission blocked or no camera found — enter the barcode number or upload a photo.";
  }
}

let ocrLoadPromise = null;
function ensureOcr() {
  if (globalThis.Tesseract?.recognize) return Promise.resolve(globalThis.Tesseract);
  if (ocrLoadPromise) return ocrLoadPromise;
  ocrLoadPromise = new Promise(resolve => {
    if (typeof document === "undefined" || !document.head) return resolve(null);
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    s.onload = () => resolve(globalThis.Tesseract || null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return ocrLoadPromise;
}
async function readImageText(imgSource) {
  if ("TextDetector" in window && imgSource instanceof HTMLElement) {
    try {
      const blocks = await new window.TextDetector().detect(imgSource);
      const tOut = blocks.map(b => b.rawValue).join(" ").trim();
      if (tOut.length >= 4) return tOut;
    } catch (e) { }
  }
  const tess = await ensureOcr();
  if (tess?.recognize) {
    try {
      const res = await tess.recognize(imgSource, "eng");
      return String(res?.data?.text || "").trim();
    } catch (e) { }
  }
  return "";
}
function extractMedicineFromText(rawText) {
  const clean = String(rawText || "").replace(/\s+/g, " ").trim();
  if (!clean) return null;
  const low = clean.toLowerCase();
  const expM = clean.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])\b/) || clean.match(/\b(0[1-9]|1[0-2])[-/](20\d{2})\b/);
  const expiry = expM ? (expM[1].length === 4 ? `${expM[1]}-${expM[2]}` : `${expM[2]}-${expM[1]}`) : "";
  const presetHit = PRESETS.find(p => low.includes(p.name.toLowerCase()) || low.includes(p.name.split(" ")[0].toLowerCase()));
  const matchedSalts = Object.entries(REFERENCES).filter(([k, r]) => low.includes(k.replace("_", " ")) || low.includes(r.name.split(" (")[0].toLowerCase()));
  let brandHit = null;
  for (const [k, b] of Object.entries(BRAND_SALTS)) {
    if (k.length >= 3 && new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(low)) {
      brandHit = { brand: toTitleCase(k) + (/\bplus\b/i.test(low) && !/plus/i.test(k) ? " Plus" : ""), ...b };
      break;
    }
  }
  const strengthM = clean.match(/\b(\d+(?:\.\d+)?\s?(?:mg|ml|mcg|iu|gm?|%))\b/i);
  const cntM = clean.match(/\b(\d{1,3})\s*(?:tablets?|tabs?|capsules?|caps?|sachets?)\b/i);
  const [form, unit] = mapFdaDosageForm(clean);
  const isSingle = form === "Syrup" || form === "Drops" || form === "Ointment";
  if (presetHit) return { expiry, hit: { ...presetHit, strength: strengthM ? strengthM[1] : presetHit.strength, qty: cntM ? Number(cntM[1]) : presetHit.qty } };
  if (brandHit || matchedSalts.length) {
    const primaryRef = brandHit?.ref || matchedSalts[0]?.[0] || "";
    const primaryName = brandHit?.brand || matchedSalts[0]?.[1]?.name?.split(" (")[0] || "";
    const saltSummary = matchedSalts.length > 1
      ? `Salt: ${matchedSalts.map(([, r]) => r.name.split(" (")[0]).join(" + ")}`
      : (brandHit?.label ? `Salt: ${brandHit.label}` : "");
    return {
      expiry,
      hit: {
        name: primaryName,
        ref: primaryRef,
        strength: strengthM ? strengthM[1] : "",
        form,
        qty: cntM ? Math.max(1, Number(cntM[1])) : (isSingle ? 1 : 10),
        unit,
        low: isSingle ? 1 : 4,
        rx: /\bRx\b/.test(clean) || /prescription/i.test(low),
        notes: saltSummary
      }
    };
  }
  return expiry ? { expiry, hit: null } : null;
}
async function scanImageTextFallback(imgOrFile, form, editingId, statusEl) {
  if (statusEl) statusEl.textContent = "Reading pack text (OCR)...";
  const text = await readImageText(imgOrFile);
  if (!text) return null;
  const parsed = extractMedicineFromText(text);
  if (parsed?.expiry && form.expiry && !form.expiry.value) form.expiry.value = parsed.expiry;
  if (parsed?.hit) {
    applyPreset(form, parsed.hit, editingId);
    if (parsed.hit.notes && form.notes && !form.notes.value.trim()) setField(form, "notes", parsed.hit.notes);
    if (statusEl) statusEl.textContent = `Detected "${parsed.hit.name}" from pack text${parsed.expiry ? ` • Expiry ${parsed.expiry}` : ""}. Verify details before saving.`;
    return parsed;
  }
  return null;
}
async function tryStripScan(imgEl, form, editingId) {
  const status = $("#scanStatus", form);
  if (!status) return;
  try {
    const res = await scanImageTextFallback(imgEl, form, editingId, status);
    if (!res) status.textContent = "Preview ready — verify name and expiry printed on your strip before saving.";
  } catch (e) {
    status.textContent = "Preview ready — verify name and expiry printed on your strip before saving.";
  }
}

function shrink(file) {
  return new Promise((ok, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = img.width * k; c.height = img.height * k; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", .7));
    };
    img.onerror = fail; img.src = url;
  });
}

function speakText(text, btn, origLabel) {
  const synth = window.speechSynthesis;
  if (!synth) return toast("This browser cannot read aloud.");
  const wasSame = synth.speaking && speakingBtn === btn;
  if (speakingBtn && speakingBtn !== btn) speakingBtn.textContent = origLabel;
  if (synth.speaking) synth.cancel();
  if (wasSame) { speakingBtn = null; btn.textContent = origLabel; return; }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = locale();
  u.rate = .9;
  speakingBtn = btn;
  u.onend = () => { if (speakingBtn === btn) speakingBtn = null; btn.textContent = origLabel; };
  u.onerror = () => { if (speakingBtn === btn) speakingBtn = null; btn.textContent = origLabel; };
  synth.speak(u);
  btn.textContent = t("Stop reading");
}

function readAloud(id, btn) {
  const m = byId(id), rt = refText(ref(m));
  if (!m) return;
  const text = [
    m.name,
    m.strength,
    `${t("Stored in")} ${m.location}`,
    isExpired(m) ? t("Do not use") : `${t("Exp")} ${fmtExp(m)}`,
    rt ? `${t("Uses")}. ${rt.uses} ${t("Storage guide")}. ${rt.storageNote} ${t("Warnings")}. ${rt.warnings.join(" ")}` : "Read the pack leaflet or ask a pharmacist."
  ].join(". ");
  speakText(text, btn, t("Read aloud"));
}

function readRef(refKey, btn) {
  const entry = getInfoEntry(refKey);
  if (!entry) return;
  const rt = entry.isLive ? entry.ref : refText(entry.ref);
  if (!rt) return;
  const text = `${rt.name}. ${t("Uses")}. ${rt.uses}. ${t("Storage guide")}. ${rt.storageNote}. ${t("Warnings")}. ${rt.warnings.join(" ")}`;
  speakText(text, btn, t("Read aloud"));
}

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch (e) { openDialog(`<h2>Select and copy this text</h2><textarea rows="10" style="width:100%" readonly>${esc(text)}</textarea><p><button class="btn quiet" data-act="close">${t("Close")}</button></p>`); $("textarea", dlg).select(); }
}

async function shareText(text) {
  try {
    const built = await buildShoppingImageBlob();
    if (built?.blob && typeof File === "function") {
      const file = new File([built.blob], "medishelf-shopping-list.png", { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: `MediShelf ${t("Shopping list")}`, text, files: [file] });
        return;
      }
    }
  } catch (e) { if (e?.name === "AbortError") return; }
  if (navigator.share) {
    try { await navigator.share({ title: "MediShelf", text }); return; } catch (e) { if (e?.name === "AbortError") return; }
  }
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
}
function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
async function buildShoppingImageBlob() {
  const entries = shoppingEntries();
  const pending = entries.filter(x => !x.done);
  const items = pending.length ? pending : entries;
  if (!items.length || typeof document === "undefined") return null;
  const W = 720, pad = 34, headH = 122, rowH = 74, gap = 12, footH = 62;
  const H = headH + pad + items.length * (rowH + gap) - gap + footH + 18;
  const dpr = 2;
  const c = document.createElement("canvas");
  c.width = W * dpr; c.height = H * dpr;
  const ctx = c.getContext?.("2d");
  if (!ctx) return null;
  ctx.scale(dpr, dpr);
  const hh = currentHousehold();
  const dateStr = new Date().toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });

  ctx.fillStyle = "#f3f5f3";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  drawRoundRect(ctx, 18, 18, W - 36, H - 36, 20);
  ctx.fill();
  ctx.strokeStyle = "#dce3de"; ctx.lineWidth = 1.5; ctx.stroke();

  ctx.fillStyle = "#113c35";
  drawRoundRect(ctx, 18, 18, W - 36, headH, 20);
  ctx.fill();
  ctx.fillRect(18, headH - 2, W - 36, 20);

  ctx.fillStyle = "#34d399";
  ctx.font = "700 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("MEDISHELF  •  HOUSEHOLD MEDICINE CABINET", pad + 12, 54);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 28px Georgia, serif";
  ctx.fillText(`${t("Shopping list")} (${items.length})`, pad + 12, 92);
  ctx.fillStyle = "rgba(255,255,255,.78)";
  ctx.font = "600 14px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`${hh?.name || "MediShelf"} • ${dateStr}`, W - pad - 12, 92);
  ctx.textAlign = "left";

  let y = headH + pad;
  for (const x of items) {
    ctx.fillStyle = "#f7f9f7";
    drawRoundRect(ctx, pad + 6, y, W - (pad + 6) * 2, rowH, 14);
    ctx.fill();
    ctx.strokeStyle = "#dce3de"; ctx.lineWidth = 1.2; ctx.stroke();

    ctx.strokeStyle = "#165448"; ctx.lineWidth = 2;
    drawRoundRect(ctx, pad + 24, y + 25, 22, 22, 6);
    ctx.stroke();

    ctx.fillStyle = "#113c35";
    ctx.font = "700 18px system-ui, -apple-system, sans-serif";
    const title = x.label.length > 42 ? x.label.slice(0, 41) + "…" : x.label;
    ctx.fillText(title, pad + 60, y + 33);

    const sub = [x.sub, x.rx ? t("Prescription") : ""].filter(Boolean).join(" • ");
    ctx.fillStyle = "#51655e";
    ctx.font = "500 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(sub.slice(0, 56), pad + 60, y + 56);
    y += rowH + gap;
  }

  ctx.fillStyle = "#51655e";
  ctx.font = "500 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("Ask a pharmacist if unsure about any medicine pack.", pad + 12, H - 34);

  const blob = await new Promise(ok => c.toBlob?.(ok, "image/png"));
  if (!blob) return null;
  return { blob, dataUrl: c.toDataURL("image/png") };
}
async function copyShoppingImage() {
  const built = await buildShoppingImageBlob();
  if (!built) return toast("Could not build shopping list image.");
  if (navigator.clipboard?.write && typeof ClipboardItem === "function") {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": built.blob })]);
      return toast(t("Shopping list image copied"));
    } catch (e) { /* show fallback preview/download modal below */ }
  }
  openDialog(`<div class="row between" style="margin-bottom:.65rem"><h2 style="margin:0">${t("Shopping list")}</h2><button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button></div>
    <p class="muted" style="margin:0 0 .75rem">Download or share your shopping list image:</p>
    <img src="${built.dataUrl}" alt="MediShelf Shopping List" style="width:100%;border-radius:14px;border:1px solid var(--line);display:block">
    <div class="row between" style="margin-top:.85rem">
      <a class="btn sm" href="${built.dataUrl}" download="medishelf-shopping-list.png">${t("Download PNG")}</a>
      <button type="button" class="btn quiet sm" data-act="sharelist">${t("Share / WhatsApp")}</button>
    </div>`);
}

function confirmBox(title, text, yes, onYes) {
  openId = null;
  openDialog(`<h2>${title}</h2><p>${text}</p><div class="row between"><button class="btn quiet" data-act="close">${t("Cancel")}</button><button class="btn danger" id="yes">${yes}</button></div>`);
  $("#yes").onclick = () => { dlg.close(); onYes(); };
}

function showDeleteAccountModal() {
  openId = null;
  const hh = currentHousehold();
  const isCloud = session?.type === "cloud";
  const singleMember = (state?.members?.length || 1) <= 1;
  const isOwner = !isCloud || !session?.ownerUid || session.ownerUid === session.userId;
  const deletesHousehold = isOwner || singleMember;
  const detail = deletesHousehold
    ? (lang === "hi"
      ? `आपका खाता और पूरा "${esc(hh?.name || "Household")}" कैबिनेट (${state?.meds?.length || 0} दवाएँ व कोड ${esc(hh?.code || "")}) हमेशा के लिए हट जाएगा।`
      : `Your account and the "${esc(hh?.name || "Household")}" cabinet (${state?.meds?.length || 0} medicines${hh?.code ? `, code ${esc(hh.code)}` : ""}) will be permanently deleted.`)
    : (lang === "hi"
      ? `आपका खाता हट जाएगा और आपको "${esc(hh?.name || "Household")}" से अलग कर दिया जाएगा। परिवार के अन्य सदस्यों के लिए कैबिनेट बना रहेगा।`
      : `Your sign-in account will be deleted and removed from "${esc(hh?.name || "Household")}". Other family members will keep the shared cabinet.`);
  openDialog(`<div class="row between" style="margin-bottom:.75rem">
      <span class="row" style="gap:.6rem"><span class="danger-dlg-ico" aria-hidden="true">!</span><h2 style="margin:0">${t("Delete account")}?</h2></span>
      <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
    </div>
    <div class="banner bad" style="margin-top:0"><strong>${t("This permanently removes your MediShelf account and sign-in data.")}</strong><p style="margin:.35rem 0 0">${detail}</p></div>
    <label class="check" style="margin:.85rem 0 1.1rem;cursor:pointer"><input type="checkbox" id="confirmDelAcc"><span>${t("I understand this action cannot be undone.")}</span></label>
    <p class="auth-err" id="delAccErr" role="alert" style="margin:0 0 .65rem"></p>
    <div class="row between">
      <button type="button" class="btn quiet" data-act="close">${t("Cancel")}</button>
      <button type="button" class="btn danger-solid" id="confirmDelAccBtn" disabled>${t("Delete permanently")}</button>
    </div>`);
  const chk = $("#confirmDelAcc", dlg), btn = $("#confirmDelAccBtn", dlg);
  if (chk && btn) chk.onchange = () => { btn.disabled = !chk.checked; };
  if (btn) btn.onclick = () => performDeleteAccount(deletesHousehold);
}

async function performDeleteAccount(deletesHousehold) {
  const errEl = $("#delAccErr", dlg);
  const btn = $("#confirmDelAccBtn", dlg);
  if (btn) { btn.disabled = true; btn.innerHTML = `<span class="btn-spin" aria-hidden="true"></span> ${t("Deleting...")}`; }
  if (errEl) errEl.textContent = "";
  const curSess = session;
  if (!curSess || curSess.type === "demo") return dlg.close();
  const hhKey = hhStorageKey(curSess);
  try {
    stopBarcodeScanner();
    stopCloudSync();
    if (curSess.type === "cloud" && firebaseConfigured()) {
      const fb = await ensureFirebase();
      if (fb) {
        const curUser = fb.auth?.currentUser;
        if (curUser) {
          if (fb.deleteUser) {
            try { await fb.deleteUser(curUser); }
            catch (e) {
              if (e?.code === "auth/requires-recent-login") {
                if (errEl) errEl.textContent = "For security, please sign out, sign back in once, and delete again.";
                if (btn) { btn.disabled = false; btn.textContent = t("Delete permanently"); }
                return;
              }
            }
          }
          if (fb.deleteDoc) {
            try { await fb.deleteDoc(fb.doc(fb.db, "users", curUser.uid)); } catch (e) { }
            if (deletesHousehold) {
              if (curSess.code) { try { await fb.deleteDoc(fb.doc(fb.db, "codes", curSess.code)); } catch (e) { } }
              try { await fb.deleteDoc(fb.doc(fb.db, "households", curSess.hhId)); } catch (e) { }
            } else if (state) {
              const myName = me()?.name;
              const nextMembers = state.members.filter(m => m.name.toLowerCase() !== (myName || "").toLowerCase());
              if (nextMembers.length) {
                state.members = nextMembers;
                state.me = nextMembers[0].id;
                try { await fb.setDoc(fb.doc(fb.db, "households", curSess.hhId), { name: curSess.hhName || "Family Home", code: curSess.code || "", ownerUid: curSess.ownerUid || "", state, updatedAt: Date.now(), updatedBy: myName || "Member" }); } catch (e) { }
              }
            }
          }
        }
      }
    } else if (curSess.type === "user") {
      const auth = readAuth();
      auth.users = auth.users.filter(u => u.id !== curSess.userId);
      const stillUsed = auth.users.some(u => u.hhId === curSess.hhId);
      if (!stillUsed || deletesHousehold) {
        delete auth.households[curSess.hhId];
        if (hhKey) { try { localStorage.removeItem(hhKey); } catch (e) { } }
      }
      writeAuth(auth);
    }
    if (hhKey && deletesHousehold) { try { localStorage.removeItem(hhKey); } catch (e) { } }
    window.speechSynthesis?.cancel(); speakingBtn = null;
    setSession(null);
    state = null; run = null; query = ""; infoQuery = ""; personFilter = "all"; place = 0; bought.clear(); authErr = "";
    if (dlg.open) dlg.close();
    render();
    toast(t("Account deleted"));
  } catch (err) {
    if (errEl) errEl.textContent = err?.message || "Could not delete account.";
    if (btn) { btn.disabled = false; btn.textContent = t("Delete permanently"); }
  }
}

/* ---------- shelf check (box window UI) ---------- */
function checkModalHtml() {
  if (run && run.i < run.ids.length) {
    let m = byId(run.ids[run.i]);
    while (run.i < run.ids.length && !m) { run.i++; m = byId(run.ids[run.i]); }
    if (m) {
      return `<div class="row between" style="margin-bottom:.65rem;gap:.5rem">
          <h2 style="margin:0">${t("Shelf check")}: ${esc(placeLabel(run.loc))}</h2>
          <div class="row" style="gap:.4rem">
            <button type="button" class="btn quiet sm" data-act="checkShelves">${t("Another shelf")}</button>
            <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
          </div>
        </div>
        <div class="bar-track"><i style="width:${run.i / run.ids.length * 100}%"></i></div>
        <p class="muted" style="margin:.45rem 0 0">${lang === "hi" ? `पैक ${run.i + 1} / ${run.ids.length} — मिली तो दाएँ, नहीं मिली तो बाएँ स्वाइप करें।` : `Pack ${run.i + 1} of ${run.ids.length}. Swipe right if it is there, left if it is not.`}</p>
        <div class="deck"><div class="swipe" id="card"><span class="verdict yes">${t("It is here")}</span><span class="verdict no">${t("Not found")}</span>
          ${packArt(m)}<h2>${esc(m.name)} ${esc(m.strength)}</h2><p>${lang === "hi" ? `पैक पर एक्सपायरी तारीख <strong>${fmtExp(m)}</strong> होनी चाहिए` : `Expiry on the pack should read <strong>${fmtExp(m)}</strong>`}</p>${tags(m)}
          <div class="stepper"><button type="button" class="btn quiet sm" data-step="-1" aria-label="One fewer">&minus;</button><output id="count">${run.count}</output><button type="button" class="btn quiet sm" data-step="1" aria-label="One more">+</button></div>
          <p class="muted">${esc(unitLabel(m.unit))} ${t("counted")}</p></div></div>
        <div class="row" style="justify-content:center;margin-top:1.35rem;gap:.45rem">
          <button type="button" class="btn danger sm" data-act="missing">${t("Not found")}</button>
          <button type="button" class="btn sm" data-act="here">${t("It is here")}</button>
          <button type="button" class="btn quiet sm" data-act="skip">${t("Skip")}</button>
          <button type="button" class="btn quiet sm" data-act="back" ${run.i ? "" : "disabled"}>${t("Back one")}</button>
        </div>`;
    }
  }
  if (run) {
    return `<div class="row between" style="margin-bottom:.75rem">
        <h2 style="margin:0">${t("Shelf check")}</h2>
        <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
      </div>
      <div style="text-align:center;padding:.5rem 0">
        <span class="stamp">${t("Checked")}</span>
        <h2 style="margin-top:1rem">${esc(placeLabel(run.loc))}</h2>
        <p style="margin-inline:auto">${lang === "hi" ? `${run.ok} मिलीं, ${run.missing.length} नहीं मिलीं, ${run.skipped} छोड़ी गईं।` : `${run.ok} confirmed, ${run.missing.length} not found, ${run.skipped} skipped.`}</p>
        ${run.missing.length ? `<p style="margin-inline:auto">${lang === "hi" ? "इन्हें खोजें:" : "Look for:"} <strong>${run.missing.map(m => esc(m.name)).join(", ")}</strong></p><div class="row" style="justify-content:center;margin-top:.6rem">${run.missing.map(m => `<button type="button" class="btn quiet sm" data-open="${m.id}">${t("Open")} ${esc(m.name)}</button>`).join("")}</div>` : ""}
        <div class="row" style="justify-content:center;margin-top:1.15rem">
          <button type="button" class="btn quiet sm" data-act="checkShelves">${t("Another shelf")}</button>
          <button type="button" class="btn sm" data-act="close">${t("Done")}</button>
        </div>
      </div>`;
  }
  return `<div class="row between" style="margin-bottom:.45rem">
      <h2 style="margin:0">${t("Shelf check")}</h2>
      <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
    </div>
    <p class="muted" style="margin:0 0 .9rem">${t("Stand at one storage place and go through its packs, one card at a time.")}</p>
    <div class="check-places check-places-dlg">${places().map((loc, i) => {
    const n = state.meds.filter(m => m.location === loc).length, c = state.checks?.[loc];
    return `<button type="button" class="care-card check-card" data-check="${i}" ${n && canEdit() ? "" : "disabled"}><div class="care-card-top"><span class="care-ico">${placeArt(loc)}</span><span class="check-go" aria-hidden="true">&rarr;</span></div><h3>${esc(placeLabel(loc))}</h3><p>${lang === "hi" ? `${n} जाँचनी हैं` : `${n} to check`} &bull; ${c ? `${t("Checked")} ${fmtDay(c.at)}` : t("Not checked yet")}</p></button>`;
  }).join("")}</div>`;
}
function showCheckModal() {
  openDialog(checkModalHtml());
}
function startCheck(loc) {
  const ids = state.meds.filter(m => m.location === loc).map(m => m.id);
  if (!ids.length) return toast("Nothing stored in " + loc);
  run = { loc, ids, i: 0, ok: 0, skipped: 0, missing: [], history: [], count: byId(ids[0]).qty };
  showCheckModal();
}
function answerCard(kind) {
  if (!run || run.i >= run.ids.length || run.busy) return;
  const m = byId(run.ids[run.i]);
  run.history.push({ state: JSON.stringify(state), ok: run.ok, skipped: run.skipped, missing: run.missing.map(x => ({ ...x })), count: run.count });
  run.busy = true;
  const card = $("#card"), dir = kind === "here" ? 1 : kind === "missing" ? -1 : 0;
  if (card) {
    card.style.transition = "transform .25s, opacity .25s";
    card.style.transform = dir ? `translateX(${dir * 130}%) rotate(${dir * 18}deg)` : "translateY(-40px)";
    card.style.opacity = 0;
  }
  if (kind === "here") { if (run.count !== m.qty) logIt(`counted ${m.name}: ${run.count} ${m.unit} (was ${m.qty})`); m.qty = run.count; run.ok++; beep(520, 880); }
  if (kind === "missing") { run.missing.push({ id: m.id, name: m.name }); logIt(`could not find ${m.name} in ${run.loc}`); beep(260, 140, .18); }
  if (kind === "skip") run.skipped++;
  const mine = run;
  setTimeout(() => {
    if (run !== mine) return;
    run.busy = false; run.i++;
    const done = run.i >= run.ids.length;
    if (done) state.checks[run.loc] = { at: Date.now(), who: me().name, skipped: run.skipped };
    else run.count = byId(run.ids[run.i])?.qty ?? 0;
    save(); render(); showCheckModal();
    if (done) { confetti();[523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, f, .18), i * 130)); }
  }, 250);
}

function showEditShopModal(extraId) {
  if (!canEdit()) return;
  const x = (state.shopExtra || []).find(i => i.id === extraId);
  if (!x) return;
  openDialog(`<div class="row between" style="margin-bottom:.65rem">
      <h2>${t("Edit item")}</h2>
      <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
    </div>
    <form id="shopEditForm" class="form" data-extra-id="${x.id}">
      <label class="full">${t("Name on the pack")}<input name="name" required maxlength="60" value="${esc(x.name)}"></label>
      <label class="full">${t("Note (optional, e.g. 2 strips)")}<input name="note" maxlength="60" value="${esc(x.note || "")}"></label>
      <label class="full check"><input name="rx" type="checkbox" ${x.rx ? "checked" : ""}>${t("Prescription")}</label>
      <div class="row between full" style="margin-top:.5rem">
        <button type="button" class="btn quiet" data-act="close">${t("Cancel")}</button>
        <button class="btn">${t("Save")}</button>
      </div>
    </form>`);
  $("input[name=name]", dlg)?.focus();
}

/* ---------- validation & sharing ---------- */
function validateState(d) {
  return d && ["meds", "members", "locations", "log"].every(k => Array.isArray(d[k])) && d.members.length && d.checks &&
    (!d.shopExtra || Array.isArray(d.shopExtra)) && (!d.shopHide || Array.isArray(d.shopHide)) &&
    d.meds.every(m => Number.isInteger(m.id) && typeof m.name === "string" && typeof m.location === "string" && /^\d{4}-\d{2}$/.test(m.expiry) && Number.isFinite(m.qty) && m.qty >= 0 && Number.isFinite(m.low) && m.low >= 0 && (!m.opened || /^\d{4}-\d{2}-\d{2}$/.test(m.opened)) && (!m.photo || /^data:image\/jpeg;base64,[\w+/=]+$/.test(m.photo))) &&
    d.members.every(m => Number.isInteger(m.id) && typeof m.name === "string");
}

function buildShoppingText() {
  return "MediShelf " + t("Shopping list") + "\n" +
    shoppingEntries().filter(x => !x.done)
      .map(x => `- ${x.label}${x.rx ? ` (${t("Prescription")})` : ""}`).join("\n");
}

function encodeShare(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function decodeShare(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}

function checkIncomingShare(hashOverride = "") {
  const h = hashOverride || location.hash;
  if (!h.startsWith("#share=")) return;
  if (!session || !state) {
    pendingShare = h;
    if (history.replaceState) history.replaceState(null, "", "#cabinet");
    return;
  }
  try {
    const d = decodeShare(decodeURIComponent(h.slice(7)));
    if (!validateState(d)) throw new Error("invalid");
    confirmBox("Import shared household?", `Replace current cabinet with ${d.meds.length} shared medicines from ${d.members.map(m => esc(m.name)).join(", ")}?`, "Import", () => {
      state = normalizeState(d);
      location.hash = "#cabinet";
      save(); render(); toast("Shared cabinet loaded");
    });
    if (history.replaceState) history.replaceState(null, "", "#cabinet");
  } catch (e) {
    toast("Could not read shared cabinet link.");
    location.hash = "#cabinet";
  }
}

/* ---------- actions ---------- */
const actions = {
  openAuth(id, b) { authErr = ""; openAuthModal(b?.dataset.mode || "login"); },
  signInDemo() {
    authErr = "";
    if (dlg.open) dlg.close();
    const sess = { type: "demo" };
    const loaded = loadHousehold(sess);
    setSession(sess);
    state = loaded;
    place = 0; personFilter = "all"; run = null; bought.clear();
    swing = true;
    if (!pendingShare) history.replaceState(null, "", "#home");
    render();
    toast("Signed in as Local Demo User");
    if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
  },
  resetDemo() {
    if (session?.type !== "demo") return;
    confirmBox("Reset demo cabinet?", "Restores the original sample medicines and locations.", "Reset", () => {
      state = normalizeState(sampleData());
      place = 0; personFilter = "all"; run = null; bought.clear();
      save(); render(); toast("Demo data reset");
    });
  },
  syncNow: () => flushCloudPush(true),
  async googleSignIn() {
    if (!firebaseConfigured()) {
      authErr = "Add your Firebase keys in firebase-config.js to enable Google OAuth & cloud sync.";
      return dlg.open ? openDialog(authMarkup()) : render();
    }
    if (location?.protocol === "file:") {
      authErr = "Google Sign-In needs http://localhost (e.g. VS Code Live Server or python -m http.server), not file://.";
      return dlg.open ? openDialog(authMarkup()) : render();
    }
    try {
      const typedCode = (pendingJoinCode || $("form#codeLoginForm input[name=code]", dlg)?.value || $("form#signupForm input[name=joinCode]", dlg)?.value || "").trim().toUpperCase();
      const typedName = (pendingJoinName || $("form#codeLoginForm input[name=memberName]", dlg)?.value || "").trim();
      authErr = "";
      authBusy = "google";
      if (dlg.open) openDialog(authMarkup());
      const fb = await ensureFirebase();
      const provider = new fb.GoogleAuthProvider();
      provider.setCustomParameters?.({ prompt: "select_account" });
      const cred = await fb.signInWithPopup(fb.auth, provider);
      const u = cred.user;
      const uName = (typedName || u.displayName || u.email?.split("@")[0] || "Member").slice(0, 36);
      const userRef = fb.doc(fb.db, "users", u.uid);
      let hhId, hhName, code, ownerUid = u.uid, loaded;
      if (typedCode && typedCode !== DEMO_CODE) {
        const joined = await joinCloudByCode(typedCode, uName, u.uid);
        if (!joined) {
          authBusy = "";
          authErr = `Family code "${typedCode}" not found.`;
          return dlg.open ? openDialog(authMarkup()) : render();
        }
        hhId = joined.hhId; hhName = joined.hhName; code = joined.code; ownerUid = joined.ownerUid || u.uid; loaded = joined.state;
      }
      if (!loaded) {
        const userSnap = await fb.getDoc(userRef);
        if (userSnap.exists() && userSnap.data()?.hhId) {
          hhId = userSnap.data().hhId;
          const hhSnap = await fb.getDoc(fb.doc(fb.db, "households", hhId));
          if (hhSnap.exists()) {
            const hd = hhSnap.data();
            hhName = hd.name || `${uName}'s Home`;
            code = hd.code || generateFamilyCode();
            ownerUid = hd.ownerUid || u.uid;
            loaded = normalizeState(hd.state) || emptyHousehold(uName);
          }
        }
      }
      if (!loaded) {
        hhId = "hh_" + u.uid.slice(0, 12);
        hhName = `${uName}'s Home`;
        code = generateFamilyCode();
        ownerUid = u.uid;
        loaded = emptyHousehold(uName);
        await fb.setDoc(fb.doc(fb.db, "households", hhId), { name: hhName, code, ownerUid, state: loaded, updatedAt: Date.now(), updatedBy: uName });
        await fb.setDoc(fb.doc(fb.db, "codes", code), { hhId, name: hhName });
        await fb.setDoc(userRef, { hhId, name: uName, email: u.email || "", updatedAt: Date.now() }, { merge: true });
      }
      const sess = { type: "cloud", userId: u.uid, hhId, hhName, code, ownerUid, email: u.email || "", memberName: uName };
      authBusy = ""; pendingJoinCode = ""; pendingJoinName = "";
      setSession(sess);
      state = loaded;
      applyPrefsFromState(state);
      try { localStorage.setItem(hhStorageKey(sess), JSON.stringify(state)); } catch (e) { }
      if (dlg.open) dlg.close();
      place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
      subscribeCloudHousehold(hhId);
      if (!pendingShare) history.replaceState(null, "", "#home");
      render();
      toast(`Signed in with Google (${uName})`);
      if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
    } catch (err) {
      authBusy = "";
      const c = err?.code || "";
      authErr = c === "auth/popup-closed-by-user" ? "Google sign-in was cancelled."
        : c === "auth/unauthorized-domain" ? `Add "${location.hostname}" under Firebase Auth -> Settings -> Authorized domains.`
          : c === "auth/popup-blocked" ? "Allow popups for this site and try Continue with Google again."
            : c === "permission-denied" ? "Firestore Rules blocked access — publish the Firestore Rules for users/households/codes in Firebase Console."
              : (err?.message || "Google sign-in failed.");
      return dlg.open ? openDialog(authMarkup()) : render();
    }
  },
  signOut() {
    stopBarcodeScanner();
    stopCloudSync();
    if (fbCtx?.signOut && fbCtx?.auth) { try { fbCtx.signOut(fbCtx.auth); } catch (e) { } }
    window.speechSynthesis?.cancel(); speakingBtn = null;
    if (dlg.open) dlg.close();
    setSession(null);
    state = null; run = null; query = ""; infoQuery = ""; personFilter = "all"; statusFilter = "all"; homeFilter = "all"; homeQuery = ""; homeSearchOpen = false; place = 0; bought.clear(); authErr = "";
    render();
  },
  add: () => canEdit() && showForm(),
  addScan() {
    if (!canEdit()) return;
    showForm();
    const form = $("#medForm", dlg);
    if (form) startBarcodeScanner(form, 0);
  },
  addRef(id, b) {
    if (!canEdit()) return;
    const entry = getInfoEntry(b.dataset.ref);
    if (entry?.isLive) {
      const r = entry.ref;
      return showForm(null, "", "", r.brandHint || r.generic || r.name, r.generic ? `Salt: ${r.generic}` : "");
    }
    showForm(null, b.dataset.ref);
  },
  edit: id => showForm(id),
  close: () => { run = null; dlg.close(); },
  openCheckDlg: () => { run = null; showCheckModal(); },
  checkShelves: () => { run = null; showCheckModal(); },
  read: (id, b) => readAloud(id, b),
  readRef: (id, b) => readRef(b.dataset.ref, b),
  flip: (id, b) => { window.speechSynthesis?.cancel(); showMed(id, !b.dataset.back, true); },
  use: id => takeOne(id),
  markOpened(id) {
    const m = byId(id); if (!m || !canEdit()) return;
    const today = localToday();
    commit(`marked ${m.name} opened on ${today}`, () => m.opened = today, `Marked opened today`);
    showMed(id);
  },
  toggleSeniorTools() { showSeniorTools = !showSeniorTools; if (openId) showMed(openId); },
  addPlaceDlg: () => showAddPlaceModal(),
  quickDry(id) {
    const dryPlace = state.locations.find(l => placeKind(l) === "dry");
    if (dryPlace) move(id, dryPlace);
  },
  dispose(id, b) { b.disabled = true; b.closest("li,tr")?.classList.add("leaving"); setTimeout(() => dispose(id), 420); },
  confirmDispose(id) {
    const d = state.disposal.find(x => x.id === id);
    if (!d || !canEdit()) return;
    commit(`confirmed disposal of ${d.name}`, () => state.disposal = state.disposal.filter(x => x.id !== id), `${d.name} removed from disposal bag`);
  },
  deleteAccount: () => session && session.type !== "demo" && showDeleteAccountModal(),
  del(id) { const m = byId(id); confirmBox(`Delete ${esc(m.name)}?`, "It will be removed from the shared cabinet.", t("Delete"), () => commit(`deleted ${m.name}`, () => state.meds = state.meds.filter(x => x.id !== id), `${m.name} deleted`)); },
  delPlace(id, b) {
    const loc = b.dataset.placeName;
    if (!canEdit() || !loc || places().length <= 1 || state.meds.some(m => m.location === loc)) return;
    commit(`removed empty place ${loc}`, () => { state.locations = state.locations.filter(l => l !== loc); delete state.placeKinds[loc]; }, `${loc} removed`);
  },
  delBarcode(id, b) {
    const bc = b?.dataset?.barcode;
    if (!canEdit() || !bc || !state.barcodeMap?.[bc]) return;
    commit(`removed saved barcode ${bc}`, () => { delete state.barcodeMap[bc]; }, "Saved barcode removed");
  },
  printSheet() {
    const hh = currentHousehold();
    const groups = places().map(loc => {
      const meds = state.meds.filter(m => m.location === loc);
      return meds.length ? `<div class="print-room"><h3>${esc(placeLabel(loc))} (${meds.length})</h3><ul class="lines">${meds.map(m => `<li><span><strong>${esc(m.name)}</strong>${m.strength ? ` ${esc(m.strength)}` : ""} &bull; ${m.qty} ${esc(unitLabel(m.unit))}</span><small class="muted">${t("Exp")}: ${fmtExp(m)}</small></li>`).join("")}</ul></div>` : "";
    }).filter(Boolean).join("");
    openDialog(`<div class="row between" style="margin-bottom:.65rem"><h2 style="margin:0">${t("Fridge & cupboard sheet")}</h2><div class="row" style="gap:.4rem"><button type="button" class="btn sm" data-act="printNow">${t("Print")}</button><button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button></div></div><p class="muted" style="margin-top:0">${esc(hh?.name || "MediShelf")} &bull; ${fmtDay(Date.now())}</p>${groups || `<p class="muted">${t("No medicines in cabinet yet.")}</p>`}`);
  },
  printNow: () => { try { window.print(); } catch (e) { } },
  copylist: () => copy(buildShoppingText(), "Shopping list copied"),
  copyListImg: () => copyShoppingImage(),
  copyCode: (id, b) => copy(b?.dataset.code || "", "Family code copied"),
  async regenCode() {
    if (!canEdit()) return;
    if (session?.type === "cloud" && firebaseConfigured()) {
      try {
        const fb = await ensureFirebase();
        const oldCode = session.code;
        const nextCode = generateFamilyCode();
        await fb.setDoc(fb.doc(fb.db, "codes", nextCode), { hhId: session.hhId, name: session.hhName || "Family Home" });
        await fb.setDoc(fb.doc(fb.db, "households", session.hhId), { code: nextCode, updatedAt: Date.now(), updatedBy: me().name }, { merge: true });
        if (oldCode && oldCode !== nextCode && fb.deleteDoc) { try { await fb.deleteDoc(fb.doc(fb.db, "codes", oldCode)); } catch (e) { } }
        session.code = nextCode; setSession(session);
        render();
        return toast(`New family code: ${nextCode}`);
      } catch (e) { return toast("Could not update cloud code."); }
    }
    if (session?.type !== "user") return;
    const auth = readAuth();
    const hh = auth.households[session.hhId];
    if (!hh) return;
    hh.code = generateFamilyCode(auth);
    writeAuth(auth);
    render();
    toast(`New family code: ${hh.code}`);
  },
  sharelist: () => shareText(buildShoppingText()),
  here: () => answerCard("here"), missing: () => answerCard("missing"), skip: () => answerCard("skip"),
  back() {
    if (!run || run.busy || !run.history.length) return;
    const h = run.history.pop(); state = JSON.parse(h.state); Object.assign(run, { ok: h.ok, skipped: h.skipped, missing: h.missing, count: h.count }); run.i--; save(); render(); showCheckModal();
  },
  shareCabinet() {
    const light = { ...state, meds: state.meds.map(m => ({ ...m, photo: "" })), log: state.log.slice(0, 10) };
    const b64 = encodeShare(light);
    const url = location.href.split("#")[0] + "#share=" + encodeURIComponent(b64);
    copy(url, "Household link copied (photos omitted to keep link short)");
  },
  backup: () => copy(JSON.stringify(state), "Backup copied"),
  downloadBackup() {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `medishelf-backup-${localToday()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast(t("Backup file downloaded"));
    } catch (e) {
      copy(JSON.stringify(state), "Backup copied");
    }
  },
  restore() { openDialog(`<div class="row between" style="margin-bottom:.5rem"><h2 style="margin:0">${t("Restore backup")}</h2><button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button></div><label class="settings-file-label">${t("Choose backup file (.json)")}<input type="file" id="restoreFile" accept=".json,application/json"></label><p class="muted" style="font-size:var(--fs-xs);margin:.6rem 0 .3rem">${t("Or paste backup text below:")}</p><textarea id="paste" rows="7" style="width:100%" aria-label="Backup text"></textarea><div class="row between" style="margin-top:.75rem"><button type="button" class="btn quiet" data-act="close">${t("Cancel")}</button><button type="button" class="btn" data-act="doRestore">${t("Restore backup")}</button></div>`); },
  doRestore() {
    try {
      const d = JSON.parse($("#paste").value);
      if (!validateState(d)) throw new Error("shape");
      state = d;
      if (!Array.isArray(state.disposal)) state.disposal = [];
      if (!state.placeKinds) state.placeKinds = {};
      run = null; place = 0; save(); dlg.close(); render(); toast("Backup restored");
    } catch (e) { toast("That text is not a MediShelf backup."); }
  },
  clear: () => confirmBox("Remove all medicines?", "People and storage places stay.", "Remove all", () => { run = null; commit("removed all medicines", () => { state.meds = []; state.disposal = []; state.checks = {}; state.sample = false; }, "All medicines removed"); })
};

/* ---------- drag a pack to another place ---------- */
let drag = null, ignoreClick = false;
function beginDrag() {
  if (!drag || easy === "on") return;
  drag.on = true;
  const m = byId(drag.id);
  drag.ghost = document.createElement("div"); drag.ghost.className = "ghost"; drag.ghost.innerHTML = packArt(m);
  drag.tray = document.createElement("div"); drag.tray.className = "tray";
  drag.tray.innerHTML = `<p>${t("Move to")}</p>` + places().filter(l => l !== m.location).map(l => `<span class="drop" data-loc="${places().indexOf(l)}">${esc(l)}</span>`).join("") + (isExpired(m) ? `<span class="drop bin" data-bin="1">${t("Set aside for disposal")}</span>` : "");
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
  if (d.over.dataset.bin) dispose(d.id); else move(d.id, places()[+d.over.dataset.loc]);
}
document.addEventListener("pointerdown", e => {
  if (!session || !state) return;
  const el = e.target.closest("[data-drag]");
  if (el && e.button === 0 && canEdit() && easy !== "on") {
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
let activeMagnet = null;
document.addEventListener("pointermove", e => {
  const spot = e.target?.closest?.(".rb-spotlight");
  if (spot) {
    const r = spot.getBoundingClientRect();
    spot.style.setProperty("--mx", `${e.clientX - r.left}px`);
    spot.style.setProperty("--my", `${e.clientY - r.top}px`);
  }
  const mag = e.target?.closest?.(".rb-magnet");
  if (activeMagnet && activeMagnet !== mag && globalThis.gsap) {
    globalThis.gsap.to(activeMagnet, { x: 0, y: 0, duration: 0.35, ease: "elastic.out(1, 0.5)" });
    activeMagnet = null;
  }
  if (mag && globalThis.gsap && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
    activeMagnet = mag;
    const r = mag.getBoundingClientRect();
    const dx = ((e.clientX - r.left) / r.width - 0.5) * 8;
    const dy = ((e.clientY - r.top) / r.height - 0.5) * 6;
    globalThis.gsap.to(mag, { x: dx, y: dy, duration: 0.2, ease: "power2.out" });
  }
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
  if (session && state && run && dlg.open && $("#card", dlg) && canEdit() && !e.target.closest("input,select")) {
    if (e.key === "ArrowRight") answerCard("here");
    if (e.key === "ArrowLeft") answerCard("missing");
  }
});

function closeAllDropdowns() {
  $$(".lang-pop,.ms-dd-pop").forEach(p => { p.hidden = true; p.style.maxHeight = ""; });
  $$("[data-lang-toggle],[data-dd-toggle]").forEach(tbtn => tbtn.setAttribute("aria-expanded", "false"));
  $$(".ms-dd.is-open").forEach(el => el.classList.remove("is-open", "flip-up"));
  $$(".dd-elevate").forEach(el => el.classList.remove("dd-elevate"));
}

let landScrollLock = 0;
function setActiveLandLink(href) {
  const nav = $(".land-links");
  if (!nav) return;
  const links = $$("a", nav);
  if (!links.length) return;
  links.forEach(a => a.classList.toggle("pill-active", a.getAttribute("href") === href));
  syncPillContainer(nav, ".pill-active", "land-nav", true);
}
if (typeof window !== "undefined") {
  window.addEventListener?.("scroll", () => {
    if (session && state) return;
    if (Date.now() < landScrollLock) return;
    const feats = $("#features"), about = $("#about");
    const y = (globalThis.scrollY || 0) + 140;
    const target = about && y >= about.offsetTop ? "#about" : feats && y >= feats.offsetTop ? "#features" : "#top";
    const cur = $(".land-links a.pill-active")?.getAttribute("href");
    if (cur && cur !== target) setActiveLandLink(target);
  }, { passive: true });
}

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const landA = e.target.closest?.(".land-links a");
  if (landA) {
    landScrollLock = Date.now() + 700;
    setActiveLandLink(landA.getAttribute("href") || "#top");
  }
  const b = e.target.closest("button, a[data-open], a[data-open-check], a[data-act]");
  if (!e.target.closest(".lang-dd,.ms-dd")) closeAllDropdowns();
  if (!b) return;
  if (ignoreClick) {
    if (b.tagName === "A") e.preventDefault();
    return;
  }
  const d = b.dataset;
  if ("langToggle" in d || "ddToggle" in d) {
    const dd = b.closest(".lang-dd,.ms-dd"), pop = $(".lang-pop,.ms-dd-pop", dd);
    const open = pop.hidden;
    closeAllDropdowns();
    pop.hidden = !open;
    b.setAttribute("aria-expanded", String(open));
    if (open && dd.classList.contains("ms-dd")) {
      dd.classList.add("is-open");
      dd.closest(".setting-row")?.classList.add("dd-elevate");
      dd.closest(".place-setting-row")?.classList.add("dd-elevate");
      dd.closest("li")?.classList.add("dd-elevate");
      dd.closest(".panel")?.classList.add("dd-elevate");
      const btnRect = b.getBoundingClientRect?.();
      const popRect = pop.getBoundingClientRect?.();
      const sheet = !dd.closest("#addPlaceModal") ? dd.closest(".sheet") : null;
      const sheetRect = sheet?.getBoundingClientRect?.();
      const minTop = sheetRect ? Math.max(sheetRect.top + 8, 8) : 8;
      const maxBot = sheetRect ? Math.min(sheetRect.bottom - 8, (globalThis.innerHeight || 900) - 8) : (globalThis.innerHeight || 900) - 8;
      if (btnRect && popRect) {
        const spaceBelow = maxBot - btnRect.bottom - 8;
        const spaceAbove = btnRect.top - minTop - 8;
        if (popRect.height > spaceBelow && spaceAbove > spaceBelow) {
          dd.classList.add("flip-up");
          pop.style.maxHeight = `${Math.max(115, Math.min(240, spaceAbove))}px`;
        } else {
          pop.style.maxHeight = `${Math.max(115, Math.min(240, spaceBelow))}px`;
        }
      }
    }
    return;
  }
  if (d.setLang) {
    lang = d.setLang;
    pref("lang", lang);
    syncPrefsToState();
    $$(".lang-pop").forEach(p => p.hidden = true);
    $$("[data-lang-toggle]").forEach(tbtn => tbtn.setAttribute("aria-expanded", "false"));
    render();
    if (dlg.open && openId) showMed(openId);
    return;
  }
  if (d.whoId && session && state) {
    $("#whoPop").hidden = true;
    $("#whoBtn").setAttribute("aria-expanded", "false");
    state.me = +d.whoId;
    run = null;
    save();
    return render();
  }
  if ("ddVal" in d) {
    const dd = b.closest(".ms-dd");
    const pop = $(".ms-dd-pop", dd), btn = $(".ms-dd-btn", dd);
    closeAllDropdowns();
    btn.textContent = b.textContent;
    $$(".ms-dd-pop button", dd).forEach(opt => opt.setAttribute("aria-current", opt === b ? "true" : "false"));
    const hid = $("input[type=hidden]", dd);
    if (hid) {
      hid.value = d.ddVal;
      hid.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (d.personSelect && session && state) {
      personFilter = d.ddVal;
      if (personFilter !== "all" && place !== "all") {
        const all = places(), here = state.meds.some(m => m.location === all[place] && matches(m)), hit = state.meds.find(matches);
        swing = !here && !!hit;
        if (swing) place = all.indexOf(hit.location);
      } else swing = false;
      render();
      return;
    }
    if (d.kind && session && state && canEdit()) {
      state.placeKinds[d.kind] = d.ddVal;
      logIt(`updated storage condition for ${d.kind}`);
      save(); render();
    }
    return;
  }
  if (d.authTab) { authMode = d.authTab; authBusy = ""; authErr = ""; return dlg.open ? openDialog(authMarkup()) : render(); }
  if (b.id === "signOut") return actions.signOut();
  if (d.easy) { easy = d.easy; pref("easy", easy); syncPrefsToState(); return render(); }
  if (d.sound) { sound = d.sound; pref("sound", sound); syncPrefsToState(); beep(660); return render(); }
  if (d.size) { size = d.size; pref("size", size); syncPrefsToState(); return render(); }
  if (d.warnDays) { warnDays = +d.warnDays; pref("warnDays", String(warnDays)); syncPrefsToState(); return render(); }
  if (d.toggleRole && session && state && canEdit()) {
    const m = state.members.find(x => x.id === +d.toggleRole);
    const editCnt = state.members.filter(x => x.role === "edit").length;
    if (m && (m.role === "view" || editCnt > 1)) {
      m.role = m.role === "edit" ? "view" : "edit";
      logIt(`changed ${m.name} role to ${m.role}`);
      save(); render();
    }
    return;
  }
  if (d.delMember && session && state && canEdit() && state.members.length > 1) {
    const m = state.members.find(x => x.id === +d.delMember);
    if (!m) return;
    const remainingEditors = state.members.filter(x => x.id !== m.id && x.role === "edit");
    if (!remainingEditors.length) return toast("Keep at least one member who can update.");
    state.members = state.members.filter(x => x.id !== m.id);
    if (state.me === m.id) state.me = state.members[0].id;
    logIt(`removed ${m.name}`);
    save(); render(); toast(`Removed ${m.name}`);
    return;
  }
  if (d.act === "openAuth") return actions.openAuth(0, b);
  if (d.act === "close" && (!session || !state)) return dlg.close();
  if (d.act === "signInDemo") return actions.signInDemo();
  if (d.act === "googleSignIn") return actions.googleSignIn();
  if (b.id === "iqSearchBtn" && session && state) { clearTimeout(iqTimer); return searchLiveInfo(true); }
  if (d.landStory) {
    const dir = +d.landStory;
    landStoryIdx = (landStoryIdx + dir + landStories.length) % landStories.length;
    render();
    const sc = $("#storyCard");
    if (sc && globalThis.gsap && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      globalThis.gsap.fromTo(sc, { opacity: 0.35, rotationY: dir * 16, scale: 0.97, transformPerspective: 1000 }, { opacity: 1, rotationY: 0, scale: 1, duration: 0.42, ease: "power3.out", clearProps: "transform" });
    }
    return;
  }
  if (!session || !state) return;
  if (d.quickAdd && canEdit()) {
    const p = PRESETS.find(x => x.name === d.quickAdd);
    if (!p) return;
    const dt = new Date(); dt.setDate(1); dt.setMonth(dt.getMonth() + 12);
    const exp = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const loc = p.form === "Drops" ? "Bedroom drawer" : (places()[0] || "Kitchen cabinet");
    commit(`added ${p.name}`, () => state.meds.push({ id: Date.now(), name: p.name, ref: p.ref, strength: p.strength, form: p.form, qty: p.qty, unit: p.unit, low: p.low, expiry: exp, opened: "", location: loc, rx: p.rx, forWhom: "Everyone", notes: "", photo: "" }), `${p.name} added`);
    return;
  }
  if (d.infoInhome) {
    infoInHomeOnly = !infoInHomeOnly;
    return render();
  }
  if (d.infoQuick !== undefined) {
    infoInHomeOnly = false;
    infoQuery = d.infoQuick;
    liveInfoResults = []; liveInfoErr = ""; liveInfoQueryDone = "";
    render();
    return;
  }
  if (d.infoRef) {
    infoSel = d.infoRef;
    refreshInfoGrid(true);
    return;
  }
  if (d.shopToggle && canEdit()) {
    const m = byId(+d.shopToggle);
    if (!m) return;
    if (inShoppingList(m)) {
      if ((state.shopExtra || []).some(x => x.medId === m.id)) {
        state.shopExtra = state.shopExtra.filter(x => x.medId !== m.id);
      } else {
        state.shopHide = [...new Set([...(state.shopHide || []), m.id])];
      }
      save(); render(); toast(t("Removed from shopping list"));
    } else {
      spawnClickSpark(e.clientX, e.clientY);
      if ((state.shopHide || []).includes(m.id) && (isLow(m) || isExpired(m))) {
        state.shopHide = state.shopHide.filter(id => id !== m.id);
      } else {
        state.shopExtra.unshift({ id: Date.now(), medId: m.id, name: `${m.name}${m.strength ? ` ${m.strength}` : ""}`, note: `${m.qty} ${unitLabel(m.unit)}`, rx: !!m.rx, done: false });
      }
      beep(620, 860, .07); save(); render(); toast(t("Added to shopping list"));
    }
    return;
  }
  if (d.shopEdit && canEdit()) return showEditShopModal(+d.shopEdit);
  if (d.shopRmAuto && canEdit()) {
    const medId = +d.shopRmAuto;
    const m = byId(medId);
    commit(`removed ${m?.name || "item"} from shopping list`, () => {
      state.shopHide = [...new Set([...(state.shopHide || []), medId])];
    }, t("Removed from shopping list"));
    return;
  }
  if (d.shopRmExtra && canEdit()) {
    const extraId = +d.shopRmExtra;
    const x = (state.shopExtra || []).find(i => i.id === extraId);
    commit(`removed ${x?.name || "item"} from shopping list`, () => {
      state.shopExtra = state.shopExtra.filter(i => i.id !== extraId);
    }, t("Removed from shopping list"));
    return;
  }
  if (d.homeAttn || b.id === "headAlerts") { place = issues().length ? "attn" : "all"; history.replaceState(null, "", "#cabinet"); return render(); }
  if (d.phFilter) { homeFilter = d.phFilter; return refreshHomeFiltered(); }
  if (d.phSearch) {
    const box = $("#phSearchBox"), inp = $("#phHomeSearch");
    if (homeSearchOpen && homeQuery.trim()) { inp?.focus(); inp?.select?.(); return; }
    homeSearchOpen = !homeSearchOpen;
    if (box) box.classList.toggle("is-open", homeSearchOpen);
    if (inp) inp.tabIndex = homeSearchOpen ? 0 : -1;
    b.setAttribute("aria-expanded", String(homeSearchOpen));
    if (homeSearchOpen) setTimeout(() => inp?.focus(), 140);
    return;
  }
  if (d.homePlace !== undefined) { place = +d.homePlace; history.replaceState(null, "", "#cabinet"); return render(); }
  if (d.quickUse) { spawnClickSpark(e.clientX, e.clientY); beep(900, 180); return takeOne(+d.quickUse, undefined, false); }
  if (d.cabView) { const prevC = cabView; cabView = d.cabView; render(); return triggerStageMotion(cabView === "list" && prevC === "cards" ? 1 : -1); }
  if (d.cabStatus) {
    statusFilter = d.cabStatus;
    if (statusFilter !== "all") place = "all";
    render();
    return triggerStageMotion(1);
  }
  if (d.open) { e.preventDefault(); beep(600, 760, .06); return showMed(+d.open); }
  if (d.place) {
    const order = [...places().map((_, i) => String(i)), "all", "attn"];
    const prevIdx = order.indexOf(String(place));
    place = (d.place === "all" || d.place === "attn") ? d.place : +d.place;
    const nextIdx = order.indexOf(String(place));
    swing = true; beep(180, 320, .2); render();
    return triggerStageMotion(prevIdx !== -1 && nextIdx !== -1 && nextIdx < prevIdx ? -1 : 1);
  }
  if (d.person !== undefined) {
    personFilter = d.person;
    if (personFilter !== "all" && place !== "all") {
      const all = places(), here = state.meds.some(m => m.location === all[place] && matches(m)), hit = state.meds.find(matches);
      swing = !here && !!hit;
      if (swing) place = all.indexOf(hit.location);
    } else swing = false;
    render();
    return;
  }
  if (d.preset) {
    const p = PRESETS.find(x => x.name === d.preset), form = $("#medForm", dlg);
    if (p && form) applyPreset(form, p, +form.dataset.id || 0);
    return;
  }
  if (d.expAdd) {
    const dt = new Date(); dt.setDate(1); dt.setMonth(dt.getMonth() + +d.expAdd);
    const form = $("#medForm", dlg);
    if (form) form.expiry.value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    return;
  }
  if (d.openToday) {
    const form = $("#medForm", dlg);
    if (form) form.opened.value = localToday();
    return;
  }
  if (d.pop) { spawnClickSpark(e.clientX, e.clientY); b.classList.add("popping"); b.disabled = true; beep(900, 180); const id = openId; return void setTimeout(() => takeOne(id, +d.pop), 230); }
  if (d.move) { const id = openId; move(id, places()[+d.move]); return showMed(id); }
  if (d.step) { run.count = Math.max(0, run.count + +d.step); $("#count").value = run.count; return beep(500 + 100 * +d.step, 500, .05); }
  if (d.member) { state.me = +d.member; save(); return render(); }
  if (d.openCheck !== undefined) {
    e.preventDefault();
    const loc = places()[+d.openCheck];
    if (!canEdit() || !loc || !state.meds.some(m => m.location === loc)) { run = null; return showCheckModal(); }
    return startCheck(loc);
  }
  if (d.check) return startCheck(places()[+d.check]);
  if (d.act) { e.preventDefault(); actions[d.act](+d.id, b); }
});
document.addEventListener("input", e => {
  if (!session || !state) return;
  if (e.target.id === "q") { query = e.target.value; searchChanged(); }
  if (e.target.id === "phHomeSearch") { homeQuery = e.target.value; refreshHomeFiltered(); }
  if (e.target.id === "iq") {
    infoQuery = e.target.value;
    infoInHomeOnly = false;
    refreshInfoGrid(false);
    clearTimeout(iqTimer);
    if (infoQuery.trim().length >= 3) iqTimer = setTimeout(() => searchLiveInfo(false), 480);
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target?.id === "iq" && session && state) {
    e.preventDefault();
    clearTimeout(iqTimer);
    searchLiveInfo(true);
  }
  if (e.key === "Escape" && e.target?.id === "phHomeSearch" && session && state) {
    homeQuery = ""; homeSearchOpen = false;
    e.target.value = ""; e.target.tabIndex = -1;
    $("#phSearchBox")?.classList.remove("is-open");
    $("#phSearchToggle")?.setAttribute("aria-expanded", "false");
    refreshHomeFiltered();
  }
});
document.addEventListener("change", e => {
  if (!session || !state) return;
  if (e.target.id === "restoreFile") {
    const file = e.target.files?.[0];
    if (file) file.text().then(txt => { const ta = $("#paste", dlg); if (ta) ta.value = txt; }).catch(() => { });
  }
  if (e.target.id === "who") { state.me = +e.target.value; run = null; save(); render(); }
  if (e.target.dataset.kind) {
    if (!canEdit()) return;
    state.placeKinds[e.target.dataset.kind] = e.target.value;
    logIt(`updated storage condition for ${e.target.dataset.kind}`);
    save(); render();
  }
  if (e.target.dataset.buy) { const id = +e.target.dataset.buy; e.target.checked ? bought.add(id) : bought.delete(id); e.target.closest("li").classList.toggle("done", e.target.checked); if (e.target.checked) beep(700, 1000); }
  if (e.target.dataset.buyExtra) {
    const x = (state.shopExtra || []).find(i => i.id === +e.target.dataset.buyExtra);
    if (x) { x.done = e.target.checked; e.target.closest("li").classList.toggle("done", x.done); save(); if (x.done) beep(700, 1000); }
  }
});
document.addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, d = new FormData(f);
  const failAuth = msg => {
    authBusy = "";
    authErr = msg;
    if (dlg.open) openDialog(authMarkup());
    else render();
  };
  if (f.id === "codeLoginForm") {
    const code = (d.get("code") || "").trim().toUpperCase();
    const memberName = (d.get("memberName") || "").trim();
    authBusy = "code"; authErr = "";
    if (dlg.open) openDialog(authMarkup());
    try {
      const auth = readAuth();
      const entry = Object.entries(auth.households).find(([, h]) => h.code === code);
      let sess, hh, loaded;
      if (entry) {
        const [hhId, foundHh] = entry;
        hh = foundHh;
        sess = { type: "user", userId: "code_" + hhId, hhId };
        loaded = loadHousehold(sess);
      } else if (code === DEMO_CODE) {
        hh = { name: "Demo Home", code: DEMO_CODE };
        sess = { type: "demo" };
        loaded = loadHousehold(sess);
      } else if (firebaseConfigured()) {
        try {
          const cloudJoin = await joinCloudByCode(code, memberName);
          if (cloudJoin) {
            hh = { name: cloudJoin.hhName, code: cloudJoin.code };
            sess = { type: "cloud", userId: cloudJoin.uid, hhId: cloudJoin.hhId, hhName: cloudJoin.hhName, code: cloudJoin.code, ownerUid: cloudJoin.ownerUid, uidFallbackAnon: cloudJoin.uidFallbackAnon, memberName };
            loaded = cloudJoin.state;
          }
        } catch (err) {
          if (err?.code === "ANON_OR_AUTH_REQUIRED" || err?.code === "permission-denied") {
            pendingJoinCode = code;
            pendingJoinName = memberName;
            return failAuth(`Click "Continue with Google & Join ${code}" below (or enable Anonymous Auth in Firebase Console for 1-step code sign-in).`);
          }
          return failAuth("Could not verify cloud code. Check Firebase setup or try AZSH57.");
        }
      }
      if (!sess) {
        return failAuth(firebaseConfigured()
          ? "Family code not found. Check the 6-character code or try AZSH57."
          : "Family code not found on this browser. Try demo code AZSH57.");
      }
      if (!loaded) return failAuth("Household data could not be loaded.");
      if (memberName) {
        const existing = loaded.members.find(m => m.name.toLowerCase() === memberName.toLowerCase());
        if (existing) loaded.me = existing.id;
        else {
          const nextId = Math.max(0, ...loaded.members.map(m => m.id)) + 1;
          loaded.members.push({ id: nextId, name: memberName, role: "edit" });
          loaded.me = nextId;
        }
      }
      authBusy = ""; authErr = "";
      if (dlg.open) dlg.close();
      setSession(sess);
      state = loaded;
      applyPrefsFromState(state);
      save();
      if (sess.type === "cloud") subscribeCloudHousehold(sess.hhId);
      place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
      if (!pendingShare) history.replaceState(null, "", "#home");
      render();
      toast(`Signed in to ${hh.name}`);
      if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
      return;
    } finally {
      if (authBusy) { authBusy = ""; if (dlg.open && !session) openDialog(authMarkup()); }
    }
  }
  if (f.id === "loginForm") {
    const username = (d.get("username") || "").trim().toLowerCase();
    const password = String(d.get("password") || "");
    authBusy = "login"; authErr = "";
    if (dlg.open) openDialog(authMarkup());
    try {
      const cloudEmail = toCloudEmail(username);
      if (firebaseConfigured()) {
        try {
          const fb = await ensureFirebase();
          if (fb?.signInWithEmailAndPassword) {
            const cred = await fb.signInWithEmailAndPassword(fb.auth, cloudEmail, password);
            const u = cred.user;
            const uName = (u.displayName || username.split("@")[0] || "Member").slice(0, 36);
            const userSnap = await fb.getDoc(fb.doc(fb.db, "users", u.uid));
            let hhId, hhName, code, ownerUid = u.uid, loaded;
            if (userSnap.exists() && userSnap.data()?.hhId) {
              hhId = userSnap.data().hhId;
              const hhSnap = await fb.getDoc(fb.doc(fb.db, "households", hhId));
              if (hhSnap.exists()) {
                const hd = hhSnap.data();
                hhName = hd.name || `${uName}'s Home`;
                code = hd.code || generateFamilyCode();
                ownerUid = hd.ownerUid || u.uid;
                loaded = normalizeState(hd.state) || emptyHousehold(uName);
              }
            }
            if (!loaded) {
              hhId = "hh_" + u.uid.slice(0, 12);
              hhName = `${uName}'s Home`;
              code = generateFamilyCode();
              loaded = emptyHousehold(uName);
              await fb.setDoc(fb.doc(fb.db, "households", hhId), { name: hhName, code, ownerUid, state: loaded, updatedAt: Date.now(), updatedBy: uName });
              await fb.setDoc(fb.doc(fb.db, "codes", code), { hhId, name: hhName });
              await fb.setDoc(fb.doc(fb.db, "users", u.uid), { hhId, name: uName, email: cloudEmail, updatedAt: Date.now() }, { merge: true });
            }
            const sess = { type: "cloud", userId: u.uid, hhId, hhName, code, ownerUid, email: cloudEmail, memberName: uName };
            authBusy = ""; authErr = "";
            if (dlg.open) dlg.close();
            setSession(sess);
            state = loaded;
            applyPrefsFromState(state);
            try { localStorage.setItem(hhStorageKey(sess), JSON.stringify(state)); } catch (e) { }
            subscribeCloudHousehold(hhId);
            place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
            if (!pendingShare) history.replaceState(null, "", "#home");
            render();
            toast(`Welcome back, ${uName}`);
            if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
            return;
          }
        } catch (err) {
          const code = err?.code || "";
          if (code === "auth/too-many-requests") {
            return failAuth("Too many failed attempts. Wait a moment or use Continue with Google.");
          }
          if (code === "auth/network-request-failed") {
            return failAuth("Network error contacting Firebase. Check your connection.");
          }
          if (code === "auth/operation-not-allowed") {
            const auth = readAuth();
            const passHash = await hashSecret(password);
            if (!auth.users.some(u => u.username === username && u.passHash === passHash)) {
              return failAuth("Enable Email/Password in Firebase Auth Console, or use Continue with Google.");
            }
          }
          if (code !== "auth/wrong-password" && code !== "auth/invalid-credential" && code !== "auth/user-not-found" && code !== "auth/operation-not-allowed") {
            return failAuth(err?.message || "Cloud sign-in failed.");
          }
        }
      }
      const auth = readAuth();
      const passHash = await hashSecret(password);
      const user = auth.users.find(u => u.username === username && u.passHash === passHash);
      if (!user) return failAuth("Invalid email/username or password.");
      const sess = { type: "user", userId: user.id, hhId: user.hhId };
      const loaded = loadHousehold(sess);
      if (!loaded) return failAuth("Household data for this account could not be found.");
      const memberMatch = loaded.members.find(m => m.name.toLowerCase() === user.name.toLowerCase());
      if (memberMatch) loaded.me = memberMatch.id;
      authBusy = ""; authErr = "";
      if (dlg.open) dlg.close();
      setSession(sess);
      state = loaded;
      place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
      if (!pendingShare) history.replaceState(null, "", "#home");
      render();
      toast(`Welcome back, ${user.name}`);
      if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
      return;
    } finally {
      if (authBusy) { authBusy = ""; if (dlg.open && !session) openDialog(authMarkup()); }
    }
  }
  if (f.id === "signupForm") {
    const fullName = (d.get("fullName") || "").trim();
    const username = (d.get("username") || "").trim().toLowerCase();
    const password = String(d.get("password") || "");
    const hhName = (d.get("householdName") || "").trim() || `${fullName}'s Home`;
    const joinCode = (d.get("joinCode") || "").trim().toUpperCase();
    if (!fullName || !username || password.length < 4) return failAuth("Enter name, username, and a 4+ character password.");
    authBusy = "signup"; authErr = "";
    if (dlg.open) openDialog(authMarkup());
    try {
      const cloudEmail = toCloudEmail(username);
      if (firebaseConfigured()) {
        try {
          const fb = await ensureFirebase();
          if (fb?.createUserWithEmailAndPassword) {
            const cred = await fb.createUserWithEmailAndPassword(fb.auth, cloudEmail, password);
            const u = cred.user;
            let hhId, finalHhName = hhName, code, ownerUid = u.uid, loaded;
            if (joinCode) {
              const joined = await joinCloudByCode(joinCode, fullName, u.uid);
              if (!joined) return failAuth("Cloud household code not found.");
              hhId = joined.hhId; finalHhName = joined.hhName; code = joined.code; ownerUid = joined.ownerUid || u.uid; loaded = joined.state;
            } else {
              hhId = "hh_" + u.uid.slice(0, 12);
              code = generateFamilyCode();
              loaded = emptyHousehold(fullName);
              await fb.setDoc(fb.doc(fb.db, "households", hhId), { name: finalHhName, code, ownerUid, state: loaded, updatedAt: Date.now(), updatedBy: fullName });
              await fb.setDoc(fb.doc(fb.db, "codes", code), { hhId, name: finalHhName });
              await fb.setDoc(fb.doc(fb.db, "users", u.uid), { hhId, name: fullName, email: cloudEmail, updatedAt: Date.now() }, { merge: true });
            }
            const sess = { type: "cloud", userId: u.uid, hhId, hhName: finalHhName, code, ownerUid, email: cloudEmail, memberName: fullName };
            authBusy = ""; authErr = "";
            if (dlg.open) dlg.close();
            setSession(sess);
            state = loaded;
            try { localStorage.setItem(hhStorageKey(sess), JSON.stringify(state)); } catch (e) { }
            subscribeCloudHousehold(hhId);
            place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
            if (!pendingShare) history.replaceState(null, "", "#home");
            render();
            toast(`Account created for ${fullName}`);
            if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
            return;
          }
        } catch (err) {
          const code = err?.code || "";
          if (code === "auth/weak-password") {
            return failAuth("Use at least 6 characters in your password for cloud sync.");
          }
          if (code === "auth/email-already-in-use") {
            return failAuth("An account with this email or username already exists. Sign in instead.");
          }
          if (code === "auth/invalid-email") {
            return failAuth("Enter a valid email address or simple username (letters/numbers).");
          }
          if (code === "auth/operation-not-allowed") {
            return failAuth("Enable Email/Password in Firebase Auth Console, or use Continue with Google.");
          }
          return failAuth(err?.message || "Could not create cloud account.");
        }
      }
      const auth = readAuth();
      if (auth.users.some(u => u.username === username)) return failAuth("An account with that email or username already exists.");
      let hhId = "";
      let hhState = null;
      if (joinCode) {
        const entry = Object.entries(auth.households).find(([, h]) => h.code === joinCode);
        if (!entry) return failAuth("Household code not found on this browser.");
        hhId = entry[0];
        hhState = loadHousehold({ type: "user", hhId }) || emptyHousehold(fullName);
        if (!hhState.members.some(m => m.name.toLowerCase() === fullName.toLowerCase())) {
          const nextId = Math.max(0, ...hhState.members.map(m => m.id)) + 1;
          hhState.members.push({ id: nextId, name: fullName, role: "edit" });
          hhState.me = nextId;
        }
      } else {
        hhId = "hh_" + Date.now();
        const code = generateFamilyCode(auth);
        auth.households[hhId] = { name: hhName, code };
        hhState = emptyHousehold(fullName);
      }
      const userId = "u_" + Date.now();
      const passHash = await hashSecret(password);
      auth.users.push({ id: userId, name: fullName, username, passHash, hhId });
      writeAuth(auth);
      const sess = { type: "user", userId, hhId };
      authBusy = ""; authErr = "";
      setSession(sess);
      state = hhState;
      save();
      if (dlg.open) dlg.close();
      place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
      if (!pendingShare) history.replaceState(null, "", "#home");
      render();
      toast(`Account created for ${fullName}`);
      if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
      return;
    } finally {
      if (authBusy) { authBusy = ""; if (dlg.open && !session) openDialog(authMarkup()); }
    }
  }
  if (!session || !state || !canEdit()) return;
  if (f.dataset.shopAddForm) {
    const name = (d.get("name") || "").trim();
    if (!name) return;
    state.shopExtra.unshift({ id: Date.now(), medId: 0, name, note: "", rx: false, done: false });
    logIt(`added ${name} to shopping list`);
    beep(620, 860, .07); save(); render(); toast(t("Added to shopping list"));
    return;
  }
  if (f.id === "shopEditForm") {
    const extraId = +f.dataset.extraId;
    const x = (state.shopExtra || []).find(i => i.id === extraId);
    const name = (d.get("name") || "").trim();
    if (!x || !name) return;
    x.name = name;
    x.note = (d.get("note") || "").trim();
    x.rx = d.has("rx");
    dlg.close(); save(); render(); toast(t("Saved"));
    return;
  }
  if (f.id === "careContactForm") {
    state.careContact = { doctor: (d.get("doctor") || "").trim(), phone: (d.get("phone") || "").trim() };
    save(); render(); toast(t("Saved"));
    return;
  }
  if (f.id === "addMember") { const name = d.get("name").trim(); if (!name) return; state.members.push({ id: Date.now(), name, role: d.get("role") }); logIt(`added ${name}`); }
  if (f.id === "addPlace" || f.id === "addPlaceModal") {
    const p = d.get("place").trim();
    if (!p || state.locations.includes(p)) return toast("That place is already listed.");
    state.locations.push(p);
    state.placeKinds[p] = d.get("kind") || "dry";
    if (f.id === "addPlaceModal") { place = places().indexOf(p); dlg.close(); }
    logIt(`added the storage place ${p}`);
  }
  if (f.id === "medForm") {
    const id = +f.dataset.id, old = byId(id);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.get("expiry"))) return toast("Enter expiry as YYYY-MM.");
    if (!d.get("name").trim()) return toast("Enter the name on the pack.");
    let photo = d.get("removePhoto") === "1" ? "" : (old?.photo || "");
    const file = d.get("photo");
    if (file && file.size) { try { photo = await shrink(file); } catch (err) { return toast("That photo could not be opened."); } }
    const med = {
      id: old ? id : Date.now(),
      photo,
      rx: d.has("rx"),
      qty: Math.max(0, parseInt(d.get("qty"), 10) || 0),
      low: Math.max(0, parseInt(d.get("low"), 10) || 0),
      opened: (d.get("opened") || "").trim(),
      barcode: (d.get("barcode") || "").trim()
    };
    ["name", "ref", "strength", "form", "unit", "expiry", "location", "forWhom", "notes"].forEach(k => med[k] = d.get(k).trim());
    if (med.barcode) {
      state.barcodeMap = state.barcodeMap || {};
      const parsedBc = parseGs1Barcode(med.barcode);
      const entry = { name: med.name, ref: med.ref, strength: med.strength, form: med.form, qty: med.qty || 10, unit: med.unit, low: med.low, rx: med.rx, notes: med.notes || "" };
      state.barcodeMap[med.barcode] = entry;
      if (parsedBc.digits) state.barcodeMap[parsedBc.digits] = entry;
      if (session?.type === "cloud" && firebaseConfigured() && parsedBc.digits.length >= 8) {
        ensureFirebase().then(fb => fb?.auth?.currentUser && fb.setDoc(fb.doc(fb.db, "barcodes", parsedBc.digits), { ...entry, updatedAt: Date.now() }, { merge: true })).catch(() => { });
      }
    }
    if (!state.locations.includes(med.location)) state.locations.push(med.location);
    if (old) {
      if (med.qty > old.qty || med.form !== old.form) { delete old.pack; delete old.holes; }
      if (med.qty > old.qty || med.expiry !== old.expiry) {
        bought.delete(id);
        state.shopHide = (state.shopHide || []).filter(h => h !== id);
        state.shopExtra = (state.shopExtra || []).filter(x => x.medId !== id);
      }
      Object.assign(old, med);
    } else state.meds.push(med);
    logIt(`${old ? "updated" : "added"} ${med.name}`);
    place = Math.max(0, places().indexOf(med.location));
    dlg.close(); toast(t("Saved")); beep(520, 880);
  }
  save(); render();
});
window.addEventListener("hashchange", () => {
  if (location.hash.startsWith("#share=")) return checkIncomingShare();
  if (!session || !state) return;
  window.speechSynthesis?.cancel(); speakingBtn = null;
  endDrag(false); if (dlg.open) dlg.close();
  run = null; swing = current() === "cabinet"; render();
});
checkIncomingShare();
render();
const bootEl = $("#bootLoader");
if (bootEl) setTimeout(() => bootEl.classList?.add("is-done"), 160);
