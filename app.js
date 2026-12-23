"use strict";
const KEY = "medishelf.v1";
const AUTH_KEY = "medishelf.auth.v1";
const SESSION_KEY = "medishelf.session.v1";
const HH_PREFIX = "medishelf.hh.";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- state & auth ---------- */
let state = null, session = null, authMode = "login", authErr = "", pendingShare = "";
let lang = "en", size = "1", sound = "on", easy = "off", query = "", infoQuery = "", infoSel = "paracetamol", personFilter = "all", cabView = "cards", run = null;
let place = 0, swing = true, openId = null, bought = new Set(), showSeniorTools = false, speakingBtn = null;
let landCat = "All", landQuery = "", landStoryIdx = 0, lastRoute = "", revealIO = null;
const landStories = [
  { name: "Multi-Room Homes", role: "Kitchen, bedroom & fridge tracking", quote: "Instead of opening three cupboards at night, anyone at home can check where strips are kept and whether moisture-sensitive tablets sit near kitchen steam." },
  { name: "Elderly Parents", role: "Easy Mode • English & हिन्दी", quote: "With A++ typography and Read Aloud in Hindi or English, parents never squint at small leaflet print—and can spot when eye drops pass their 28-day limit." },
  { name: "Family Caregivers", role: "Shared Family Code & Custom Rooms", quote: "A 6-character Family Code lets relatives share one live inventory, organise custom shelves or drawers, and avoid buying duplicate salts at the chemist." }
];
const landItems = [
  { id: 1, room: "Kitchen cabinet", cat: "Tablets", ref: "paracetamol", name: "Dolo 650", salt: "Paracetamol 650 mg", form: "Tablet", qty: 5, unit: "tablets", rx: false, exp: "Sep 2027", tag: ["warn", "Warm / steam risk"], rule: "Store cool & dry — kitchen steam degrades strips faster.", canPop: true },
  { id: 2, room: "Kitchen cabinet", cat: "First Aid", ref: "ors", name: "ORS sachets", salt: "Oral rehydration salts", form: "Sachet", qty: 2, unit: "sachets", rx: false, exp: "Nov 2027", tag: ["warn", "Running low"], rule: "Mix whole sachet in 1 L boiled cooled water; low stock (<= 2).", canPop: true },
  { id: 3, room: "Bedroom drawer", cat: "Drops", ref: "artificial_tears", name: "Refresh Tears", salt: "Carboxymethylcellulose 0.5%", form: "Drops", qty: 1, unit: "bottle", rx: false, exp: "22d opened", tag: ["warn", "Opened soon"], rule: "Eye drops expire 28 days after opening, regardless of box year.", canPop: false },
  { id: 4, room: "Bedroom drawer", cat: "Tablets", ref: "pantoprazole", name: "Pan 40", salt: "Pantoprazole 40 mg", form: "Tablet", qty: 10, unit: "tablets", rx: true, exp: "Expired", tag: ["bad", "Expired"], rule: "Expired pack — set aside for pharmacy disposal. Do not use.", canPop: false },
  { id: 5, room: "Bedroom drawer", cat: "Tablets", ref: "paracetamol", name: "Crocin Advance", salt: "Paracetamol 500 mg", form: "Tablet", qty: 10, unit: "tablets", rx: false, exp: "Jan 2028", tag: ["ok", "In date"], rule: "Same active salt (Paracetamol) as Dolo 650 in Kitchen cabinet.", canPop: true },
  { id: 6, room: "Fridge door", cat: "Fridge", ref: "metformin", name: "Metformin SR", salt: "Metformin 500 mg", form: "Tablet", qty: 14, unit: "tablets", rx: true, exp: "Aug 2027", tag: ["warn", "Storage check"], rule: "Usually room temperature unless label says fridge; keep cool & dry.", canPop: true },
  { id: 7, room: "Bedroom drawer", cat: "Syrups", ref: "dextromethorphan", name: "Cough Syrup", salt: "Dextromethorphan HBr", form: "Syrup", qty: 1, unit: "bottle", rx: false, exp: "14d opened", tag: ["ok", "In date"], rule: "Use dosing cup only; track 28–60 day limit after opening.", canPop: false },
  { id: 8, room: "Travel pouch", cat: "First Aid", ref: "cetirizine", name: "Cetirizine 10mg", salt: "Cetirizine 10 mg", form: "Tablet", qty: 8, unit: "tablets", rx: false, exp: "Dec 2027", tag: ["ok", "In date"], rule: "May cause drowsiness; avoid leaving in warm car travel bags.", canPop: true }
];
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function readAuth() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUTH_KEY));
    if (raw && Array.isArray(raw.users) && raw.households) return raw;
  } catch (e) {}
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
    checks: {},
    log: []
  };
}
function normalizeState(s) {
  if (!s || !Array.isArray(s.meds)) return null;
  if (!Array.isArray(s.disposal)) s.disposal = [];
  if (!s.placeKinds || typeof s.placeKinds !== "object") s.placeKinds = {};
  if (!Array.isArray(s.locations) || !s.locations.length) s.locations = ["Kitchen cabinet", "Bedroom drawer", "Fridge door", "Travel pouch"];
  if (!Array.isArray(s.members) || !s.members.length) s.members = [{ id: 1, name: "Member", role: "edit" }];
  if (!s.checks) s.checks = {};
  if (!Array.isArray(s.log)) s.log = [];
  return s;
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
  } catch (e) {}
  if (sess.type === "demo") {
    const d = normalizeState(sampleData());
    try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) {}
    return d;
  }
  return null;
}
function setSession(sess) {
  session = sess;
  try {
    if (sess) localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    else localStorage.removeItem(SESSION_KEY);
  } catch (e) {}
}

try {
  lang = localStorage.getItem(KEY + ".lang") || "en";
  if (lang !== "hi") lang = "en";
  size = localStorage.getItem(KEY + ".size") || "1";
  sound = localStorage.getItem(KEY + ".sound") || "on";
  easy = localStorage.getItem(KEY + ".easy") || "off";
  const savedSess = JSON.parse(localStorage.getItem(SESSION_KEY));
  if (savedSess && (savedSess.type === "demo" || (savedSess.type === "user" && savedSess.hhId))) {
    const loaded = loadHousehold(savedSess);
    if (loaded) { session = savedSess; state = loaded; }
  }
} catch (e) { /* storage unavailable */ }

const toastEl = $("#toast");
function save() {
  $("button", toastEl)?.remove();
  const k = hhStorageKey();
  if (!k || !state) return;
  try { localStorage.setItem(k, JSON.stringify(state)); }
  catch (e) { toast(t("Could not save. Browser storage is full or blocked.")); }
}
function pref(k, v) { try { localStorage.setItem(KEY + "." + k, v); } catch (e) {} }

/* ---------- multilingual UI (English & natural Hindi) ---------- */
const HI = {
  "Using as":"प्रोफ़ाइल", "Home":"होम", "Cabinet":"अलमारी", "Info":"जानकारी", "Medicine info":"दवा की जानकारी", "Tidy up":"ध्यान दें", "Check":"जाँच", "Shelf check":"जगह जाँच", "Family":"परिवार", "Settings":"सेटिंग्स", "Family & settings":"परिवार और सेटिंग्स", "Preferences & backup":"पसंद और बैकअप",
  "Needs attention":"ध्यान देने वाली दवाएँ", "Your rooms":"घर की जगहें", "Quick actions":"जल्दी करें", "See all":"सभी देखें", "Open cabinet":"अलमारी खोलें",
  "Easy mode":"बड़ा और आसान मोड", "Sound on":"आवाज़ चालू", "Sound off":"आवाज़ बंद",
  "Verified salts":"दवा के मुख्य साल्ट", "Display & accessibility":"स्क्रीन और भाषा", "Account & backup":"खाता और बैकअप", "Backup & household data":"बैकअप और डेटा", "Quick guide":"जल्दी समझें", "Text size":"लिखावट का साइज", "Language":"भाषा", "Sound":"आवाज़",
  "Where is it?":"दवा कहाँ रखी है?", "Search by medicine name or salt":"दवा का नाम, साल्ट या व्यक्ति लिखकर खोजें",
  "Add medicine":"दवा जोड़ें", "All places":"सभी जगह", "All family":"पूरा परिवार", "Cards":"कार्ड", "List":"लिस्ट", "need attention":"पर ध्यान दें", "All packs OK":"सभी दवाएँ ठीक हैं",
  "Expired":"तारीख निकल गई", "Expires soon":"तारीख पास है", "Opened expired":"खुलने के बाद पुरानी", "Opened soon":"खुलने के बाद जल्द खत्म",
  "Running low":"कम बची है", "Out of stock":"खत्म हो गई", "Prescription":"पर्ची वाली दवा", "In date":"ठीक है", "Storage check":"रखने की जगह जाँचें",
  "Exp":"एक्सपायरी", "Stored in":"यहाँ रखी है", "Read aloud":"बोलकर सुनाएँ", "Stop reading":"सुनना बंद करें",
  "Edit":"बदलें", "Delete":"हटाएँ", "Close":"बंद करें", "Save":"सेव करें", "Cancel":"रद्द करें",
  "Uses and warnings":"किस काम आती है और सावधानी", "Back to the pack":"पैक पर वापस", "Uses":"किस काम आती है", "Warnings":"सावधानी",
  "Storage guide":"कहाँ और कैसे रखें", "Source":"जानकारी का स्रोत", "Move to":"यहाँ रखें", "Undo":"वापस लें",
  "Set aside for disposal":"फेंकने के लिए अलग रखें", "Disposal bag":"खराब दवा बैग", "Confirm disposed":"फेंक दिया — हटाएँ",
  "Cabinet readiness":"अलमारी की स्थिति", "Shopping list":"खरीदने की लिस्ट", "Copy list":"लिस्ट कॉपी करें", "Share / WhatsApp":"WhatsApp / शेयर करें",
  "Start check":"जाँच शुरू करें", "It is here":"यहाँ है", "Not found":"नहीं मिली", "Skip":"छोड़ें", "Back one":"पिछला",
  "Mark as opened today":"आज खोली — नोट करें", "Safe to use":"इस्तेमाल के लिए ठीक है", "Do not use":"इस्तेमाल न करें",
  "Take 1 out":"1 गोली निकालें", "Caregiver options":"अतिरिक्त विकल्प", "Print":"प्रिंट करें",
  "Search verified medicines or salts":"दवा या साल्ट का नाम खोजें", "In home":"घर में है", "Add to cabinet":"अलमारी में जोड़ें",
  "Storage checks":"रखने की जगह की जाँच", "Same salt in more than one pack":"एक ही साल्ट दो पैक में है",
  "Who is using MediShelf?":"अभी कौन देख रहा है?", "Recent changes":"हाल के बदलाव", "Storage places":"दवा रखने की जगहें",
  "Backup":"बैकअप", "Share household link":"परिवार का लिंक शेयर करें", "Copy link":"लिंक कॉपी करें",
  "Cool & dry":"ठंडी और सूखी जगह", "Warm / steam risk":"गर्मी या भाप वाली जगह", "Fridge (2-8°C)":"फ्रिज (2-8°C)", "Travel / heat risk":"सफर / गर्मी वाली जगह",
  "MediShelf does not suggest medicines or doses. Ask a doctor or pharmacist before taking anything. In an emergency in India, call 112.":"MediShelf कोई दवा या डोज़ नहीं बताता। दवा लेने से पहले डॉक्टर या केमिस्ट से पूछें। इमरजेंसी में 112 पर कॉल करें।",
  "Prototype: data is saved only in this browser.":"प्रोटोटाइप: डेटा सिर्फ इसी ब्राउज़र में सेव रहता है।",
  "Local prototype: accounts and demo data are saved in this browser.":"यह लोकल प्रोटोटाइप है: अकाउंट और डेटा सिर्फ इसी ब्राउज़र में सेव रहता है।",
  "Sign in":"साइन इन करें", "Create account":"नया अकाउंट बनाएँ", "Family code":"फैमिली कोड", "Sign in with family code":"फैमिली कोड से खोलें", "Your name (optional)":"आपका नाम (ज़रूरी नहीं)", "Copy code":"कोड कॉपी करें", "Sign out":"साइन आउट", "Sign in as Demo User":"डेमो अकाउंट से खोलें",
  "Email or username":"ईमेल या यूज़रनेम", "Password":"पासवर्ड", "Your name":"आपका नाम",
  "Household name (optional)":"घर का नाम (ज़रूरी नहीं)", "Join household code (optional)":"जुड़ने के लिए फैमिली कोड (ज़रूरी नहीं)",
  "Reset demo data":"डेमो डेटा रीसेट करें", "Local Demo User":"लोकल डेमो यूज़र", "Household":"घर / परिवार",
  "Organise medicines across your home":"घर की सभी दवाएँ एक जगह संभालें",
  "Why MediShelf":"MediShelf क्यों", "How it works":"कैसे काम करता है",
  "Know where every medicine at home is kept.":"घर की हर दवा कहाँ रखी है, तुरंत जानें।",
  "Create household":"नया घर अकाउंट बनाएँ", "Try demo cabinet":"डेमो अलमारी देखें",
  "in date and stocked":"ठीक और स्टॉक में", "item":"दवा", "items":"दवाएँ", "Checked":"जाँचा गया", "Not checked yet":"अभी जाँच नहीं हुई",
  "Everything looks good":"सब कुछ ठीक है", "Nothing to buy.":"अभी कुछ खरीदना नहीं है।", "All clear":"सब ठीक",
  "Nothing is expired or close to expiry.":"कोई भी दवा खराब या एक्सपायर होने वाली नहीं है।",
  "For":"किसके लिए", "Everyone":"सबके लिए", "Restocked":"नया पैक आ गया", "Open":"खोलें",
  "Can update":"बदलाव कर सकते हैं", "View only":"सिर्फ देख सकते हैं", "Add person":"व्यक्ति जोड़ें", "Add place":"नई जगह जोड़ें",
  "Copy backup":"बैकअप कॉपी करें", "Restore backup":"बैकअप वापस लाएँ", "Remove all medicines":"सभी दवाएँ हटाएँ",
  "Used 1":"1 इस्तेमाल की", "Saved":"सेव हो गया",
  "Tap a pack to open it. Drag it (on a phone, press and hold) to move it.":"देखने के लिए पैक पर टैप करें। दूसरी जगह रखने के लिए खींचें।",
  "Tap a pack for big clear info and read-aloud.":"बड़ी साफ़ जानकारी और आवाज़ में सुनने के लिए पैक पर टैप करें।",
  "Nothing stored here yet. Add a medicine, or drag one in from another place.":"यहाँ अभी कोई दवा नहीं है। नई दवा जोड़ें या दूसरी जगह से लाएँ।",
  "Safety boundary:":"ज़रूरी सुरक्षा नियम:",
  "MediShelf provides general, sourced information only. It never recommends a medicine based on symptoms or suggests doses. Ask a doctor or pharmacist.":"MediShelf सिर्फ सामान्य जानकारी देता है। यह लक्षण देखकर कोई दवा या डोज़ नहीं बताता। सही सलाह के लिए डॉक्टर या केमिस्ट से पूछें।",
  "Stand at one storage place and go through its packs, one card at a time.":"एक जगह के पास खड़े होकर वहाँ की हर दवा एक-एक करके जाँचें।",
  "Name on the pack":"पैक पर लिखा नाम", "Salt printed on the pack":"पैक पर लिखा साल्ट", "Not listed, or a combination":"लिस्ट में नहीं, या मिक्स दवा है",
  "Strength":"पावर (mg/ml)", "Form":"प्रकार", "Quantity":"संख्या", "Counted in":"गिनती (गोली/बोतल)", "Tell me when it drops to":"कितनी बचने पर अलर्ट करें",
  "Expiry month":"एक्सपायरी का महीना", "Opened on (optional, for drops / syrups / tubes)":"कब खोली (ड्रॉप्स / सिरप / ट्यूब के लिए)",
  "Today":"आज", "Prescription medicine (often marked Rx or with a red line)":"डॉक्टर की पर्ची वाली दवा (अक्सर Rx या लाल निशान होता है)",
  "Photo of the pack (for identification & strip check)":"पैक की फोटो (पहचान के लिए)", "Note":"नोट",
  "Quick fill common packs:":"आम दवाएँ जल्दी भरें:", "Remove photo":"फोटो हटाएँ",
  "Needs refrigerator (2-8°C). Move to fridge.":"इसे फ्रिज (2-8°C) में रखना ज़रूरी है। फ्रिज में रखें।",
  "Warm or steam risk here. Keep in a cool, dry drawer away from stove/bathroom.":"यहाँ गर्मी या भाप लग सकती है। गैस/बाथरूम से दूर ठंडी, सूखी जगह रखें।",
  "Keep cool; avoid leaving in warm travel bags.":"ठंडी जगह रखें; धूप या गर्म बैग में न छोड़ें।",
  "Usually stored at room temperature — check label before refrigerating.":"आमतौर पर कमरे के तापमान पर रखी जाती है — फ्रिज में रखने से पहले लेबल पढ़ें।",
  "Do not use these. Move them to the disposal bag, then ask a pharmacist how to dispose of them.":"इन्हें इस्तेमाल न करें। खराब दवा बैग में डालें और केमिस्ट से पूछकर सही तरीके से फेंकें।",
  "Printed expiry within 60 days, or opened bottle nearing limit.":"एक्सपायरी 60 दिन के अंदर है, या खुली बोतल के इस्तेमाल का समय पूरा होने वाला है।",
  "Low or expired items. Tick them off at the shop. Check prescription items with the doctor or pharmacist.":"कम बची या एक्सपायर दवाएँ। दुकान से लेते समय टिक लगाएँ। पर्ची वाली दवा डॉक्टर से पूछकर ही लें।",
  "Keep separated from usable medicines and hand over to a pharmacy take-back or safe municipal disposal.":"इस्तेमाल की दवाओं से अलग रखें और केमिस्ट या सुरक्षित कचरा गाड़ी में दें।",
  "Hello,":"नमस्ते,", "across":"— कुल", "places":"जगहों में",
  "No expired strips, 28-day deadlines, or room warnings.":"कोई भी दवा एक्सपायर या गलत जगह पर नहीं रखी है।",
  "Add your first medicine pack or storage room to begin.":"शुरू करने के लिए अपनी पहली दवा या रखने की जगह जोड़ें।",
  "Changes made by anyone in the household appear here.":"परिवार में कोई भी बदलाव करेगा तो यहाँ दिखेगा।",
  "Medicine":"दवा", "Room":"जगह", "Issue":"क्या देखना है", "Action":"क्या करें",
  "Review expired strips, opened-bottle deadlines, unsafe storage rooms, duplicate salts, and what to restock.":"एक्सपायर दवाएँ, खुली बोतल की तारीख, गलत जगह और खत्म हो रही दवाएँ यहाँ देखें।",
  "Search verified general uses, warnings, and storage rules across common household salts.":"आम घरेलू दवाओं के साल्ट, सावधानी और रखने का सही तरीका यहाँ खोजें।",
  "Manage household members, storage places, display accessibility, and backups in one place.":"घर के सदस्य, रखने की जगह, भाषा, लिखावट साइज और बैकअप यहाँ से संभालें।",
  "Signed in as":"लॉग इन:", "Scale labels and buttons across the app.":"पूरे ऐप के अक्षर और बटन बड़े या छोटे करें।",
  "Larger cards with simplified pack details for seniors.":"बुज़ुर्गों के लिए बड़े कार्ड और आसान जानकारी।",
  "Switch UI, reference summaries, and Read Aloud voice.":"ऐप की भाषा और पढ़कर सुनाने की आवाज़ बदलें।",
  "Play gentle chimes when popping tablets or checking shelves.":"गोली निकालने या जाँच करने पर हल्की आवाज़ चलाएँ।",
  "Move your cabinet to another device or save a JSON copy.":"दूसरे फोन पर ले जाने के लिए लिंक या बैकअप कॉपी करें।",
  "Not reviewed by a pharmacist.":"फार्मासिस्ट द्वारा जाँचा हुआ नहीं है।",
  "Tap a tablet when you take one out of the strip.":"जब पत्ता इस्तेमाल करें तो निकाली गई गोली पर टैप करें।",
  "This pack is expired — do not use it.":"इस पैक की तारीख निकल चुकी है — इसे इस्तेमाल न करें।"
};

const t = s => (lang === "hi" && HI[s]) || s;
const locale = () => (lang === "hi" ? "hi-IN" : "en-IN");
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
const daysLeft = med => { const [y, m] = med.expiry.split("-").map(Number); const now = new Date(); now.setHours(0,0,0,0); return Math.round((new Date(y, m, 0) - now) / 864e5); };
const isBoxExpired = m => daysLeft(m) < 0;

function openStatus(m) {
  if (!m.opened || !/^\d{4}-\d{2}-\d{2}$/.test(m.opened)) return null;
  const r = ref(m);
  const limit = r?.openDays || (m.form === "Drops" ? 28 : m.form === "Syrup" ? 60 : m.form === "Ointment" ? 90 : 0);
  if (!limit) return null;
  const openedDate = new Date(m.opened + "T00:00:00");
  const now = new Date(); now.setHours(0,0,0,0);
  const daysAgo = Math.max(0, Math.round((now - openedDate) / 864e5));
  const left = limit - daysAgo;
  return { daysAgo, limit, left, expiredByOpen: left < 0, soonByOpen: left >= 0 && left <= 7 };
}
const isExpired = m => isBoxExpired(m) || !!openStatus(m)?.expiredByOpen;
const isSoon = m => !isExpired(m) && (daysLeft(m) <= 60 || !!openStatus(m)?.soonByOpen);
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
const matches = m => {
  if (!matchesPerson(m)) return false;
  if (!q()) return true;
  const r = ref(m), rt = refText(r);
  return [m.name, m.location, m.forWhom, r?.name, rt?.name, m.notes].join(" ").toLowerCase().includes(q());
};

function priorityTag(m) {
  const op = openStatus(m);
  if (isBoxExpired(m)) return `<span class="tag bad">${t("Expired")}</span>`;
  if (op?.expiredByOpen) return `<span class="tag bad">${t("Opened expired")}</span>`;
  if (isSoon(m)) return `<span class="tag warn">${op?.soonByOpen ? `${t("Opened soon")} (${op.left}d)` : t("Expires soon")}</span>`;
  if (m.qty <= 0) return `<span class="tag bad">${t("Out of stock")}</span>`;
  if (storageIssue(m)) return `<span class="tag warn">${t("Storage check")}</span>`;
  if (isLow(m)) return `<span class="tag warn">${t("Running low")}</span>`;
  return "";
}
function tags(m) {
  let h = "";
  const op = openStatus(m);
  if (isBoxExpired(m)) h += `<span class="tag bad">${t("Expired")}</span>`;
  else if (op?.expiredByOpen) h += `<span class="tag bad">${t("Opened expired")} (${op.daysAgo}d/${op.limit}d)</span>`;
  else if (isSoon(m)) h += `<span class="tag warn">${op?.soonByOpen ? `${t("Opened soon")} (${op.left}d)` : t("Expires soon")}</span>`;
  if (m.qty <= 0) h += `<span class="tag bad">${t("Out of stock")}</span>`;
  else if (isLow(m)) h += `<span class="tag warn">${t("Running low")}</span>`;
  if (storageIssue(m)) h += `<span class="tag info">${t("Storage check")}</span>`;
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
function item(m) {
  const hasFilter = q() || personFilter !== "all";
  const found = hasFilter ? (matches(m) ? "found" : "dim") : "";
  const canTake = !isExpired(m) && m.qty > 0 && canEdit();
  const pTag = priorityTag(m);
  const sub = easy === "on"
    ? `${m.qty} ${esc(m.unit)}`
    : `${m.qty} ${esc(m.unit)} &bull; ${fmtExp(m)}`;
  return `<div class="slot">
    <div class="item pack-card ${m.rx ? "rx" : ""} ${isExpired(m) ? "expired" : ""} ${found}" data-drag="${m.id}">
      <button type="button" class="pack-open-btn" data-open="${m.id}">
        <span class="pack-thumb">${pTag}${m.rx ? `<span class="rx-stamp">Rx</span>` : ""}${packArt(m)}</span>
        <span class="pack-body">
          <strong>${esc(m.name)}</strong>
          <span class="pack-meta">${sub}</span>
        </span>
      </button>
      ${canTake ? `<button type="button" class="quick-use-btn" data-quick-use="${m.id}" title="${t("Used 1")}" aria-label="Take 1 of ${esc(m.name)}">&minus;1</button>` : ""}
    </div>
  </div>`;
}
function listRow(m) {
  const hasFilter = q() || personFilter !== "all";
  const found = hasFilter ? (matches(m) ? "found" : "dim") : "";
  const canTake = !isExpired(m) && m.qty > 0 && canEdit();
  const pTag = priorityTag(m) || `<span class="tag ok">${t("In date")}</span>`;
  return `<tr class="${found}" data-drag="${m.id}">
    <td><button type="button" class="list-pack-btn" data-open="${m.id}"><span class="mini">${packArt(m)}<span><strong>${esc(m.name)}${m.rx ? ` <span class="rx-stamp">Rx</span>` : ""}</strong><small class="muted">${esc(m.location)} &bull; ${fmtExp(m)}</small></span></span></button></td>
    <td>${pTag}</td>
    <td><span class="row" style="justify-content:flex-end;gap:.45rem"><strong>${m.qty} ${esc(m.unit)}</strong>${canTake ? `<button type="button" class="btn quiet sm" data-quick-use="${m.id}" title="${t("Used 1")}">&minus;1</button>` : ""}</span></td>
  </tr>`;
}
function placeRow() {
  const hasFilter = q() || personFilter !== "all";
  return places().map((loc, i) => {
    const list = state.meds.filter(m => m.location === loc);
    const bad = list.filter(m => isExpired(m) || isSoon(m) || isLow(m) || !!storageIssue(m)).length;
    const cls = hasFilter ? (list.some(matches) ? "hit" : "dim") : "";
    return `<button type="button" class="room-tab ${cls}" data-place="${i}" aria-pressed="${place === i}">${placeArt(loc)}<span>${esc(loc)}</span><small class="room-cnt">${list.length}</small>${bad ? `<span class="dot" title="${bad} need attention">${bad}</span>` : ""}</button>`;
  }).join("") + `<button type="button" class="room-tab" data-place="all" aria-pressed="${place === "all"}">${placeArt("shelves")}<span>${t("All places")}</span><small class="room-cnt">${state.meds.length}</small></button>` + (canEdit() ? `<button type="button" class="room-tab add-room" data-act="addPlaceDlg">+ ${t("Add place")}</button>` : "");
}
function cabinet(loc) {
  const list = state.meds.filter(m => m.location === loc && (easy !== "on" || matchesPerson(m)));
  const last = state.checks[loc];
  const metaHeader = place === "all"
    ? `<div class="cab-head"><div><h2>${esc(loc)}</h2><span class="tag info">${t(kindLabels[placeKind(loc)])}</span></div><span class="muted">${last ? `${t("Checked")} ${fmtDay(last.at)}` : t("Not checked yet")}</span></div>`
    : `<div class="cab-subhead"><span class="tag info">${t(kindLabels[placeKind(loc)])}</span><span class="muted">${last ? `${t("Checked")} ${fmtDay(last.at)} — ${esc(last.who)}` : t("Not checked yet")}</span></div>`;
  const body = list.length
    ? (cabView === "list"
      ? `<div class="table-wrap"><table class="alerts-table cab-table"><tbody>${list.map(listRow).join("")}</tbody></table></div>`
      : `<div class="items">${list.map(item).join("")}</div>`)
    : `<p class="muted">${t("Nothing stored here yet. Add a medicine, or drag one in from another place.")}</p>`;
  return `<section class="cabinet">${metaHeader}<div class="inside">${body}</div></section>`;
}
function stage() {
  const all = places();
  if (place === "all" && cabView === "list") {
    const allList = state.meds.filter(m => easy !== "on" || matchesPerson(m));
    return `<section class="cabinet"><div class="inside">${allList.length ? `<div class="table-wrap"><table class="alerts-table cab-table"><tbody>${allList.map(listRow).join("")}</tbody></table></div>` : `<p class="muted">${t("Nothing stored here yet. Add a medicine, or drag one in from another place.")}</p>`}</div></section>`;
  }
  return place === "all" ? all.map(cabinet).join("") : cabinet(all[place] ?? all[0] ?? "Cabinet");
}
function answer() {
  if (!q() && personFilter === "all") return "";
  const hits = state.meds.filter(matches);
  if (!hits.length) {
    return q()
      ? "No medicine by that name at home. Search uses names, salts, places and people, not symptoms."
      : `No medicines assigned to ${esc(personFilter)}.`;
  }
  return hits.length === 1 ? `${esc(hits[0].name)} → ${esc(hits[0].location)}` : `${hits.length} packs found. Look for the glowing places.`;
}
function searchChanged() {
  if ((q() || personFilter !== "all") && place !== "all") {
    const all = places(), here = state.meds.some(m => m.location === all[place] && matches(m)), hit = state.meds.find(matches);
    swing = !here && !!hit; if (swing) place = all.indexOf(hit.location);
  } else swing = false;
  $("#places").innerHTML = placeRow(); $("#stage").innerHTML = stage(); $("#answer").innerHTML = answer(); swing = false;
}

/* ---------- views ---------- */
const views = {
  home() {
    const auth = readAuth();
    const hh = session?.type === "user" ? auth.households[session.hhId] : null;
    const allPlaces = places(), total = state.meds.length, iss = issues();
    const urgent = [
      ...state.meds.filter(isExpired),
      ...state.meds.filter(m => !isExpired(m) && isSoon(m)),
      ...state.meds.filter(m => !isExpired(m) && !isSoon(m) && (!!storageIssue(m) || isLow(m)))
    ].slice(0, 4);

    const urgentHtml = urgent.length
      ? `<div class="home-list">${urgent.map(m => `<button type="button" class="home-row" data-open="${m.id}">
          <span class="mini">${packArt(m)}<span><strong>${esc(m.name)}</strong><small class="muted">${esc(m.location)} &bull; ${m.qty} ${esc(m.unit)}</small></span></span>
          ${priorityTag(m)}
        </button>`).join("")}</div>`
      : `<div class="home-ok"><strong>${t("All packs OK")}</strong><p class="muted" style="margin:.2rem 0 0">${total ? t("No expired strips, 28-day deadlines, or room warnings.") : t("Add your first medicine pack or storage room to begin.")}</p></div>`;

    const roomsHtml = allPlaces.map((loc, i) => {
      const list = state.meds.filter(m => m.location === loc);
      const bad = list.filter(m => isExpired(m) || isSoon(m) || isLow(m) || !!storageIssue(m)).length;
      return `<button type="button" class="home-room" data-home-place="${i}">
        <span class="room-ico">${placeArt(loc)}</span>
        <span class="home-room-txt"><strong>${esc(loc)}</strong><small class="muted">${list.length} ${t(list.length === 1 ? "item" : "items")} &bull; ${t(kindLabels[placeKind(loc)])}</small></span>
        ${bad ? `<span class="dot">${bad}</span>` : ""}
      </button>`;
    }).join("");

    const emptyStarter = !total && canEdit() ? `<div class="empty-start" style="margin-bottom:1.25rem">
      <div><strong>Start your household cabinet in 30 seconds</strong><p class="muted" style="margin:.2rem 0 0">Add a common pack in one tap, or use + Add medicine above.</p></div>
      <div class="row">
        <button class="btn quiet sm" data-quick-add="Dolo 650">+ Dolo 650</button>
        <button class="btn quiet sm" data-quick-add="ORS sachets">+ ORS sachets</button>
        <button class="btn quiet sm" data-quick-add="Cetzine">+ Cetzine</button>
      </div>
    </div>` : "";

    const logHtml = state.log.length
      ? `<ul class="lines">${state.log.slice(0, 6).map(e => `<li><span><strong>${esc(e.who)}</strong> ${esc(e.text)}</span><span class="muted" style="font-size:.82rem">${fmtDay(e.at)}</span></li>`).join("")}</ul>`
      : `<p class="muted" style="margin-top:.5rem">${t("Changes made by anyone in the household appear here.")}</p>`;

    return `<div class="home-head">
        <div>
          <h1>${t("Hello,")} ${esc(me().name)}</h1>
          <p class="subhead" style="margin:0">${esc(hh?.name || t("Local Demo User"))} &bull; ${total} ${t(total === 1 ? "item" : "items")} ${t("across")} ${allPlaces.length} ${t("places")}${iss.length ? ` &bull; ${iss.length} ${t("need attention")}` : ""}</p>
        </div>
        <button type="button" class="btn sm" data-act="add" ${lock()}>+ ${t("Add medicine")}</button>
      </div>
      ${emptyStarter}
      <div class="home-grid">
        <div class="home-main">
          <section class="panel" style="margin-top:0">
            <div class="row between" style="margin-bottom:.35rem">
              <h2 style="border:0;padding:0">${t("Needs attention")}</h2>
              ${iss.length ? `<a href="#alerts" class="quiet-link">${t("See all")} (${iss.length}) &rarr;</a>` : ""}
            </div>
            ${urgentHtml}
          </section>
          <div style="margin-top:1.5rem">
            <div class="row between" style="margin-bottom:.75rem">
              <h2>${t("Your rooms")}</h2>
              <button type="button" class="quiet-link-btn" data-act="addPlaceDlg" ${lock()}>+ ${t("Add place")}</button>
            </div>
            <div class="home-rooms">${roomsHtml}</div>
          </div>
        </div>
        <div class="home-side">
          <section class="panel" style="margin-top:0">
            <h2>${t("Recent changes")}</h2>
            ${hh?.code ? `<div class="code-line"><span>${t("Family code")}: <strong>${esc(hh.code)}</strong></span><button type="button" class="quiet-link-btn" data-act="copyCode" data-code="${esc(hh.code)}">${t("Copy code")}</button></div>` : ""}
            ${logHtml}
          </section>
        </div>
      </div>`;
  },

  cabinet() {
    const total = state.meds.length, ppl = peopleList();
    const emptyStarter = !total && canEdit() ? `<div class="empty-start">
      <div><strong>Start your household cabinet in 30 seconds</strong><p class="muted" style="margin:.2rem 0 0">Add a common pack in one tap, or use + Add medicine above.</p></div>
      <div class="row">
        <button class="btn quiet sm" data-quick-add="Dolo 650">+ Dolo 650</button>
        <button class="btn quiet sm" data-quick-add="ORS sachets">+ ORS sachets</button>
        <button class="btn quiet sm" data-quick-add="Cetzine">+ Cetzine</button>
      </div>
    </div>` : "";
    return `<div class="cab-bar">
        <input class="cab-search" id="q" type="search" placeholder="${t("Search by medicine name or salt")}" aria-label="${t("Search by medicine name or salt")}" value="${esc(query)}">
        <div class="row">
          ${customSelect({ value: personFilter, options: [["all", t("All family")], ...ppl.map(p => [p, p])], extra: 'data-person-select="1"' })}
          <div class="seg cab-view-seg" role="group" aria-label="View mode">
            <button type="button" data-cab-view="cards" aria-pressed="${cabView === "cards"}">${t("Cards")}</button><button type="button" data-cab-view="list" aria-pressed="${cabView === "list"}">${t("List")}</button>
          </div>
          <button class="btn sm" data-act="add" ${lock()}>+ ${t("Add medicine")}</button>
        </div>
      </div>
      <p class="answer" id="answer" role="status">${answer()}</p>
      ${emptyStarter}
      <div class="room-tabs" id="places">${placeRow()}</div>
      <div id="stage">${stage()}</div>`;
  },

  infoCards() {
    const iq = infoQuery.trim().toLowerCase();
    const matchingPresetRefs = new Set(
      PRESETS.filter(p => p.name.toLowerCase().includes(iq)).map(p => p.ref)
    );
    const entries = Object.entries(REFERENCES).filter(([k, r]) => {
      if (!iq) return true;
      const rt = refText(r);
      return matchingPresetRefs.has(k) ||
        [k, r.name, rt.name, r.uses, rt.uses, rt.storageNote].join(" ").toLowerCase().includes(iq);
    });
    if (!entries.length) {
      return `<div class="panel"><p>No verified guide entry matches "${esc(infoQuery)}". Read the pack leaflet or ask a pharmacist.</p></div>`;
    }
    const selEntry = entries.find(([k]) => k === infoSel) || entries[0];
    infoSel = selEntry[0];
    const [selKey, selRef] = selEntry;
    const rt = refText(selRef);
    const inHome = state.meds.filter(m => m.ref === selKey);
    const listHtml = `<div class="info-master" role="listbox" aria-label="Verified medicines">
      ${entries.map(([k, r]) => {
        const itemT = refText(r);
        const homeCnt = state.meds.filter(m => m.ref === k).length;
        return `<button type="button" class="info-item" data-info-ref="${esc(k)}" aria-current="${k === selKey}">
          <span><strong>${esc(itemT.name)}</strong><small class="muted">${t(kindLabels[itemT.storageRule] || "Cool & dry")}${itemT.openDays ? ` &bull; ${itemT.openDays}d open` : ""}</small></span>
          ${homeCnt ? `<span class="tag ok">${t("In home")} (${homeCnt})</span>` : ""}
        </button>`;
      }).join("")}
    </div>`;
    const detailHtml = `<article class="info-detail">
      <div class="row between">
        <div>
          <h2>${esc(rt.name)}</h2>
          <div class="row" style="margin-top:.3rem">
            <span class="tag info">${t(kindLabels[rt.storageRule] || "Cool & dry")}</span>
            ${rt.openDays ? `<span class="tag warn">Use within ${rt.openDays}d once opened</span>` : ""}
          </div>
        </div>
        <div class="row">
          <button type="button" class="btn quiet sm" data-act="readRef" data-ref="${esc(selKey)}">${t("Read aloud")}</button>
          <button type="button" class="btn sm" data-act="addRef" data-ref="${esc(selKey)}" ${lock()}>+ ${t("Add to cabinet")}</button>
        </div>
      </div>
      ${inHome.length ? `<div class="row" style="margin-top:.85rem">${inHome.map(m => `<button type="button" class="btn quiet sm" data-open="${m.id}">${t("In home")}: ${esc(m.name)} (${esc(m.location)})</button>`).join("")}</div>` : ""}
      <div class="detail-block"><strong>${t("Uses")}</strong><p>${esc(rt.uses)}</p></div>
      <div class="detail-block"><strong>${t("Warnings")}</strong><ul>${rt.warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul></div>
      <div class="banner info"><strong>${t("Storage guide")}:</strong> ${esc(rt.storageNote)}</div>
      <p class="muted" style="font-size:.86rem;margin-top:.75rem">${t("Source")}: <a href="${esc(rt.url)}" target="_blank" rel="noopener">${esc(rt.source)}</a> (${esc(rt.revised)}). ${t("Not reviewed by a pharmacist.")}</p>
    </article>`;
    return `<div class="info-split">${listHtml}${detailHtml}</div>`;
  },

  info() {
    return `<div class="page-top">
      <span class="land-pill-tag">${t("Verified salts")}</span>
      <h1>${t("Medicine info")}</h1>
      <p class="subhead" style="margin:0">${t("Search verified general uses, warnings, and storage rules across common household salts.")}</p>
      <div class="inner-search-box" style="margin-top:.85rem"><input class="search" id="iq" type="search" placeholder="${t("Search verified medicines or salts")}" aria-label="${t("Search verified medicines or salts")}" value="${esc(infoQuery)}"></div>
      <div class="banner warn" style="margin-top:.85rem;margin-bottom:0"><strong>${t("Safety boundary:")}</strong> ${t("MediShelf provides general, sourced information only. It never recommends a medicine based on symptoms or suggests doses. Ask a doctor or pharmacist.")}</div>
    </div>
    <div id="infoGrid">${views.infoCards()}</div>`;
  },

  alerts() {
    const gone = state.meds.filter(isExpired), soon = state.meds.filter(isSoon), buy = state.meds.filter(m => isLow(m) || isExpired(m));
    const stor = state.meds.map(m => [m, storageIssue(m)]).filter(([, msg]) => msg);
    const dryPlace = state.locations.find(l => placeKind(l) === "dry");
    const dupList = duplicates();

    const rows = [
      ...gone.map(m => {
        const op = openStatus(m);
        return { m, kind: "bad", tag: t(op?.expiredByOpen ? "Opened expired" : "Expired"), note: op?.expiredByOpen ? `Opened ${op.daysAgo}d ago` : `${t("Exp")}: ${fmtExp(m)}`, action: `<button class="btn danger sm" data-act="dispose" data-id="${m.id}" ${lock()}>${t("Set aside for disposal")}</button>` };
      }),
      ...soon.map(m => {
        const op = openStatus(m);
        return { m, kind: "warn", tag: t(op?.soonByOpen ? "Opened soon" : "Expires soon"), note: op?.soonByOpen ? `Opened ${op.daysAgo}d (${op.left}d left)` : `${t("Exp")}: ${fmtExp(m)}`, action: `<button class="btn quiet sm" data-open="${m.id}">${t("Open")}</button>` };
      }),
      ...stor.map(([m, msg]) => ({ m, kind: "warn", tag: t("Storage check"), note: msg, action: `${dryPlace && m.location !== dryPlace && placeKind(m.location) === "humid" ? `<button class="btn quiet sm" data-act="quickDry" data-id="${m.id}" ${lock()}>${t("Move to")} ${esc(dryPlace)}</button> ` : ""}<button class="btn quiet sm" data-open="${m.id}">${t("Open")}</button>` }))
    ];

    const tableHtml = rows.length
      ? `<div class="panel" style="padding:0;overflow:hidden"><div class="table-wrap"><table class="alerts-table">
          <thead><tr><th>${t("Medicine")}</th><th>${t("Room")}</th><th>${t("Issue")}</th><th>${t("Action")}</th></tr></thead>
          <tbody>${rows.map(r => `<tr data-row="${r.m.id}">
            <td><span class="mini">${packArt(r.m)}<span><strong>${esc(r.m.name)}</strong><small class="muted">${r.m.qty} ${esc(r.m.unit)}</small></span></span></td>
            <td>${esc(r.m.location)}</td>
            <td><span class="tag ${r.kind}">${esc(r.tag)}</span><p class="issue-note">${esc(r.note)}</p></td>
            <td><span class="table-actions">${r.action}</span></td>
          </tr>`).join("")}</tbody>
        </table></div></div>`
      : `<div class="panel"><span class="stamp">${t("All clear")}</span><p style="margin-top:.65rem">${t("Nothing is expired or close to expiry.")}</p></div>`;

    const dupHtml = dupList.length
      ? `<div class="banner warn"><strong>${t("Same salt in more than one pack")}:</strong> ${dupList.map(([r, a]) => `${esc(refText(r).name)} (${a.map(m => esc(m.name)).join(" + ")})`).join("; ")}. Taking both together can mean a double dose.</div>`
      : "";

    const disposalHtml = state.disposal.length
      ? `<div class="panel"><h2>${t("Disposal bag")} (${state.disposal.length})</h2><p class="muted">${t("Keep separated from usable medicines and hand over to a pharmacy take-back or safe municipal disposal.")}</p><ul class="lines">${state.disposal.map(d => `<li><span><strong>${esc(d.name)}</strong> (${esc(d.strength)}) — ${fmtDay(d.at)}</span><button class="btn quiet sm" data-act="confirmDispose" data-id="${d.id}" ${lock()}>${t("Confirm disposed")}</button></li>`).join("")}</ul></div>`
      : "";

    const shoppingHtml = `<div class="panel"><h2>${t("Shopping list")}</h2><p class="muted">${t("Low or expired items. Tick them off at the shop. Check prescription items with the doctor or pharmacist.")}</p>
      ${buy.length ? `<ul class="lines">${buy.map(m => `<li class="${bought.has(m.id) ? "done" : ""}"><label class="row"><input type="checkbox" class="tick" data-buy="${m.id}" ${bought.has(m.id) ? "checked" : ""}><span>${esc(m.name)} ${esc(m.strength)}${m.rx ? ` (${t("Prescription")})` : ""}</span></label><button class="btn quiet sm" data-act="edit" data-id="${m.id}" ${lock()}>${t("Restocked")}</button></li>`).join("")}</ul><div class="row" style="margin-top:.8rem"><button class="btn sm" data-act="copylist">${t("Copy list")}</button><button class="btn quiet sm" data-act="sharelist">${t("Share / WhatsApp")}</button></div>` : `<p>${t("Nothing to buy.")}</p>`}</div>`;

    return `<div class="page-top"><span class="land-pill-tag">${t("Cabinet readiness")}</span><h1>${t("Tidy up")}</h1>
      <p class="subhead" style="margin:0">${t("Review expired strips, opened-bottle deadlines, unsafe storage rooms, duplicate salts, and what to restock.")}</p></div>
      ${dupHtml}
      ${tableHtml}
      ${disposalHtml ? `<div class="cols">${shoppingHtml}${disposalHtml}</div>` : shoppingHtml}`;
  },

  check() {
    if (run && run.i < run.ids.length) {
      const m = byId(run.ids[run.i]);
      if (!m) { run.i++; return views.check(); }
      return `<div class="page-top"><h1>${t("Shelf check")}: ${esc(run.loc)}</h1><div class="bar-track"><i style="width:${run.i / run.ids.length * 100}%"></i></div>
        <p class="muted" style="margin:0">Pack ${run.i + 1} of ${run.ids.length}. Swipe right if it is there, left if it is not.</p></div>
        <div class="deck"><div class="swipe" id="card"><span class="verdict yes">${t("It is here")}</span><span class="verdict no">${t("Not found")}</span>
          ${packArt(m)}<h2>${esc(m.name)} ${esc(m.strength)}</h2><p>Expiry on the pack should read <strong>${fmtExp(m)}</strong></p>${tags(m)}
          <div class="stepper"><button class="btn quiet" data-step="-1" aria-label="One fewer">−</button><output id="count">${run.count}</output><button class="btn quiet" data-step="1" aria-label="One more">+</button></div>
          <p class="muted">${esc(m.unit)} counted</p></div></div>
        <div class="row" style="justify-content:center;margin-top:2rem"><button class="btn danger" data-act="missing">${t("Not found")}</button><button class="btn" data-act="here">${t("It is here")}</button><button class="btn quiet" data-act="skip">${t("Skip")}</button><button class="btn quiet" data-act="back" ${run.i ? "" : "disabled"}>${t("Back one")}</button></div>`;
    }
    const done = run ? `<div class="panel" style="text-align:center"><span class="stamp">${t("Checked")}</span><h2 style="margin-top:1rem">${esc(run.loc)}</h2><p style="margin-inline:auto">${run.ok} confirmed, ${run.missing.length} not found, ${run.skipped} skipped.</p>${run.missing.length ? `<p style="margin-inline:auto">Look for: <strong>${run.missing.map(m => esc(m.name)).join(", ")}</strong></p><div class="row" style="justify-content:center;margin-top:.6rem">${run.missing.map(m => `<button class="btn quiet sm" data-open="${m.id}">Open ${esc(m.name)}</button>`).join("")}</div>` : ""}</div>` : "";
    return `<div class="page-top"><span class="land-pill-tag">${t("Shelf check")}</span><h1>${t("Shelf check")}</h1><p class="subhead" style="margin:0">${t("Stand at one storage place and go through its packs, one card at a time.")}</p></div>${done}
      <div class="check-places">${places().map((loc, i) => { const n = state.meds.filter(m => m.location === loc).length, c = state.checks[loc];
        return `<button class="care-card check-card" data-check="${i}" ${n && canEdit() ? "" : "disabled"}><span class="care-ico">${placeArt(loc)}</span><h3>${esc(loc)}</h3><p>${n} to check &bull; ${c ? "Last " + fmtDay(c.at) : t("Not checked yet")}</p><span class="care-go" aria-hidden="true">&rarr;</span></button>`; }).join("")}</div>`;
  },

  settings() {
    const colour = i => ["#0b6b4f","#8b522c","#2f5d9e","#6a4c93","#a5333b"][i % 5];
    const auth = readAuth();
    const hh = session?.type === "user" ? auth.households[session.hhId] : null;
    return `<div class="home-head" style="margin-bottom:1rem">
        <div>
          <h1>${t("Settings")}</h1>
          <p class="subhead" style="margin:0">${t("Manage household members, storage places, display accessibility, and backups in one place.")}</p>
        </div>
      </div>
      <div class="cols">
        <div class="panel" style="margin-top:0">
          <h2>${t("Household")}</h2>
          ${session?.type === "demo"
            ? `<div class="code-line"><span>${t("Signed in as")} <strong>${t("Local Demo User")}</strong></span><button type="button" class="quiet-link-btn" data-act="resetDemo">${t("Reset demo data")}</button></div>`
            : hh?.code ? `<div class="code-line"><span>${esc(hh.name)} &bull; ${t("Family code")}: <strong>${esc(hh.code)}</strong></span><button type="button" class="quiet-link-btn" data-act="copyCode" data-code="${esc(hh.code)}">${t("Copy code")}</button></div>` : ""}
          <div class="setting-row">
            <div style="width:100%">
              <strong>${t("Who is using MediShelf?")}</strong>
              <div class="row" style="margin-top:.55rem">${state.members.map((m, i) => `<button class="person" data-member="${m.id}" aria-pressed="${m.id === me().id}"><span class="avatar" style="background:${colour(i)}">${esc(m.name[0]?.toUpperCase())}</span><strong>${esc(m.name)}</strong><span class="muted">${t(m.role === "edit" ? "Can update" : "View only")}</span></button>`).join("")}</div>
              <form id="addMember" class="row" style="margin-top:.75rem"><input name="name" placeholder="Name" aria-label="Name" required maxlength="30" ${lock()}>${customSelect({ name: "role", value: "edit", options: [["edit", t("Can update")], ["view", t("View only")]], disabled: !canEdit() })}<button class="btn sm" ${lock()}>${t("Add person")}</button></form>
            </div>
          </div>
          <div class="setting-row">
            <div style="width:100%">
              <div class="row between" style="margin-bottom:.35rem">
                <strong>${t("Storage places")}</strong>
                <button type="button" class="quiet-link-btn" data-act="addPlaceDlg" ${lock()}>+ ${t("Add place")}</button>
              </div>
              <ul class="lines">${places().map(loc => {
                const cnt = state.meds.filter(m => m.location === loc).length;
                return `<li><span><strong>${esc(loc)}</strong> <small class="muted">(${cnt})</small></span><span class="row">${customSelect({ value: placeKind(loc), options: Object.entries(kindLabels).map(([k, lbl]) => [k, t(lbl)]), extra: `data-kind="${esc(loc)}"`, disabled: !canEdit() })}${cnt === 0 && state.locations.includes(loc) && places().length > 1 ? `<button class="btn danger sm" data-act="delPlace" data-place-name="${esc(loc)}" ${lock()}>${t("Delete")}</button>` : ""}</span></li>`;
              }).join("")}</ul>
            </div>
          </div>
        </div>

        <div class="panel" style="margin-top:0">
          <h2>${t("Preferences & backup")}</h2>
          <div class="setting-row">
            <div><strong>${t("Text size")}</strong><small>${t("Scale labels and buttons across the app.")}</small></div>
            <div class="seg" role="group" aria-label="Text size">
              <button type="button" data-size="1" aria-pressed="${size === "1"}">A</button><button type="button" data-size="1.15" aria-pressed="${size === "1.15"}">A+</button><button type="button" data-size="1.3" aria-pressed="${size === "1.3"}">A++</button>
            </div>
          </div>
          <div class="setting-row">
            <div><strong>${t("Easy mode")}</strong><small>${t("Larger cards with simplified pack details for seniors.")}</small></div>
            <button type="button" class="btn quiet sm" id="easy" aria-pressed="${easy === "on"}">${t("Easy mode")}</button>
          </div>
          <div class="setting-row">
            <div><strong>${t("Language")}</strong><small>${t("Switch UI, reference summaries, and Read Aloud voice.")}</small></div>
            <div class="row">
              <button type="button" class="chip" data-set-lang="en" aria-pressed="${lang === "en"}">English</button>
              <button type="button" class="chip" data-set-lang="hi" aria-pressed="${lang === "hi"}">हिन्दी</button>
            </div>
          </div>
          <div class="setting-row">
            <div><strong>${t("Sound")}</strong><small>${t("Play gentle chimes when popping tablets or checking shelves.")}</small></div>
            <button type="button" class="btn quiet sm" id="sound">${t(sound === "on" ? "Sound on" : "Sound off")}</button>
          </div>
          <div class="setting-row">
            <div style="width:100%">
              <strong>${t("Backup & household data")}</strong>
              <small>${t("Move your cabinet to another device or save a JSON copy.")}</small>
              <div class="row" style="margin-top:.65rem">
                <button type="button" class="btn quiet sm" data-act="shareCabinet">${t("Copy link")}</button>
                <button type="button" class="btn quiet sm" data-act="backup">${t("Copy backup")}</button>
                <button type="button" class="btn quiet sm" data-act="restore" ${lock()}>${t("Restore backup")}</button>
                <button type="button" class="btn danger sm" data-act="clear" ${lock()}>${t("Remove all medicines")}</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }
};
const TABS = [["home","Home"],["cabinet","Cabinet"],["info","Info"],["alerts","Tidy up"],["check","Check"],["settings","Settings"]];
const current = () => { const h = location.hash.split("=")[0].slice(1); return views[h] ? h : h === "family" ? "settings" : "home"; };

function authMarkup() {
  const titleKey = authMode === "signup" ? "Create account" : authMode === "code" ? "Family code" : "Sign in";
  return `<div class="row between" style="margin-bottom:.65rem">
      <h2 style="margin:0">${t(titleKey)}</h2>
      <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
    </div>
    ${pendingShare ? `<div class="banner info">Sign in or use the Demo User below to import the shared household link.</div>` : ""}
    <div class="auth-tabs" role="tablist">
      <button type="button" class="btn quiet sm" data-auth-tab="login" aria-pressed="${authMode === "login"}">${t("Sign in")}</button>
      <button type="button" class="btn quiet sm" data-auth-tab="code" aria-pressed="${authMode === "code"}">${t("Family code")}</button>
      <button type="button" class="btn quiet sm" data-auth-tab="signup" aria-pressed="${authMode === "signup"}">${t("Create account")}</button>
    </div>
    ${authMode === "login" ? `<form id="loginForm" class="auth-form">
      <label class="full">${t("Email or username")}<input name="username" required maxlength="60" autocomplete="username"></label>
      <label class="full">${t("Password")}<input name="password" type="password" required minlength="4" maxlength="60" autocomplete="current-password"></label>
      <p class="auth-err" role="alert">${esc(authErr)}</p>
      <button class="btn full">${t("Sign in")}</button>
    </form>` : authMode === "code" ? `<form id="codeLoginForm" class="auth-form">
      <label class="full">${t("Family code")}<input name="code" required maxlength="10" placeholder="e.g. AZSH57" style="text-transform:uppercase;letter-spacing:.12em;font-weight:700"></label>
      <label class="full">${t("Your name (optional)")}<input name="memberName" maxlength="40" placeholder="e.g. Dadaji or Meera"></label>
      <p class="auth-err" role="alert">${esc(authErr)}</p>
      <button class="btn full">${t("Sign in with family code")}</button>
    </form>` : `<form id="signupForm" class="auth-form">
      <label>${t("Your name")}<input name="fullName" required maxlength="40" autocomplete="name"></label>
      <label>${t("Email or username")}<input name="username" required maxlength="60" autocomplete="username"></label>
      <label>${t("Password")}<input name="password" type="password" required minlength="4" maxlength="60" autocomplete="new-password"></label>
      <label>${t("Household name (optional)")}<input name="householdName" maxlength="40" placeholder="e.g. Sharma Home"></label>
      <label class="full">${t("Join household code (optional)")}<input name="joinCode" maxlength="10" placeholder="6-char code"></label>
      <p class="auth-err" role="alert">${esc(authErr)}</p>
      <button class="btn full">${t("Create account")}</button>
    </form>`}
    <div class="auth-divider">or</div>
    <div class="demo-box">
      <div style="flex:1 1 14rem"><strong>${t("Local Demo User")}</strong><p class="muted" style="margin:.15rem 0 0;font-size:.86rem">Explore sample cabinet (Asha, Ravi &amp; Meera) in one tap.</p></div>
      <button type="button" class="btn quiet sm" data-act="signInDemo">${t("Sign in as Demo User")}</button>
    </div>`;
}

function openAuthModal(mode) {
  if (mode) authMode = mode;
  openDialog(authMarkup());
}

function filteredLandItems() {
  const s = landQuery.trim().toLowerCase();
  return landItems.filter(m => {
    const catOk = landCat === "All" || m.cat === landCat || m.room === landCat;
    const qOk = !s || [m.name, m.salt, m.room, m.cat, m.rule].some(x => x.toLowerCase().includes(s));
    return catOk && qOk;
  });
}

function renderLandCards() {
  const items = filteredLandItems();
  if (!items.length) {
    return `<div class="land-empty"><p><strong>No matching packs in the sample cabinet.</strong></p><p class="muted">MediShelf never recommends medicines from symptoms — ask a doctor or pharmacist, or <button type="button" class="land-link-inline" data-land-cat="All">reset the room filter</button>.</p></div>`;
  }
  return items.map(m => `<article class="pack-card">
    <div class="pack-thumb">
      <span class="tag ${m.tag[0]}">${esc(t(m.tag[1]))}</span>
      ${packArt(m)}
    </div>
    <div class="pack-body">
      <small class="pack-room">${esc(m.room)}</small>
      <h3>${esc(m.name)}</h3>
      <p class="pack-salt">${esc(m.salt)}</p>
      <div class="pack-meta-row">
        <strong>${m.qty} ${esc(m.unit)}</strong>
        <span class="muted">${esc(m.exp)}</span>
      </div>
      <div class="pack-actions">
        <button type="button" class="btn quiet sm" data-land-inspect="${m.id}">Inspect</button>
        ${m.canPop ? `<button type="button" class="btn sm" data-land-pop="${m.id}" ${m.qty <= 0 ? "disabled" : ""}>${m.qty > 0 ? "Take 1 out" : t("Out of stock")}</button>` : ""}
      </div>
    </div>
  </article>`).join("");
}

function showLandInspect(id) {
  const m = landItems.find(x => x.id === id);
  if (!m) return;
  const r = REFERENCES[m.ref];
  const info = r ? (r[lang] || r.en) : null;
  openDialog(`<div class="row between" style="margin-bottom:.6rem">
      <span class="tag ${m.tag[0]}">${esc(t(m.tag[1]))}</span>
      <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
    </div>
    <div class="pack-hero" style="margin-bottom:.9rem">
      ${packArt(m)}
      <div>
        <h2>${esc(m.name)}</h2>
        <p class="muted" style="margin:.15rem 0">${esc(m.salt)} &bull; ${esc(m.room)}</p>
        <p style="margin:.25rem 0 0"><strong>${m.qty} ${esc(m.unit)}</strong> &bull; ${esc(m.exp)}</p>
      </div>
    </div>
    <p class="banner ${m.tag[0] === "bad" ? "bad" : "info"}">${esc(m.rule)}</p>
    ${info ? `<div class="panel" style="margin-top:.85rem">
      <h3>${t("Uses")}</h3><p>${esc(info.uses)}</p>
      <h3>${t("Warnings")}</h3><p>${esc(info.warnings)}</p>
      <h3>${t("Storage guide")}</h3><p>${esc(info.storage)}</p>
      <p class="muted" style="font-size:.85rem;margin-top:.6rem"><strong>${t("Source")}:</strong> ${esc(r.source)}</p>
    </div>` : ""}
    <div class="row between" style="margin-top:1rem">
      <button type="button" class="btn quiet" data-act="close">${t("Close")}</button>
      <button type="button" class="btn" data-act="signInDemo">${t("Try demo cabinet")}</button>
    </div>`);
}

function landingView() {
  const rooms = ["All", "Kitchen cabinet", "Bedroom drawer", "Fridge door", "Travel pouch"];
  const st = landStories[(landStoryIdx % landStories.length + landStories.length) % landStories.length];
  return `<div class="land-page">
    <section class="land-hero" id="top">
      <div class="wrap land-hero-grid">
        <div>
          <span class="land-pill-tag">Shared Home Medicine Cabinet</span>
          <h1 class="land-h1">Organise Your Home,<br><em>Safely Together.</em></h1>
          <p class="land-lead">${t("Know where every medicine at home is kept.")} Track box expiry, 28-day opened bottles, and MedlinePlus salt notes across rooms without suggesting doses.</p>
          <div class="land-cta">
            <button type="button" class="btn" data-act="signInDemo">${t("Try demo cabinet")} &rarr;</button>
            <button type="button" class="btn quiet" data-act="openAuth" data-mode="signup">${t("Create household")}</button>
          </div>
          <p class="land-note">Already have a family code? <button type="button" class="land-link-inline" data-act="openAuth" data-mode="code">${t("Sign in with family code")}</button></p>
        </div>
        <div class="hero-visual">
          <div class="hero-sage-shape">
            <img src="assets/hero-meds.jpg" alt="Studio 3D medicine capsule and dropper bottle" class="hero-img">
          </div>
        </div>
      </div>
    </section>

    <section class="land-sec" id="features">
      <div class="wrap">
        <div class="land-sec-head">
          <p class="land-kicker">WHAT MEDISHELF ORGANISES</p>
          <h2 class="serif-h2">Comprehensive Household Care</h2>
        </div>
        <div class="care-grid">
          <div class="care-card">
            <span class="care-ico">${placeArt("Kitchen cabinet")}</span>
            <h3>Room Locator</h3>
            <p>Find whether strips sit in the kitchen, bedroom drawer, fridge, or travel bag.</p>
            <a class="care-go" href="#sample-packs" aria-label="Jump to sample cabinet">&rarr;</a>
          </div>
          <div class="care-card">
            <span class="care-ico">${packArt({ form: "Drops", qty: 5, pack: 10 })}</span>
            <h3>28-Day Opened</h3>
            <p>Counts days from opening for eye drops and syrups separately from box expiry.</p>
            <button type="button" class="care-go" data-land-cat="Drops" aria-label="Filter opened drops">&rarr;</button>
          </div>
          <div class="care-card">
            <span class="care-ico">${packArt({ form: "Tablet", qty: 10, pack: 10 })}</span>
            <h3>Verified Salt Guides</h3>
            <p>17 MedlinePlus &amp; MSF summaries with uses, warnings, and room storage rules.</p>
            <button type="button" class="care-go" data-land-inspect="1" aria-label="Inspect Paracetamol summary">&rarr;</button>
          </div>
          <div class="care-card">
            <span class="care-ico">${placeArt("Travel pouch")}</span>
            <h3>Family Code Sync</h3>
            <p>Invite caregivers and elders into one household cabinet with a 6-character code.</p>
            <button type="button" class="care-go" data-act="openAuth" data-mode="code" aria-label="Sign in with family code">&rarr;</button>
          </div>
        </div>
      </div>
    </section>

    <section class="land-sec" id="about">
      <div class="wrap about-grid">
        <div class="about-photo-wrap">
          <img src="assets/home-care.jpg" alt="Indian daughter and mother sorting home medicine packs together" class="about-photo">
          <div class="float-badge">
            <span class="float-check">&#10003;</span>
            <div><strong>Safe &amp; Verified</strong><small>Never recommends doses &bull; Call 112</small></div>
          </div>
        </div>
        <div>
          <span class="land-pill-tag">About MediShelf</span>
          <h2 class="serif-h2">Your Trusted<br><em>Household Guide</em></h2>
          <p class="muted">Unlike daily pill reminders, MediShelf tracks every medicine already sitting in your home—flagging expired strips, warm kitchen cupboards, and duplicate brands sharing the same active salt.</p>
          <div class="row" style="margin-top:1.15rem">
            <button type="button" class="btn" data-act="signInDemo">${t("Try demo cabinet")} &rarr;</button>
          </div>
        </div>
        <div class="about-points">
          <div class="about-pt">
            <span class="pt-icon">${placeArt("Bedroom drawer")}</span>
            <div><strong>2 Languages</strong><small>Full UI &amp; voice Read Aloud in English &amp; हिन्दी</small></div>
          </div>
          <div class="about-pt">
            <span class="pt-icon">${placeArt("Fridge door")}</span>
            <div><strong>Storage Risk Alerts</strong><small>Flags moisture-sensitive packs in warm kitchens</small></div>
          </div>
          <div class="about-pt">
            <span class="pt-icon">${placeArt("Shelf")}</span>
            <div><strong>Custom Room Places</strong><small>Add shelves, drawers, or travel kits with storage alerts</small></div>
          </div>
        </div>
      </div>
    </section>

    <section class="land-sec" id="testimonials">
      <div class="wrap">
        <div class="land-sec-head">
          <p class="land-kicker">&mdash; HOUSEHOLD STORIES &mdash;</p>
          <h2 class="serif-h2">How Families Use MediShelf</h2>
        </div>
        <div class="story-carousel">
          <button type="button" class="story-nav" data-land-story="-1" aria-label="Previous family story">&larr;</button>
          <div class="story-avatar side"><span>${esc(landStories[(landStoryIdx + 2) % landStories.length].name[0])}</span></div>
          <div class="story-quote-card">
            <span class="quote-mark">&ldquo;</span>
            <p>${esc(st.quote)}</p>
            <strong>${esc(st.name)}</strong>
            <small class="muted">${esc(st.role)}</small>
          </div>
          <div class="story-avatar side"><span>${esc(landStories[(landStoryIdx + 1) % landStories.length].name[0])}</span></div>
          <button type="button" class="story-nav" data-land-story="1" aria-label="Next family story">&rarr;</button>
        </div>
      </div>
    </section>

    <section class="land-sec soft-band" id="sample-packs">
      <div class="wrap">
        <div class="land-sec-head">
          <p class="land-kicker">LIVE SAMPLE CABINET</p>
          <h2 class="serif-h2">Inside the sample cabinet</h2>
          <p class="muted">Filter by room, inspect any pack for MedlinePlus notes, or tap <strong>Take 1 out</strong> live.</p>
        </div>
        <div class="land-search-pill">
          ${customSelect({ value: landCat, options: rooms.map(r => [r, r === "All" ? t("All places") : r]), extra: 'data-land-room-select="1"' })}
          <input id="lq" type="search" value="${esc(landQuery)}" placeholder="Search medicine name, salt, or room..." aria-label="Search sample cabinet">
          <button type="button" class="btn quiet sm" data-land-cat="All">Reset</button>
        </div>
        <div class="land-grid" id="landGrid">${renderLandCards()}</div>
      </div>
    </section>

    <section class="wrap cta-banner-wrap">
      <div class="cta-banner">
        <div class="cta-banner-left">
          <span class="cta-ico">${placeArt("Kitchen cabinet")}</span>
          <div>
            <h2>Ready to Organise Your Home Cabinet?</h2>
            <p>Start an empty household with a shareable Family Code, or load the sample cabinet in one click.</p>
          </div>
        </div>
        <button type="button" class="btn cta-white" data-act="openAuth" data-mode="signup">${t("Create account")} &rarr;</button>
      </div>
    </section>

    <footer class="land-foot">
      <div class="wrap land-foot-in">
        <div>
          <strong>MediShelf</strong>
          <p class="muted" style="margin:.15rem 0 0;font-size:.86rem">MediShelf never recommends medicines or doses. Emergency (India): <strong>112</strong>. Local prototype.</p>
        </div>
        <div class="land-foot-links">
          <a href="#top">Home</a>
          <a href="#features">Care</a>
          <a href="#about">About</a>
          <a href="#sample-packs">Cabinet</a>
        </div>
        <div class="land-foot-langs">
          <button type="button" data-set-lang="en" aria-pressed="${lang === "en"}">EN</button>
          <button type="button" data-set-lang="hi" aria-pressed="${lang === "hi"}">हिन्दी</button>
        </div>
      </div>
    </footer>
  </div>`;
}

function animatePageTransition(route) {
  if (lastRoute === route) return false;
  const hadRoute = lastRoute !== "";
  lastRoute = route;
  if (hadRoute && (globalThis.scrollY || 0) > 80) window.scrollTo?.(0, 0);
  const vEl = $("#view");
  if (vEl) {
    vEl.classList?.remove("page-enter");
    void vEl.offsetWidth;
    vEl.classList?.add("page-enter");
  }
  return true;
}

function observeScrollReveals(routeChanged) {
  const targets = $$(
    ".land-sec, .care-card, .cta-banner, .home-grid > *, .cabinet, .info-split, .alerts-table, .check-card, .panel"
  );
  if (!targets.length) return;
  const IO = globalThis.IntersectionObserver;
  if (!IO || !routeChanged) {
    targets.forEach(el => {
      el.removeAttribute?.("data-reveal");
      el.classList?.add("is-in");
    });
    return;
  }
  document.body.classList?.add("has-io");
  if (!revealIO) {
    revealIO = new IO(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        revealIO.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -24px 0px" });
  }
  const vh = globalThis.innerHeight || 900;
  targets.forEach((el, i) => {
    if (el.closest?.(".land-hero")) {
      el.classList.add("is-in");
      return;
    }
    const rect = el.getBoundingClientRect?.();
    if (!rect || rect.top < vh * 0.94) {
      el.style?.setProperty("--d", `${Math.min(i, 5) * 35}ms`);
      el.classList.add("is-in");
    } else {
      el.style?.setProperty("--d", `${(i % 4) * 55}ms`);
      el.setAttribute("data-reveal", "");
      revealIO.observe(el);
    }
  });
}

function triggerStageMotion() {
  const st = $("#stage");
  if (!st) return;
  st.classList?.remove("stage-enter");
  void st.offsetWidth;
  st.classList?.add("stage-enter");
}

function render() {
  document.documentElement.lang = lang;
  document.documentElement.style.setProperty("--scale", easy === "on" && +size < 1.15 ? "1.15" : size);
  document.body.classList.toggle("easy", easy === "on");
  $$("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
  const signedIn = !!(session && state);
  document.body.classList.toggle("landing", !signedIn);
  $("#appHeader").hidden = !signedIn;
  $("#appFoot").hidden = !signedIn;
  $("#landNav").hidden = signedIn;
  $("#whoWrap").hidden = !signedIn;
  $("#signOut").hidden = !signedIn;
  $("#signOut").textContent = t("Sign out");
  if (!signedIn) {
    $("#whoBtn").textContent = "";
    $("#whoPop").innerHTML = "";
    $("#tabs").innerHTML = "";
    $("#view").className = "";
    $("#view").innerHTML = landingView();
    const changed = animatePageTransition("landing");
    observeScrollReveals(changed);
    if ($("#loginForm", dlg) || $("#codeLoginForm", dlg) || $("#signupForm", dlg)) {
      if (dlg.open) openDialog(authMarkup());
    }
    if (pendingShare && !dlg.open) openAuthModal("login");
    return;
  }
  $("#view").className = "wrap";
  if (personFilter !== "all" && !peopleList().some(p => p.toLowerCase() === personFilter.toLowerCase())) personFilter = "all";
  if (place !== "all" && place >= places().length) place = 0;
  const v = current(), n = issues().length;
  const curMember = me();
  $("#whoBtn").textContent = `${curMember.name}${curMember.role === "view" ? ` (${t("View only")})` : ""}`;
  $("#whoPop").innerHTML = state.members.map(m => `<button type="button" data-who-id="${m.id}" aria-current="${m.id === curMember.id}">${esc(m.name)}${m.role === "view" ? ` (${t("View only")})` : ""}</button>`).join("");
  $("#tabs").innerHTML = TABS.map(([k, l]) => `<a href="#${k}" ${k === v ? 'aria-current="page"' : ""}>${t(l)}${k === "alerts" && n ? `<span class="count">${n}</span>` : ""}</a>`).join("");
  $("#view").innerHTML = views[v]();
  const changed = animatePageTransition(v);
  observeScrollReveals(changed);
  swing = false;
}

/* ---------- dialogs ---------- */
const dlg = $("#dlg");
function openDialog(html) {
  const keep = toastEl.parentNode === dlg;
  dlg.innerHTML = `<div class="sheet">${html}</div>`;
  if (keep) dlg.appendChild(toastEl);
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener("close", () => { window.speechSynthesis?.cancel(); speakingBtn = null; openId = null; showSeniorTools = false; document.body.appendChild(toastEl); });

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
      <div class="banner ${safe ? "" : "bad"}"><strong>${safe ? t("Safe to use") : t("Do not use")}</strong> — ${isBoxExpired(m) ? `${t("Expired")} (${fmtExp(m)})` : op?.expiredByOpen ? `${t("Opened expired")} (${op.daysAgo}d/${op.limit}d)` : `${t("Exp")}: ${fmtExp(m)}`}</div>
      <div class="where">${placeArt(m.location)}<div><small>${t("Stored in")}</small>${esc(m.location)}</div></div>
      ${rt ? `<p><strong>${t("Uses")}:</strong> ${esc(rt.uses)}</p>` : ""}
      <button class="btn easy-big-btn" data-act="read" data-id="${id}">${t("Read aloud")}</button>
      <button class="btn quiet easy-big-btn" data-act="flip" data-id="${id}">${t("Uses and warnings")}</button>
      ${usable && m.qty > 0 ? `<button class="btn quiet easy-big-btn" data-act="use" data-id="${id}">${t("Take 1 out")} (${m.qty} ${esc(m.unit)})</button>` : ""}
      <div class="row between"><button class="btn quiet sm" data-act="toggleSeniorTools">${t("Caregiver options")}</button><button class="btn quiet" data-act="close">${t("Close")}</button></div>
      ${showSeniorTools ? `<div class="row"><button class="btn quiet sm" data-act="edit" data-id="${id}" ${lock()}>${t("Edit")}</button><button class="btn danger sm" data-act="del" data-id="${id}" ${lock()}>${t("Delete")}</button></div>` : ""}
    </div>`);
    if (dlg.contains(document.activeElement) === false) $('[data-act="close"]', dlg)?.focus();
    return;
  }

  const openSection = needsOpenTrack
    ? (op
      ? `<div class="banner ${op.expiredByOpen ? "bad" : op.soonByOpen ? "warn" : "info"}">Opened ${op.daysAgo} day(s) ago (on ${esc(m.opened)}). Use within ${op.limit} days — ${op.expiredByOpen ? "discard now." : `${op.left} day(s) left.`}</div>`
      : (canEdit() ? `<p><button class="btn quiet sm" data-act="markOpened" data-id="${id}">${t("Mark as opened today")}</button></p>` : ""))
    : "";

  const front = `<div class="where">${placeArt(m.location)}<div><small>${t("Stored in")}</small>${esc(m.location)}</div></div>
    ${storWarn ? `<div class="banner warn"><strong>${t("Storage check")}:</strong> ${esc(storWarn)}</div>` : ""}
    ${openSection}
    ${m.photo ? `<p><img src="${esc(m.photo)}" alt="Photo of ${esc(m.name)}" style="max-width:100%;max-height:12rem;border-radius:12px"></p>` : ""}
    ${isExpired(m) ? `<div class="banner bad">${t("This pack is expired — do not use it.")}</div>` : ""}
    ${pills ? `<p><strong>${m.qty} ${esc(m.unit)}</strong> &mdash; ${usable ? t("Tap a tablet when you take one out of the strip.") : ""}</p>
      <div class="blister ${m.form === "Capsule" ? "caps" : ""}">${Array.from({ length: cap }, (_, i) => `<button class="pocket ${empty.has(i) ? "gone" : ""}" data-pop="${i}" aria-label="${empty.has(i) ? "Empty" : "Take out one"}" ${usable && !empty.has(i) ? "" : "disabled"}></button>`).join("")}</div>`
    : `<div class="row">${packArt(m)}<p><strong>${m.qty} ${esc(m.unit)}</strong></p><button class="btn" data-act="use" data-id="${id}" ${usable && m.qty > 0 ? "" : "disabled"}>${t("Used 1")}</button></div>`}
    <p class="muted">${t("Exp")} ${fmtExp(m)}. ${t("For")}: ${esc(m.forWhom || "not set")}.${m.rx ? " " + t("Prescription") + "." : ""}${m.notes ? " Note: " + esc(m.notes) : ""}</p>
    ${canEdit() ? `<h3>${t("Move to")}</h3><div class="chips">${places().filter(l => l !== m.location).map(l => `<button class="btn quiet" data-move="${places().indexOf(l)}">${esc(l)}</button>`).join("")}</div>` : ""}`;

  const about = rt ? `<h3>${t("Uses")}</h3><p>${esc(rt.uses)}</p><h3>${t("Warnings")}</h3><ul>${rt.warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
      <div class="banner info"><strong>${t("Storage guide")}:</strong> ${esc(rt.storageNote)}</div>
      <p class="muted">${t("Source")}: <a href="${esc(rt.url)}" target="_blank" rel="noopener">${esc(rt.source)}, ${esc(rt.name)}</a>. ${esc(rt.revised)}. ${t("Not reviewed by a pharmacist.")}</p>`
    : `<p>There is no checked information for this medicine yet. Read the leaflet in the pack or ask a pharmacist.</p>`;

  openDialog(`<div class="row between" style="margin-bottom:.35rem"><h1>${esc(m.name)} <span class="muted">${esc(m.strength)}</span></h1><button class="btn quiet sm" data-act="close">${t("Close")}</button></div>
    <div class="row between" style="margin-bottom:.45rem"><div class="row">${tags(m)}</div><div class="seg" role="group" aria-label="Language"><button type="button" data-set-lang="en" aria-pressed="${lang === "en"}">EN</button><button type="button" data-set-lang="hi" aria-pressed="${lang === "hi"}">हिन्दी</button></div></div>
    <div class="row" style="margin-top:.55rem"><button class="btn" data-act="flip" data-id="${id}" data-back="${back ? 1 : ""}">${t(back ? "Back to the pack" : "Uses and warnings")}</button><button class="btn quiet" data-act="read" data-id="${id}">${t("Read aloud")}</button></div>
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
  }, `Took out 1. ${m.qty - 1} left.`);
  if (openModal) showMed(id);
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
  commit(`set aside expired ${m.name} for disposal`, () => {
    state.disposal.unshift({ id: m.id, name: m.name, strength: m.strength, location: m.location, at: Date.now() });
    state.meds = state.meds.filter(x => x.id !== id);
  }, `${m.name} moved to Disposal bag.`);
  beep(420, 120, .22);
}

/* ---------- Add storage place dialog ---------- */
function showAddPlaceModal() {
  if (!canEdit()) return;
  openDialog(`<div class="row between" style="margin-bottom:.65rem">
      <h2>${t("Add place")}</h2>
      <button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button>
    </div>
    <p class="muted" style="margin-bottom:.85rem">Add a room, drawer, shelf, or bag where household medicines are kept.</p>
    <form id="addPlaceModal" class="form">
      <label class="full">Storage place name<input name="place" placeholder="e.g. Pooja room shelf" required maxlength="40"></label>
      <label class="full">Room condition${customSelect({ name: "kind", value: "dry", options: Object.entries(kindLabels).map(([k, lbl]) => [k, t(lbl)]) })}</label>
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
  const r = REFERENCES[refKey];
  box.innerHTML = `<div class="banner warn"><strong>Already at home:</strong> ${existing.map(m => `${esc(m.name)} (${esc(m.location)}, ${m.qty} ${esc(m.unit)})`).join(", ")} also contain(s) ${esc(r.name)}.</div>`;
}

function showForm(id, prefillRef = "", prefillLoc = "") {
  openId = null;
  const all = places(), here = prefillLoc || (current() === "cabinet" && place !== "all" ? all[place] : all[0]);
  const m = byId(id) || { name: "", ref: prefillRef || "", strength: "", form: "Tablet", qty: 10, unit: "tablets", low: 4, expiry: "", opened: "", location: here || "Cabinet", rx: false, forWhom: personFilter !== "all" ? personFilter : "Everyone", notes: "", photo: "" };
  const opt = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(l)}</option>`).join("");
  const datalist = `<datalist id="presetList">${PRESETS.map(p => `<option value="${esc(p.name)}">${esc(REFERENCES[p.ref]?.name || "")}</option>`).join("")}</datalist>`;

  openDialog(`<div class="row between" style="margin-bottom:.75rem"><h1 style="margin:0">${id ? t("Edit") : t("Add medicine")}</h1><button type="button" class="btn quiet sm" data-act="close">${t("Close")}</button></div>
    <form id="medForm" class="form" data-id="${id || ""}">
    ${!id ? `<div class="full chips" aria-label="Quick presets"><span class="muted" style="width:100%;font-size:.88rem">${t("Quick fill common packs:")}</span>${PRESETS.slice(0, 6).map(p => `<button type="button" class="btn quiet sm" data-preset="${esc(p.name)}">${esc(p.name)}</button>`).join("")}</div>` : ""}
    <label class="full">${t("Name on the pack")}<input name="name" list="presetList" required maxlength="60" value="${esc(m.name)}" autocomplete="off"></label>
    ${datalist}
    <label class="full">${t("Salt printed on the pack")}${customSelect({ name: "ref", value: m.ref, options: [["", t("Not listed, or a combination")], ...Object.entries(REFERENCES).map(([k, r]) => [k, refText(r).name])] })}</label>
    <div id="dupWarn" class="full"></div>
    <label>${t("Strength")}<input name="strength" maxlength="30" placeholder="500 mg" value="${esc(m.strength)}"></label>
    <label>${t("Form")}${customSelect({ name: "form", value: m.form, options: ["Tablet","Capsule","Syrup","Sachet","Drops","Ointment","Other"].map(f => [f, f]) })}</label>
    <label>${t("Quantity")}<input name="qty" type="number" min="0" required value="${m.qty}"></label>
    <label>${t("Counted in")}<input name="unit" required maxlength="20" value="${esc(m.unit)}"></label>
    <label>${t("Tell me when it drops to")}<input name="low" type="number" min="0" required value="${m.low}"></label>
    <label>${t("Expiry month")}<input name="expiry" type="month" required pattern="\\d{4}-\\d{2}" placeholder="YYYY-MM" value="${esc(m.expiry)}">
      <span class="chips" style="margin-top:.25rem"><button type="button" class="btn quiet sm" data-exp-add="6">+6m</button><button type="button" class="btn quiet sm" data-exp-add="12">+1y</button><button type="button" class="btn quiet sm" data-exp-add="24">+2y</button></span>
    </label>
    <label>${t("Stored in")}${customSelect({ name: "location", value: m.location, options: places().map(l => [l, l]) })}</label>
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
      const p = PRESETS.find(x => x.name.toLowerCase() === form.name.value.trim().toLowerCase());
      if (p) applyPreset(form, p, 0);
    });
  }
  const rmBtn = $("#rmPhotoBtn", form);
  if (rmBtn) rmBtn.onclick = () => { form.removePhoto.value = "1"; $("#scanPrev", form).style.display = "none"; rmBtn.remove(); };
  form.photo.addEventListener("change", async () => {
    const f = form.photo.files?.[0];
    if (!f) return;
    form.removePhoto.value = "";
    try {
      const dataUrl = await shrink(f);
      const img = $("#scanPrev", form);
      img.src = dataUrl; img.style.display = "block";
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

async function tryStripScan(imgEl, form, editingId) {
  const status = $("#scanStatus", form);
  if (!("TextDetector" in window)) {
    status.textContent = "Preview ready — verify name and expiry printed on your strip before saving.";
    return;
  }
  try {
    status.textContent = "Scanning strip text...";
    const detector = new window.TextDetector();
    const blocks = await detector.detect(imgEl);
    const text = blocks.map(b => b.rawValue).join(" ");
    const expMatch = text.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])\b/) || text.match(/\b(0[1-9]|1[0-2])[-/](20\d{2})\b/);
    let found = [];
    if (expMatch) {
      const ym = expMatch[1].length === 4 ? `${expMatch[1]}-${expMatch[2]}` : `${expMatch[2]}-${expMatch[1]}`;
      if (!form.expiry.value) form.expiry.value = ym;
      found.push(`expiry ${ym}`);
    }
    const presetHit = PRESETS.find(p => text.toLowerCase().includes(p.name.split(" ")[0].toLowerCase()));
    if (presetHit && !form.name.value.trim()) {
      applyPreset(form, presetHit, editingId);
      found.push(presetHit.name);
    }
    status.textContent = found.length
      ? `Detected ${found.join(", ")}. Please double-check against the photo before saving.`
      : "Photo loaded — check the strip photo above and enter details manually.";
  } catch (e) {
    status.textContent = "Preview ready — verify name and expiry printed on your strip before saving.";
  }
}

function shrink(file) {
  return new Promise((ok, fail) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = img.width * k; c.height = img.height * k; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", .7)); };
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
  const rt = refText(REFERENCES[refKey]);
  if (!rt) return;
  const text = `${rt.name}. ${t("Uses")}. ${rt.uses}. ${t("Storage guide")}. ${rt.storageNote}. ${t("Warnings")}. ${rt.warnings.join(" ")}`;
  speakText(text, btn, t("Read aloud"));
}

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch (e) { openDialog(`<h2>Select and copy this text</h2><textarea rows="10" style="width:100%" readonly>${esc(text)}</textarea><p><button class="btn quiet" data-act="close">${t("Close")}</button></p>`); $("textarea", dlg).select(); }
}

async function shareText(text) {
  if (navigator.share) {
    try { await navigator.share({ title: "MediShelf", text }); return; } catch (e) { /* fallback to WhatsApp */ }
  }
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
}

function confirmBox(title, text, yes, onYes) {
  openId = null;
  openDialog(`<h2>${title}</h2><p>${text}</p><div class="row between"><button class="btn quiet" data-act="close">${t("Cancel")}</button><button class="btn danger" id="yes">${yes}</button></div>`);
  $("#yes").onclick = () => { dlg.close(); onYes(); };
}

/* ---------- shelf check ---------- */
function startCheck(loc) {
  const ids = state.meds.filter(m => m.location === loc).map(m => m.id);
  if (!ids.length) return toast("Nothing stored in " + loc);
  run = { loc, ids, i: 0, ok: 0, skipped: 0, missing: [], history: [], count: byId(ids[0]).qty };
  render();
}
function answerCard(kind) {
  if (!run || run.i >= run.ids.length || run.busy) return;
  const m = byId(run.ids[run.i]);
  run.history.push({ state: JSON.stringify(state), ok: run.ok, skipped: run.skipped, missing: run.missing.map(x => ({ ...x })), count: run.count });
  run.busy = true;
  const card = $("#card"), dir = kind === "here" ? 1 : kind === "missing" ? -1 : 0;
  card.style.transition = "transform .25s, opacity .25s";
  card.style.transform = dir ? `translateX(${dir * 130}%) rotate(${dir * 18}deg)` : "translateY(-40px)";
  card.style.opacity = 0;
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
    save(); render();
    if (done) { confetti(); [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, f, .18), i * 130)); }
  }, 250);
}

/* ---------- validation & sharing ---------- */
function validateState(d) {
  return d && ["meds","members","locations","log"].every(k => Array.isArray(d[k])) && d.members.length && d.checks &&
    d.meds.every(m => Number.isInteger(m.id) && typeof m.name === "string" && typeof m.location === "string" && /^\d{4}-\d{2}$/.test(m.expiry) && Number.isFinite(m.qty) && m.qty >= 0 && Number.isFinite(m.low) && m.low >= 0 && (!m.opened || /^\d{4}-\d{2}-\d{2}$/.test(m.opened)) && (!m.photo || /^data:image\/jpeg;base64,[\w+/=]+$/.test(m.photo))) &&
    d.members.every(m => Number.isInteger(m.id) && typeof m.name === "string");
}

function buildShoppingText() {
  return "MediShelf " + t("Shopping list") + "\n" +
    state.meds.filter(m => (isLow(m) || isExpired(m)) && !bought.has(m.id))
      .map(m => `- ${m.name} ${m.strength}${m.rx ? ` (${t("Prescription")})` : ""}`).join("\n");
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
  signOut() {
    window.speechSynthesis?.cancel(); speakingBtn = null;
    if (dlg.open) dlg.close();
    setSession(null);
    state = null; run = null; query = ""; infoQuery = ""; personFilter = "all"; place = 0; bought.clear(); authErr = "";
    render();
  },
  add: () => canEdit() && showForm(),
  addRef: (id, b) => canEdit() && showForm(null, b.dataset.ref),
  edit: id => showForm(id),
  close: () => dlg.close(),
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
  dispose(id, b) { b.disabled = true; b.closest("li").classList.add("leaving"); setTimeout(() => dispose(id), 420); },
  confirmDispose(id) {
    const d = state.disposal.find(x => x.id === id);
    if (!d || !canEdit()) return;
    commit(`confirmed disposal of ${d.name}`, () => state.disposal = state.disposal.filter(x => x.id !== id), `${d.name} removed from disposal bag`);
  },
  del(id) { const m = byId(id); confirmBox(`Delete ${esc(m.name)}?`, "It will be removed from the shared cabinet.", t("Delete"), () => commit(`deleted ${m.name}`, () => state.meds = state.meds.filter(x => x.id !== id), `${m.name} deleted`)); },
  delPlace(id, b) {
    const loc = b.dataset.placeName;
    if (!canEdit() || !loc || places().length <= 1 || state.meds.some(m => m.location === loc)) return;
    commit(`removed empty place ${loc}`, () => { state.locations = state.locations.filter(l => l !== loc); delete state.placeKinds[loc]; }, `${loc} removed`);
  },
  copylist: () => copy(buildShoppingText(), "Shopping list copied"),
  copyCode: (id, b) => copy(b?.dataset.code || "", "Family code copied"),
  sharelist: () => shareText(buildShoppingText()),
  here: () => answerCard("here"), missing: () => answerCard("missing"), skip: () => answerCard("skip"),
  back() {
    if (run.busy || !run.history.length) return;
    const h = run.history.pop(); state = JSON.parse(h.state); Object.assign(run, { ok: h.ok, skipped: h.skipped, missing: h.missing, count: h.count }); run.i--; save(); render();
  },
  shareCabinet() {
    const light = { ...state, meds: state.meds.map(m => ({ ...m, photo: "" })), log: state.log.slice(0, 10) };
    const b64 = encodeShare(light);
    const url = location.href.split("#")[0] + "#share=" + encodeURIComponent(b64);
    copy(url, "Household link copied (photos omitted to keep link short)");
  },
  backup: () => copy(JSON.stringify(state), "Backup copied"),
  restore() { openDialog(`<h2>${t("Restore backup")}</h2><p>Paste a MediShelf backup. It replaces what is here now.</p><textarea id="paste" rows="8" style="width:100%" aria-label="Backup text"></textarea><div class="row between"><button class="btn quiet" data-act="close">${t("Cancel")}</button><button class="btn" data-act="doRestore">Restore</button></div>`); },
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
  if (session && state && current() === "check" && run && !dlg.open && canEdit() && !e.target.closest("input,select")) {
    if (e.key === "ArrowRight") answerCard("here");
    if (e.key === "ArrowLeft") answerCard("missing");
  }
});

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!e.target.closest(".lang-dd,.ms-dd")) {
    $$(".lang-pop,.ms-dd-pop").forEach(p => p.hidden = true);
    $$("[data-lang-toggle],[data-dd-toggle]").forEach(tbtn => tbtn.setAttribute("aria-expanded", "false"));
  }
  if (!b || ignoreClick) return;
  const d = b.dataset;
  if ("langToggle" in d || "ddToggle" in d) {
    const dd = b.closest(".lang-dd,.ms-dd"), pop = $(".lang-pop,.ms-dd-pop", dd);
    const open = pop.hidden;
    $$(".lang-pop,.ms-dd-pop").forEach(p => p.hidden = true);
    $$("[data-lang-toggle],[data-dd-toggle]").forEach(tbtn => tbtn.setAttribute("aria-expanded", "false"));
    pop.hidden = !open;
    b.setAttribute("aria-expanded", String(open));
    return;
  }
  if (d.setLang) {
    lang = d.setLang;
    pref("lang", lang);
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
    pop.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = b.textContent;
    $$(".ms-dd-pop button", dd).forEach(opt => opt.setAttribute("aria-current", opt === b ? "true" : "false"));
    const hid = $("input[type=hidden]", dd);
    if (hid) {
      hid.value = d.ddVal;
      hid.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (d.landRoomSelect) {
      landCat = d.ddVal;
      render();
      return;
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
  if (d.authTab) { authMode = d.authTab; authErr = ""; return dlg.open ? openDialog(authMarkup()) : render(); }
  if (b.id === "signOut") return actions.signOut();
  if (b.id === "easy") { easy = easy === "on" ? "off" : "on"; pref("easy", easy); return render(); }
  if (b.id === "sound") { sound = sound === "on" ? "off" : "on"; pref("sound", sound); beep(660); return render(); }
  if (d.size) { size = d.size; pref("size", size); return render(); }
  if (d.act === "openAuth") return actions.openAuth(0, b);
  if (d.act === "close" && (!session || !state)) return dlg.close();
  if (d.act === "signInDemo") return actions.signInDemo();
  if (d.landCat) {
    landCat = d.landCat;
    render();
    $("#sample-packs")?.scrollIntoView?.({ behavior: "smooth" });
    return;
  }
  if (d.landInspect) return showLandInspect(+d.landInspect);
  if (d.landStory) { landStoryIdx = (landStoryIdx + +d.landStory + landStories.length) % landStories.length; return render(); }
  if (d.landPop) { const item = landItems.find(x => x.id === +d.landPop); if (item && item.qty > 0) { item.qty--; beep(900, 180); } return render(); }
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
  if (d.infoRef) {
    infoSel = d.infoRef;
    const grid = $("#infoGrid");
    if (grid) grid.innerHTML = views.infoCards();
    return;
  }
  if (d.homePlace !== undefined) { place = +d.homePlace; history.replaceState(null, "", "#cabinet"); return render(); }
  if (d.quickUse) { beep(900, 180); return takeOne(+d.quickUse, undefined, false); }
  if (d.cabView) { cabView = d.cabView; render(); return triggerStageMotion(); }
  if (d.open) { beep(600, 760, .06); return showMed(+d.open); }
  if (d.place) { place = d.place === "all" ? "all" : +d.place; swing = true; beep(180, 320, .2); render(); return triggerStageMotion(); }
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
  if (d.pop) { b.classList.add("popping"); b.disabled = true; beep(900, 180); const id = openId; return void setTimeout(() => takeOne(id, +d.pop), 230); }
  if (d.move) { const id = openId; move(id, places()[+d.move]); return showMed(id); }
  if (d.step) { run.count = Math.max(0, run.count + +d.step); $("#count").value = run.count; return beep(500 + 100 * +d.step, 500, .05); }
  if (d.member) { state.me = +d.member; save(); return render(); }
  if (d.check) return startCheck(places()[+d.check]);
  if (d.act) actions[d.act](+d.id, b);
});
document.addEventListener("input", e => {
  if (e.target.id === "lq") {
    landQuery = e.target.value;
    const grid = $("#landGrid");
    if (grid) grid.innerHTML = renderLandCards();
    return;
  }
  if (!session || !state) return;
  if (e.target.id === "q") { query = e.target.value; searchChanged(); }
  if (e.target.id === "iq") {
    infoQuery = e.target.value;
    const grid = $("#infoGrid");
    if (grid) grid.innerHTML = views.infoCards();
  }
});
document.addEventListener("change", e => {
  if (!session || !state) return;
  if (e.target.id === "who") { state.me = +e.target.value; run = null; save(); render(); }
  if (e.target.dataset.kind) {
    if (!canEdit()) return;
    state.placeKinds[e.target.dataset.kind] = e.target.value;
    logIt(`updated storage condition for ${e.target.dataset.kind}`);
    save(); render();
  }
  if (e.target.dataset.buy) { const id = +e.target.dataset.buy; e.target.checked ? bought.add(id) : bought.delete(id); e.target.closest("li").classList.toggle("done", e.target.checked); if (e.target.checked) beep(700, 1000); }
});
document.addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, d = new FormData(f);
  if (f.id === "codeLoginForm") {
    const code = (d.get("code") || "").trim().toUpperCase();
    const memberName = (d.get("memberName") || "").trim();
    const auth = readAuth();
    const entry = Object.entries(auth.households).find(([, h]) => h.code === code);
    if (!entry) { authErr = "Family code not found on this browser."; return render(); }
    const [hhId, hh] = entry;
    const sess = { type: "user", userId: "code_" + hhId, hhId };
    const loaded = loadHousehold(sess);
    if (!loaded) { authErr = "Household data could not be loaded."; return render(); }
    if (memberName) {
      const existing = loaded.members.find(m => m.name.toLowerCase() === memberName.toLowerCase());
      if (existing) loaded.me = existing.id;
      else {
        const nextId = Math.max(0, ...loaded.members.map(m => m.id)) + 1;
        loaded.members.push({ id: nextId, name: memberName, role: "edit" });
        loaded.me = nextId;
      }
    }
    authErr = "";
    if (dlg.open) dlg.close();
    setSession(sess);
    state = loaded;
    save();
    place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
    if (!pendingShare) history.replaceState(null, "", "#home");
    render();
    toast(`Signed in to ${hh.name}`);
    if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
    return;
  }
  if (f.id === "loginForm") {
    const username = (d.get("username") || "").trim().toLowerCase();
    const password = String(d.get("password") || "");
    const auth = readAuth();
    const passHash = await hashSecret(password);
    const user = auth.users.find(u => u.username === username && u.passHash === passHash);
    if (!user) { authErr = "Invalid username or password."; return render(); }
    const sess = { type: "user", userId: user.id, hhId: user.hhId };
    const loaded = loadHousehold(sess);
    if (!loaded) { authErr = "Household data for this account could not be found."; return render(); }
    const memberMatch = loaded.members.find(m => m.name.toLowerCase() === user.name.toLowerCase());
    if (memberMatch) loaded.me = memberMatch.id;
    authErr = "";
    if (dlg.open) dlg.close();
    setSession(sess);
    state = loaded;
    place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
    if (!pendingShare) history.replaceState(null, "", "#home");
    render();
    toast(`Welcome back, ${user.name}`);
    if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
    return;
  }
  if (f.id === "signupForm") {
    const fullName = (d.get("fullName") || "").trim();
    const username = (d.get("username") || "").trim().toLowerCase();
    const password = String(d.get("password") || "");
    const hhName = (d.get("householdName") || "").trim() || `${fullName}'s Home`;
    const joinCode = (d.get("joinCode") || "").trim().toUpperCase();
    if (!fullName || !username || password.length < 4) { authErr = "Enter name, username, and a 4+ character password."; return render(); }
    const auth = readAuth();
    if (auth.users.some(u => u.username === username)) { authErr = "An account with that email or username already exists."; return render(); }
    let hhId = "";
    let hhState = null;
    if (joinCode) {
      const entry = Object.entries(auth.households).find(([, h]) => h.code === joinCode);
      if (!entry) { authErr = "Household code not found on this browser."; return render(); }
      hhId = entry[0];
      hhState = loadHousehold({ type: "user", hhId }) || emptyHousehold(fullName);
      if (!hhState.members.some(m => m.name.toLowerCase() === fullName.toLowerCase())) {
        const nextId = Math.max(0, ...hhState.members.map(m => m.id)) + 1;
        hhState.members.push({ id: nextId, name: fullName, role: "edit" });
        hhState.me = nextId;
      }
    } else {
      hhId = "hh_" + Date.now();
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      auth.households[hhId] = { name: hhName, code };
      hhState = emptyHousehold(fullName);
    }
    const userId = "u_" + Date.now();
    const passHash = await hashSecret(password);
    auth.users.push({ id: userId, name: fullName, username, passHash, hhId });
    writeAuth(auth);
    const sess = { type: "user", userId, hhId };
    setSession(sess);
    state = hhState;
    save();
    authErr = "";
    if (dlg.open) dlg.close();
    place = 0; personFilter = "all"; run = null; bought.clear(); swing = true;
    if (!pendingShare) history.replaceState(null, "", "#home");
    render();
    toast(`Account created for ${fullName}`);
    if (pendingShare) { const h = pendingShare; pendingShare = ""; checkIncomingShare(h); }
    return;
  }
  if (!session || !state || !canEdit()) return;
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
      opened: (d.get("opened") || "").trim()
    };
    ["name","ref","strength","form","unit","expiry","location","forWhom","notes"].forEach(k => med[k] = d.get(k).trim());
    if (!state.locations.includes(med.location)) state.locations.push(med.location);
    if (old) {
      if (med.qty > old.qty || med.form !== old.form) { delete old.pack; delete old.holes; }
      if (med.qty > old.qty || med.expiry !== old.expiry) bought.delete(id);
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
  if (current() !== "check") run = null; swing = current() === "cabinet"; render();
});
checkIncomingShare();
render();
