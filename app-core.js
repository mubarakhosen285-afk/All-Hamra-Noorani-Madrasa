/* =====================================================================
   app-core.js — নতুন পেজগুলোর (identity / fee / payment / hajira / ক্লাস) সাধারণ কোড
   - শিক্ষার্থীর পাবলিক তালিকা ও যাচাইকৃত বেতন তথ্য Worker থেকে আসে;
     ব্রাউজার সরাসরি ব্যক্তিগত শিক্ষার্থী-রেকর্ড পড়ে না।
   - বাকি Firebase কনফিগ, ডেটা-পাথ ও হিসাবের নিয়ম আগের মতোই।
   ===================================================================== */
import { initializeApp, getApps, getApp } from "./firebase-bundle.js";
import { getDatabase, ref, get, push, set } from "./firebase-bundle.js";

export { ref, get, push, set };

const firebaseConfig = {
  apiKey: "AIzaSyCIoSIq3Ci9wODl_OMk5XDMrAK7mVLQvzs",
  authDomain: "madrasa-admission-system.firebaseapp.com",
  databaseURL: "https://madrasa-admission-system-default-rtdb.firebaseio.com",
  projectId: "madrasa-admission-system",
  storageBucket: "madrasa-admission-system.firebasestorage.app",
  messagingSenderId: "722552487890",
  appId: "1:722552487890:web:7a8f6d8deb5da44c11520b"
};

export const db = getDatabase(getApps().length ? getApp() : initializeApp(firebaseConfig));

/* Worker-এর ঠিকানা — chat-config.js-এর একই URL */
export const WORKER_BASE = "https://al-hamra-ai-chatbot.mubarakhosen285.workers.dev";

/* ---------- শ্রেণি ---------- */
export const CLASSES = [
  { name: "শিশু শ্রেণি", code: "c0" },
  { name: "প্রথম শ্রেণি", code: "c1" },
  { name: "দ্বিতীয় শ্রেণি", code: "c2" },
  { name: "তৃতীয় শ্রেণি", code: "c3" }
];
export const CODE_BY_NAME = Object.fromEntries(CLASSES.map(c => [c.name, c.code]));
export const NAME_BY_CODE = Object.fromEntries(CLASSES.map(c => [c.code, c.name]));
export const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

/* ---------- ছোট সহায়ক ফাংশন ---------- */
/* বাংলা অঙ্ক — কমা ছাড়া (২০২৬ কখনো ২,০২৬ হবে না) */
export const bn = n => String(n ?? "").replace(/[0-9]/g, d => "০১২৩৪৫৬৭৮৯"[d]);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
export const toEn = s => String(s ?? "").replace(/[০-৯]/g, d => "0123456789"["০১২৩৪৫৬৭৮৯".indexOf(d)]);
export const norm = s => toEn(s).replace(/[\s\-.()]/g, "").replace(/^\+880/, "0").replace(/^880/, "0");
export const normName = s => String(s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
export const money = n => "৳" + bn(Number(n || 0).toLocaleString("en-US"));
export const parseAmount = v => { const t = toEn(String(v || "")).replace(/[^0-9]/g, ""); return t ? parseInt(t, 10) : NaN; };
export const initial = name => (String(name || "ছ").trim()[0] || "ছ").toUpperCase();
export const getPhoto = s => (s && s.photo) || "";

export function fmtDateTime(ts) {
  const d = new Date(Number(ts));
  if (!ts || isNaN(d.getTime())) return "—";
  try {
    return d.toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", numberingSystem: "beng" }).replace(/,/g, "") +
      " " + d.toLocaleTimeString("bn-BD", { hour: "numeric", minute: "2-digit", numberingSystem: "beng" });
  } catch (e) { return d.toLocaleString(); }
}

export function withTimeout(promise, ms = 6000) {
  return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

/* ---------- শিক্ষার্থী (শুধু পাবলিক তথ্য) ---------- */
export function studentCode(s) { return CODE_BY_NAME[String((s && s.className) || "").trim()] || ""; }
export function studentKey(s) { return "student:" + (studentCode(s) || "legacy") + ":" + String((s && s.roll) || ""); }

const PUBLIC_CACHE_KEY = "ahnm_public_students_cache_v1";
const LEGACY_PRIVATE_KEYS = ["ahnm_students_cache_v2", "alHamraMadrasaFirebaseCache_v1"];
const LEGACY_FEE_CACHE_PREFIX = "ahnm_fee_cache_v1:";

/* আগের সংস্করণের ক্যাশে ব্যক্তিগত তথ্য থাকতে পারে — পেলেই মুছে ফেলা হয় */
export function purgeLegacyPrivateCache() {
  const stores = [];
  try { stores.push(localStorage); } catch (e) {}
  try { stores.push(sessionStorage); } catch (e) {}
  for (const store of stores) {
    try {
      for (let i = store.length - 1; i >= 0; i--) {
        const k = store.key(i);
        if (k && (LEGACY_PRIVATE_KEYS.includes(k) || k.startsWith(LEGACY_FEE_CACHE_PREFIX))) store.removeItem(k);
      }
    } catch (e) {}
  }
}
purgeLegacyPrivateCache();

/* পাবলিক তালিকায় শুধু এই চারটি ফিল্ডই থাকবে (নাম, রোল, শ্রেণি, ছবি) */
function sanitizePublicStudent(x) {
  if (!x || typeof x !== "object" || !x.name) return null;
  return {
    name: String(x.name),
    roll: (typeof x.roll === "string" || typeof x.roll === "number") ? x.roll : String(x.roll ?? ""),
    className: String(x.className || ""),
    photo: String(x.photo || "")
  };
}
function sortPublicStudents(list) {
  const order = Object.fromEntries(CLASSES.map((c, i) => [c.name, i]));
  return list.sort((a, b) =>
    ((order[String(a.className || "").trim()] ?? 99) - (order[String(b.className || "").trim()] ?? 99)) ||
    ((parseInt(a.roll, 10) || 0) - (parseInt(b.roll, 10) || 0)) ||
    String(a.name).localeCompare(String(b.name), "bn"));
}

/* timeout-সহ JSON fetch; ব্যর্থ হলে ছুড়ে দেয় — ডাকা পাশ সিদ্ধান্ত নেবে */
async function fetchJson(url, options = {}, ms = 10000) {
  let ctrl = null, timer = null;
  const opts = Object.assign({ cache: "no-store", credentials: "omit" }, options);
  if (typeof AbortController !== "undefined") {
    ctrl = new AbortController();
    opts.signal = ctrl.signal;
    timer = setTimeout(() => ctrl.abort(), ms);
  }
  try {
    const res = await withTimeout(fetch(url, opts), ms + 2000);
    let data = null;
    try { data = await res.json(); } catch (e) {}
    return { res, data };
  } finally { if (timer) clearTimeout(timer); }
}

/* পাবলিক শিক্ষার্থী তালিকা Worker থেকে; ক্যাশেও শুধু পাবলিক ফিল্ডই থাকে।
   গতি: ক্যাশ-প্রথম (stale-while-revalidate) — ক্যাশে তালিকা থাকলে
   নেটওয়ার্কের অপেক্ষা না করে সঙ্গে সঙ্গে সেটাই ফেরত যায়, পেছনে নতুনটা
   এনে ক্যাশ হালনাগাদ হয়; onUpdate দেওয়া থাকলে নতুন তালিকা পেজে
   দেখানোর সুযোগ পায়। ক্যাশ না থাকলেই শুধু নেটওয়ার্কের জন্য অপেক্ষা। */
let studentsRefreshInFlight = null;
function refreshStudentsInBackground(onUpdate) {
  if (studentsRefreshInFlight) {
    if (typeof onUpdate === "function") studentsRefreshInFlight.then(onUpdate).catch(() => {});
    return studentsRefreshInFlight;
  }
  studentsRefreshInFlight = (async () => {
    const { res, data } = await fetchJson(WORKER_BASE + "/public-students?class=all",
      { headers: { Accept: "application/json" }, cache: "default" }, 10000);
    if (!res.ok) throw Object.assign(new Error("public-students-" + res.status), { status: res.status });
    if (!Array.isArray(data)) throw new Error("public-students-invalid");
    const list = sortPublicStudents(data.map(sanitizePublicStudent).filter(Boolean));
    if (data.length && !list.length) throw new Error("public-students-invalid");
    try { localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify({ at: Date.now(), list })); } catch (e) {}
    return list;
  })();
  studentsRefreshInFlight
    .then(list => { if (typeof onUpdate === "function") onUpdate(list); })
    .catch(() => {})
    .finally(() => { studentsRefreshInFlight = null; });
  return studentsRefreshInFlight;
}
export async function loadStudents(onUpdate) {
  purgeLegacyPrivateCache();
  const c = cachedStudents();
  if (c && c.list.length) {
    if (navigator.onLine !== false) refreshStudentsInBackground(onUpdate);
    return c.list;
  }
  if (navigator.onLine === false) throw new Error("offline");
  return refreshStudentsInBackground(onUpdate);
}

/* নেটওয়ার্ক না থাকলে শুধু পাবলিক নাম-তালিকা দেখানোর জন্য */
export function cachedStudents() {
  purgeLegacyPrivateCache();
  try {
    const c = JSON.parse(localStorage.getItem(PUBLIC_CACHE_KEY) || "null");
    if (c && Array.isArray(c.list)) {
      return { at: Number(c.at) || 0, list: sortPublicStudents(c.list.map(sanitizePublicStudent).filter(Boolean)) };
    }
  } catch (e) {}
  return null;
}

/* ---------- পরিচয় (প্রবেশের সময় দেওয়া তথ্য) ----------
   একই কী (ahnm_visitor_entry_data) ও আগের কাঠামোই থাকে: উপরের ঘরগুলো
   (studentName/className/studentRoll/photo) সবসময় বাছাই করা সন্তানের,
   যাতে পুরনো পেজগুলো আগের মতোই কাজ করে। সাথে children তালিকা ও
   selectedIndex যোগ হয়েছে (সর্বোচ্চ ৫ জন সন্তান, ২০২৬-১২-১৭)। */
export const ID_KEY = "ahnm_visitor_entry_data";
export const ID_DONE = "ahnm_visitor_entry_done";
export const ID_SKIP = "ahnm_visitor_entry_skipped";
export const MAX_CHILDREN = 5;

function childFromRecord(r) {
  if (!r || !r.studentName || !r.className) return null;
  return {
    studentName: String(r.studentName), className: String(r.className),
    studentRoll: r.studentRoll ?? "", photo: r.photo || "",
    firebaseKey: r.firebaseKey || "", createdAt: r.createdAt || 0,
    date: r.date || "", editToken: r.editToken || ""
  };
}
function childKeyOf(c) {
  return String(c.className || "") + "|" + String(c.studentRoll ?? "") + "|" + String(c.studentName || "").trim().toLowerCase();
}
/* পুরনো একক পরিচয়কে এক-সন্তানের তালিকায় রূপ দেওয়া; বাছাই করা সন্তানকে উপরে রাখা */
export function normalizeIdentity(r) {
  if (!r || typeof r !== "object") return null;
  let children = [];
  if (Array.isArray(r.children)) {
    const seen = new Set();
    for (const c of r.children) {
      const child = childFromRecord(c);
      if (!child || seen.has(childKeyOf(child))) continue;
      seen.add(childKeyOf(child)); children.push(child);
      if (children.length >= MAX_CHILDREN) break;
    }
  }
  if (!children.length) {
    const one = childFromRecord(r);
    if (one) children = [one];
  }
  let idx = Number.isInteger(r.selectedIndex) ? r.selectedIndex : 0;
  if (idx < 0 || idx >= children.length) idx = 0;
  const out = { ...r, children, selectedIndex: idx };
  const sel = children[idx];
  if (sel) {
    out.studentName = sel.studentName; out.className = sel.className;
    out.studentRoll = sel.studentRoll; out.photo = sel.photo || "";
    if (sel.firebaseKey) out.firebaseKey = sel.firebaseKey;
  }
  return out;
}
function writeIdentityRecord(rec) {
  const text = JSON.stringify(rec);
  localStorage.setItem(ID_KEY, text);
  localStorage.setItem(ID_DONE, "yes");
  sessionStorage.setItem(ID_KEY, text);
  sessionStorage.setItem(ID_DONE, "yes");
  sessionStorage.removeItem(ID_SKIP);
}
export function getIdentity() {
  try {
    const raw = localStorage.getItem(ID_KEY) || sessionStorage.getItem(ID_KEY);
    const r = raw ? JSON.parse(raw) : null;
    if (!r || typeof r !== "object") return null;
    const rec = normalizeIdentity(r);
    /* পুরনো রেকর্ড হলে রূপান্তরিত আকারে সংরক্ষণ — যাচাই এতে মুছে না */
    if (rec && !Array.isArray(r.children)) { try { writeIdentityRecord(rec); } catch (e) {} }
    return rec;
  } catch (e) { return null; }
}
export function saveIdentityLocal(visit) {
  try { writeIdentityRecord(normalizeIdentity(visit) || visit); }
  catch (e) { console.warn("পরিচয় এই ব্রাউজারে সংরক্ষণ করা যায়নি:", e); }
}
export function clearIdentityLocal() {
  try {
    localStorage.removeItem(ID_KEY); localStorage.removeItem(ID_DONE);
    sessionStorage.removeItem(ID_KEY); sessionStorage.removeItem(ID_DONE);
  } catch (e) {}
}
export function identityChildren() {
  const r = getIdentity();
  return r && Array.isArray(r.children) ? r.children : [];
}
/* সন্তান বদলানো — বেতন যাচাই মোছে না */
export function selectChild(index) {
  const r = getIdentity();
  if (!r || !r.children.length) return null;
  r.selectedIndex = Math.min(Math.max(0, index | 0), r.children.length - 1);
  const rec = normalizeIdentity(r);
  try { writeIdentityRecord(rec); } catch (e) {}
  return rec;
}
/* নতুন সন্তান যোগ (visitorEntry আগেই জমা দেওয়া থাকতে হবে); সফল হলে তাকেই বাছাই করা হয় */
export function addChildToIdentity(childVisit) {
  const r = getIdentity();
  if (!r) return { ok: false, reason: "no-identity" };
  const child = childFromRecord(childVisit);
  if (!child) return { ok: false, reason: "invalid" };
  if (r.children.some(c => childKeyOf(c) === childKeyOf(child))) return { ok: false, reason: "duplicate" };
  if (r.children.length >= MAX_CHILDREN) return { ok: false, reason: "max" };
  r.children.push(child);
  r.selectedIndex = r.children.length - 1;
  const rec = normalizeIdentity(r);
  try { writeIdentityRecord(rec); } catch (e) { return { ok: false, reason: "save-failed" }; }
  return { ok: true, record: rec };
}
/* সন্তান বাদ দেওয়া — শেষ একজনকে বাদ দেওয়া যায় না (পুরো পরিচয় মুছতে হয়); যাচাই মোছে না */
export function removeChildFromIdentity(index) {
  const r = getIdentity();
  if (!r || r.children.length <= 1 || index < 0 || index >= r.children.length) return null;
  r.children.splice(index, 1);
  if (r.selectedIndex >= r.children.length) r.selectedIndex = r.children.length - 1;
  else if (index < r.selectedIndex) r.selectedIndex -= 1;
  const rec = normalizeIdentity(r);
  try { writeIdentityRecord(rec); } catch (e) {}
  return rec;
}
/* Firebase-এ একই কাঠামোয় (visitorEntries) জমা */
export async function pushVisit(visit) {
  const savedRef = await withTimeout(push(ref(db, "visitorEntries"), visit), 12000);
  if (!savedRef || !savedRef.key) throw new Error("no key");
  return savedRef.key;
}
export function newToken() {
  return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2));
}
export function identityStudent() {
  const r = getIdentity();
  if (!r || !r.studentName || !r.className) return null;
  return { name: r.studentName, className: r.className, roll: r.studentRoll, code: CODE_BY_NAME[r.className] || "" };
}

/* পরিচয় যাচাই (২০২৭-০১-০২ গুরুতর ভুল ঠিক): শুধু শ্রেণি+রোল দিয়ে শিক্ষার্থী
   নেওয়া যাবে না — নতুন বছরে রোলের মালিক বদলে গেলে অন্য শিশুর তথ্য দেখাত।
   নিয়ম: নাম+শ্রেণি+রোল হুবহু মিললে সেই শিক্ষার্থী; না মিললে একই নামের
   ঠিক একজন থাকলে পরিচয় তার বর্তমান শ্রেণি/রোলে হালনাগাদ হয়; একই নামের
   একাধিক বা কেউ না থাকলে null (ভুল শিশু দেখানোর চেয়ে আবার পরিচয় চাওয়া নিরাপদ)। */
export function resolveIdentityStudent(list) {
  const r = getIdentity();
  if (!r || !r.studentName || !Array.isArray(list) || !list.length) return null;
  const name = normName(r.studentName);
  const exact = list.filter(s => normName(s.name) === name &&
    String(s.className || "").trim() === String(r.className || "").trim() &&
    String(s.roll ?? "") === String(r.studentRoll ?? ""));
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const sameName = list.filter(s => normName(s.name) === name);
  if (sameName.length !== 1) return null;
  const s = sameName[0];
  const idx = r.selectedIndex || 0;
  if (r.children && r.children[idx]) {
    r.children[idx].className = s.className;
    r.children[idx].studentRoll = s.roll;
    r.children[idx].photo = s.photo || r.children[idx].photo || "";
  }
  r.className = s.className; r.studentRoll = s.roll; r.photo = s.photo || r.photo || "";
  try { writeIdentityRecord(normalizeIdentity(r) || r); } catch (e) {}
  return s;
}

/* ---------- বেতন খাতা দেখার যাচাই ----------
   নাম+মোবাইল সার্ভারে মিললে এই ব্রাউজারে (localStorage) ৩০ দিন মনে থাকে
   যে শিক্ষার্থীটি যাচাই করা হয়েছিল। তবে বেতনের তথ্য পেতে সার্ভারের
   স্বল্পমেয়াদি টোকেনও লাগে (নিচে) — টোকেন না থাকলে/মেয়াদ শেষ হলে
   আবার মোবাইল নম্বর দিয়ে যাচাই করতে হয়। একাধিক শিক্ষার্থী (ভাই-বোন)
   যাচাই করা থাকলে সবার তথ্য আলাদা আলাদা থাকে। */
const VKEY = "ahnm_fee_verified_v1";
const OFFLINE_DUE_PREFIX = "ahnm_offline_due_v1:";
export const VERIFY_MS = 30 * 24 * 60 * 60 * 1000; /* ১ মাস = ৩০ দিন */
function readVerifiedMap() {
  let map = {};
  try {
    const raw = localStorage.getItem(VKEY) || sessionStorage.getItem(VKEY);
    const v = raw ? JSON.parse(raw) : null;
    if (v && typeof v === "object") {
      if (v.key && v.ts) map[v.key] = Number(v.ts) || 0; /* আগের একক-এন্ট্রি ফরম্যাট */
      else for (const k of Object.keys(v)) { const ts = Number(v[k]); if (ts) map[k] = ts; }
    }
  } catch (e) {}
  const now = Date.now();
  let changed = false;
  for (const k of Object.keys(map)) {
    if (!map[k] || now - map[k] >= VERIFY_MS) {
      delete map[k]; changed = true;
      try { localStorage.removeItem(OFFLINE_DUE_PREFIX + k); } catch (e) {}
    }
  }
  if (changed) writeVerifiedMap(map);
  return map;
}
function writeVerifiedMap(map) {
  try { localStorage.setItem(VKEY, JSON.stringify(map)); sessionStorage.removeItem(VKEY); }
  catch (e) { try { sessionStorage.setItem(VKEY, JSON.stringify(map)); } catch (e2) {} }
}
export function markVerified(s) {
  if (!s) return;
  try { const map = readVerifiedMap(); map[studentKey(s)] = Date.now(); writeVerifiedMap(map); } catch (e) {}
}
export function isVerified(code, roll) {
  try {
    const ts = readVerifiedMap()["student:" + code + ":" + roll];
    return !!ts && Date.now() - ts < VERIFY_MS;
  } catch (e) { return false; }
}
export function clearVerified() {
  try { localStorage.removeItem(VKEY); sessionStorage.removeItem(VKEY); } catch (e) {}
  clearAllFeeTokens();
  clearAllOfflineDue();
}

/* ---------- সার্ভারের যাচাই-টোকেন (এই ডিভাইসের localStorage-এ) ----------
   সার্ভারের টোকেন ৩০ দিনের (মালিকের সিদ্ধান্ত ২০২৬-১২-১৫: অভিভাবকরা
   অভ্যস্ত হলে পরে কমানো হবে); মেয়াদ শেষের ঠিক আগের মুহূর্ত এড়াতে
   এখানে ২৯ দিন ধরা হয়। */
const FEE_TOKEN_PREFIX = "ahnm_fee_token_v1:";
const FEE_TOKEN_MS = 29 * 24 * 60 * 60 * 1000; /* ৩০ দিনের টোকেন, শেষ মুহূর্ত এড়াতে ২৯ দিন */
function feeTokenKey(code, roll) { return FEE_TOKEN_PREFIX + "student:" + code + ":" + String(roll ?? ""); }
function saveFeeToken(code, roll, token) {
  if (!code || roll === undefined || roll === null || !token) return;
  try { localStorage.setItem(feeTokenKey(code, roll), JSON.stringify({ token: String(token), exp: Date.now() + FEE_TOKEN_MS })); } catch (e) {}
}
function readFeeToken(code, roll) {
  try {
    const v = JSON.parse(localStorage.getItem(feeTokenKey(code, roll)) || "null");
    if (v && v.token) {
      if (v.exp && Date.now() >= Number(v.exp)) { localStorage.removeItem(feeTokenKey(code, roll)); return ""; }
      return String(v.token);
    }
  } catch (e) {}
  return "";
}
export function hasFeeToken(code, roll) { return !!readFeeToken(code, roll); }
export function clearFeeToken(code, roll) {
  try { localStorage.removeItem(feeTokenKey(code, roll)); } catch (e) {}
  try { sessionStorage.removeItem(feeTokenKey(code, roll)); } catch (e) {}
}
function clearAllFeeTokens() {
  for (const store of [localStorage, sessionStorage]) {
    try {
      for (let i = store.length - 1; i >= 0; i--) {
        const k = store.key(i);
        if (k && k.startsWith(FEE_TOKEN_PREFIX)) store.removeItem(k);
      }
    } catch (e) {}
  }
}

/* ---------- অফলাইনে শুধু বকেয়া (মালিকের সিদ্ধান্ত ২০২৬-১২-১৫) ----------
   গ্রামের অভিভাবকদের সুবিধার জন্য যাচাই সফল হলে শুধু বকেয়ার অঙ্ক আর
   হালনাগাদের তারিখ-সময় এই ডিভাইসে থাকে — মোবাইল নম্বর, পিতার নাম,
   ঠিকানা বা মাসভিত্তিক হিসাব নয়। যাচাইয়ের ৩০ দিনের মেয়াদ শেষ হলে
   বা পরিচয় মুছলে এটাও মুছে যায়। */
function offlineDueKey(code, roll) { return OFFLINE_DUE_PREFIX + "student:" + code + ":" + String(roll ?? ""); }
export function saveOfflineDue(code, roll, due) {
  if (!code || roll === undefined || roll === null || typeof due !== "number" || !isFinite(due)) return;
  try {
    localStorage.setItem(offlineDueKey(code, roll),
      JSON.stringify({ due: Math.max(0, Math.round(due)), at: Date.now() }));
  } catch (e) {}
}
export function getOfflineDue(code, roll) {
  if (!code || roll === undefined || roll === null) return null;
  if (!isVerified(code, roll)) {
    try { localStorage.removeItem(offlineDueKey(code, roll)); } catch (e) {}
    return null;
  }
  try {
    const v = JSON.parse(localStorage.getItem(offlineDueKey(code, roll)) || "null");
    if (v && typeof v.due === "number" && isFinite(v.due) && v.at) {
      return { due: Math.max(0, v.due), at: Number(v.at) };
    }
  } catch (e) {}
  return null;
}
export function clearOfflineDue(code, roll) {
  try { localStorage.removeItem(offlineDueKey(code, roll)); } catch (e) {}
}
function clearAllOfflineDue() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(OFFLINE_DUE_PREFIX)) localStorage.removeItem(k);
    }
  } catch (e) {}
}
/* অফলাইনে দেখানোর সহজ বাংলা বার্তা (সব পেজে একই) */
export function offlineDueHtml(code, roll) {
  const o = getOfflineDue(code, roll);
  if (!o) return "";
  return `<div class="msg warn" role="alert">📡 ইন্টারনেট নেই — আগের তথ্য দেখানো হচ্ছে।<br>` +
    `<b>বকেয়া: ${esc(money(o.due))}</b> (সর্বশেষ হালনাগাদ: ${esc(fmtDateTime(o.at))})<br>` +
    `পুরো খাতা দেখতে ইন্টারনেট চালু করুন।</div>`;
}

/* ---------- মোবাইল নম্বরের ইঙ্গিত (যাচাই পেজের জন্য) ----------
   অনেক অভিভাবক মনে রাখতে পারেন না কোন নম্বর দিয়ে ভর্তি করেছিলেন।
   সার্ভার শুধু ইঙ্গিত দেয়: 017**********96 (প্রথম ৩ + শেষ ২ ডিজিট)।
   পুরো নম্বর কখনো আসে না। hint না এলে খালি "" — যাচাই আগের মতোই চলবে। */
export async function fetchMobileHint(code, roll) {
  try {
    if (!code || roll === undefined || roll === null || String(roll) === "") return "";
    const { res, data } = await fetchJson(
      WORKER_BASE + "/mobile-hint?class=" + encodeURIComponent(code) +
      "&roll=" + encodeURIComponent(String(roll)),
      { headers: { Accept: "application/json" }, cache: "default" }, 8000);
    if (!res.ok || !data) return "";
    const hint = String(data.hint || "");
    return /^01\d\*{10}\d{2}$/.test(hint) ? hint : "";
  } catch (e) { return ""; }
}
/* ইঙ্গিতের সহজ বাংলা লেখা (সব পেজে একই); hint না থাকলে খালি */
export function mobileHintHtml(hint) {
  if (!hint) return "";
  return `<div class="msg info" style="margin:0 0 12px">📱নিবন্ধিত মোবাইল নম্বর: <b dir="ltr">${esc(hint)}</b> </div>`;
}

/* ---------- বেতন (সার্ভারে যাচাইয়ের পরই পাওয়া যায়) ---------- */
/* যাচাই সফল হলে সার্ভার যে শিক্ষার্থী-তথ্য দেয়, শুধু সেই ফিল্ডগুলোই রাখা হয় */
function sanitizeVerifiedStudent(x) {
  if (!x || typeof x !== "object") return null;
  return {
    name: String(x.name || ""),
    className: String(x.className || ""),
    roll: (typeof x.roll === "string" || typeof x.roll === "number") ? x.roll : String(x.roll ?? ""),
    father: String(x.father || ""),
    monthlyFee: x.monthlyFee,
    admissionDate: x.admissionDate || "",
    photo: String(x.photo || ""),
    studentUid: x.studentUid || ""
  };
}
function normalizeVerifyResponse(data, code, roll) {
  if (!data || typeof data !== "object" || data.ok === false) {
    throw Object.assign(new Error("verify-failed"), { status: 403, code: "verify-failed" });
  }
  const student = sanitizeVerifiedStudent(data.student);
  if (!student || !student.name) throw new Error("verify-invalid");
  const fees = Array.isArray(data.fees) ? data.fees.filter(f => f && typeof f === "object") : [];
  const rows = Array.isArray(data.rows) ? data.rows.filter(r => r && typeof r === "object") : [];
  const vCode = studentCode(student) || code || "";
  const vRoll = (student.roll === "" || student.roll === undefined) ? roll : student.roll;
  if (data.token) {
    saveFeeToken(vCode, vRoll, data.token);
    if (code && roll !== undefined && roll !== null && (code !== vCode || String(roll) !== String(vRoll))) {
      saveFeeToken(code, roll, data.token);
    }
  }
  markVerified(student);
  const dueNum = (typeof data.totalDue === "number" && isFinite(data.totalDue))
    ? data.totalDue : computeLedger(student, fees).totalDue;
  saveOfflineDue(vCode, vRoll, dueNum);
  if (code && roll !== undefined && roll !== null && (code !== vCode || String(roll) !== String(vRoll))) {
    saveOfflineDue(code, roll, dueNum);
  }
  return {
    ok: true, student, fees,
    monthlyFee: data.monthlyFee, totalExpected: data.totalExpected,
    totalPaid: data.totalPaid, totalDue: data.totalDue, rows,
    ledger: { monthlyFee: data.monthlyFee, totalExpected: data.totalExpected, totalPaid: data.totalPaid, totalDue: data.totalDue, rows },
    token: data.token || readFeeToken(vCode, vRoll)
  };
}
async function postVerify(payload) {
  const { res, data } = await fetchJson(WORKER_BASE + "/verify-fee", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload)
  }, 15000);
  if (!res.ok) throw Object.assign(new Error("verify-" + res.status), { status: res.status });
  return data;
}

/* নাম+রোল+শ্রেণি+মোবাইল (অথবা পিতার নাম) সার্ভারে যাচাই করে।
   সফল হলে টোকেন এই ডিভাইসে থাকে ও {student, fees, ledger…} ফেরত আসে।
   তথ্য না মিললে status 401/403-সহ ত্রুটি ছোড়ে। */
export async function verifyFee(student, mobile, father) {
  const st = student || {};
  const payload = { className: String(st.className || ""), studentName: String(st.name || ""), roll: st.roll };
  const mob = norm(mobile);
  if (mob) payload.mobile = mob;
  const fa = String(father || "").trim();
  if (fa) payload.father = fa;
  const data = await postVerify(payload);
  return normalizeVerifyResponse(data, studentCode(st), st.roll);
}

/* সংরক্ষিত টোকেন দিয়ে যাচাইকৃত শিক্ষার্থী ও বেতন তথ্য আনে।
   টোকেন না থাকলে বা মেয়াদ শেষ হলে status 403-সহ ত্রুটি ছোড়ে। */
export async function fetchVerifiedLedger(code, roll) {
  const token = readFeeToken(code, roll);
  if (!token) throw Object.assign(new Error("no-token"), { status: 403, code: "no-token" });
  try {
    const data = await postVerify({ token });
    return normalizeVerifyResponse(data, code, roll);
  } catch (e) {
    if (e && (e.status === 401 || e.status === 403)) clearFeeToken(code, roll);
    throw e;
  }
}

/* আগের নামের সামঞ্জস্য: এখন টোকেন দিয়েই বেতন আসে, সরাসরি নয় */
export async function fetchFees(s) {
  const r = await fetchVerifiedLedger(studentCode(s), s && s.roll);
  return r.fees;
}

/* পুরো বেতন খাতা এই ডিভাইসে সংরক্ষণ করা হয় না (শুধু বকেয়ার অঙ্ক ও
   তারিখ, উপরে দেখুন)। আগের পেজের import যাতে না ভাঙে সেজন্য এই দুটি
   no-op হিসেবে থাকে। */
export function saveFeeCache() { purgeLegacyPrivateCache(); }
export function loadFeeCache() { purgeLegacyPrivateCache(); return null; }

export function paidFor(fees, month, year) {
  return fees
    .filter(f => String(f.month) === month && Number(f.year) === Number(year))
    .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
}

/* আগের হিসাবের নিয়মই: জানুয়ারি থেকে বর্তমান মাস, ভর্তির মাস থেকে শুরু, আংশিক পেমেন্ট সহ */
export function computeLedger(s, fees, now = new Date()) {
  const year = now.getFullYear();
  const endMonth = now.getMonth();
  const monthlyFee = Number(s.monthlyFee) || 0;
  let startMonth = 0;
  if (s.admissionDate) {
    const ad = new Date(s.admissionDate);
    if (!isNaN(ad.getTime())) {
      if (ad.getFullYear() === year) startMonth = ad.getMonth();
      else if (ad.getFullYear() > year) startMonth = endMonth + 1;
    }
  }
  const rows = [];
  let totalPaid = 0, totalDue = 0;
  for (let m = 0; m <= endMonth; m++) {
    const applicable = m >= startMonth;
    const paid = applicable ? paidFor(fees, MONTHS[m], year) : 0;
    const due = applicable ? Math.max(0, monthlyFee - paid) : 0;
    totalPaid += paid; totalDue += due;
    rows.push({
      index: m, month: MONTHS[m], year, applicable,
      expected: applicable ? monthlyFee : 0, paid, due,
      status: !applicable ? "na" : due <= 0 ? "paid" : paid > 0 ? "partial" : "due"
    });
  }
  const monthCount = Math.max(0, endMonth - startMonth + 1);
  return { year, endMonth, monthlyFee, rows, totalPaid, totalDue, totalExpected: monthlyFee * monthCount };
}

/* অতীত পেমেন্ট ইতিহাস (যাচাইকৃত বেতন রেকর্ডের এন্ট্রি) */
export function feeHistory(fees) {
  const mi = m => MONTHS.indexOf(String(m));
  return fees.slice().filter(f => Number(f.amount) > 0).sort((a, b) =>
    (Number(b.year) - Number(a.year)) || (mi(b.month) - mi(a.month)));
}
export function feeEntryDate(f) {
  const v = f.date || f.paidAt || f.paymentDate || f.createdAt || f.at || f.time;
  if (!v) return "";
  const d = new Date(typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v);
  if (isNaN(d.getTime())) return String(v);
  return bn(d.getDate()) + " " + MONTHS[d.getMonth()] + " " + bn(d.getFullYear());
}

/* ---------- অনলাইন পেমেন্ট সেটিং / ইতিহাস (আগের কী ও কাঠামো) ---------- */
let _settings;
export async function loadPaySettings(force) {
  if (_settings !== undefined && !force) return _settings;
  try {
    const snap = await withTimeout(get(ref(db, "onlinePaymentSettings")), 10000);
    const v = snap && snap.exists() ? snap.val() : null;
    _settings = v && typeof v === "object" ? v : null;
    return _settings;
  } catch (e) { console.warn("Online payment settings load failed:", e); throw e; }
}

export const OP_HISTORY_KEY = "ahnm_online_pay_history_v1";
export function opGetHistory() { try { const a = JSON.parse(localStorage.getItem(OP_HISTORY_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
export function opSaveHistory(list) { try { localStorage.setItem(OP_HISTORY_KEY, JSON.stringify(list.slice(0, 30))); } catch (e) {} }
export function opSaveApplication(req) {
  let list = opGetHistory();
  const item = { id: req.id, studentKey: req.studentKey, studentName: req.studentName, fatherName: req.fatherName, className: req.className, roll: req.roll, amount: req.amount, createdAt: req.createdAt, status: "pending", updatedAt: Date.now() };
  list = list.filter(x => x.id !== req.id);
  list.unshift(item);
  opSaveHistory(list);
}
export function opApplicationsFor(s) {
  const key = studentKey(s);
  return opGetHistory().filter(x => (x.studentKey || "") === key);
}
export async function opSyncApplications() {
  const list = opGetHistory();
  let changed = false;
  for (let i = 0; i < list.length; i++) {
    try {
      const snap = await withTimeout(get(ref(db, "onlinePayments/" + list[i].id)), 10000);
      if (!snap || !snap.exists()) { list[i].deletedByAdmin = true; changed = true; continue; }
      const d = snap.val();
      if (d.status && d.status !== list[i].status) { list[i].status = d.status; changed = true; }
      if (d.rejectedReason) { list[i].rejectedReason = d.rejectedReason; changed = true; }
      if (d.approvedAt) list[i].approvedAt = d.approvedAt;
      if (d.completedAt) list[i].completedAt = d.completedAt;
      if (d.rejectedAt) list[i].rejectedAt = d.rejectedAt;
      if (d.remainingDueAfterDeposit !== undefined) list[i].remainingDueAfterDeposit = d.remainingDueAfterDeposit;
      list[i].updatedAt = Date.now();
    } catch (e) { /* নেটওয়ার্ক সমস্যায় আগের অবস্থাই থাকবে */ }
  }
  if (changed) opSaveHistory(list);
  return list;
}
export function opStatusText(st) {
  if (st === "pending") return "যাচাই প্রক্রিয়াধীন আছে";
  if (st === "approved") return "যাচাই সম্পূর্ণ — মূল খাতায় জমা বাকি";
  if (st === "completed") return "মূল খাতায় জমা সম্পূর্ণ";
  if (st === "rejected") return "বাতিল হয়েছে";
  return st || "";
}

/* আবেদন জমা — আগের মতোই একই পাথ (onlinePayments) ও একই ফিল্ড।
   s হতে হবে যাচাইকৃত শিক্ষার্থী, যাতে fatherName সার্ভার-যাচাইকৃত তথ্য থেকে আসে। */
export async function submitPaymentRequest(s, amount, last2, due) {
  const code = studentCode(s) || "legacy";
  const newRef = push(ref(db, "onlinePayments"));
  const key = newRef.key;
  if (!key) throw new Error("no key");
  const req = {
    id: key,
    studentName: String(s.name || "").slice(0, 80),
    fatherName: String(s.father || "").slice(0, 80),
    className: String(s.className || "").slice(0, 40),
    roll: String(s.roll || "").slice(0, 20),
    classCode: String(code).slice(0, 20),
    studentKey: "student:" + code + ":" + String(s.roll || ""),
    amount: amount,
    bkashLast2: last2,
    dueAtSubmit: due,
    status: "pending",
    createdAt: Date.now(),
    createdAtISO: new Date().toISOString()
  };
  await withTimeout(set(newRef, req), 15000);
  opSaveApplication(req);
  return req;
}

/* ---------- URL ও পেজ-সহায়ক ---------- */
export function qs(name) { return new URLSearchParams(location.search).get(name) || ""; }
export const $ = id => document.getElementById(id);

/* "ফিরে যান": একই সাইট থেকে এলে history.back(), নইলে fallback */
export function wireBack(el, fallback) {
  if (!el) return;
  el.addEventListener("click", e => {
    let same = false;
    try { same = document.referrer && new URL(document.referrer).origin === location.origin; } catch (err) {}
    if (same && window.history.length > 1) { e.preventDefault(); window.history.back(); }
    else if (fallback) { e.preventDefault(); location.href = safePageHref(fallback); }
  });
}

/* ছবির ঠিকানা: শুধু data:image / http(s) / সাইটের ভেতরের পাথ (javascript: জাতীয় নয়) */
export const safePhotoUrl = u => {
  const s = String(u || "").trim();
  if (!s || s.startsWith("//")) return "";
  if (/^data:image\/(png|jpe?g|gif|webp);/i.test(s) || /^https?:\/\//i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return "";
  return s;
};
/* ফিরে-যাওয়ার লিংক: শুধু এই সাইটের নিজস্ব .html পেজ */
export const safePageHref = u => {
  const s = String(u || "");
  return /^[A-Za-z0-9_-]+\.html([?#][^"'\s<>]*)?$/.test(s) ? s : "index.html";
};

export function studentAvatarHtml(s, cls = "av") {
  const p = safePhotoUrl(getPhoto(s));
  const safeCls = esc(cls);
  if (p) {
    return `<img class="${safeCls}" src="${esc(p)}" alt="" loading="lazy" data-initial="${esc(initial(s.name))}" onerror="var sp=document.createElement('span');sp.className=this.className;sp.textContent=this.dataset.initial||'ছ';this.replaceWith(sp)">`;
  }
  return `<span class="${safeCls}">${esc(initial(s.name))}</span>`;
}

export const BACK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
export function headerHtml(subtitle, backHref) {
  return `<header class="site-top"><a class="st-back" id="stBack" href="${esc(safePageHref(backHref))}" aria-label="ফিরে যান">${BACK_SVG}</a>` +
    `<img class="st-logo" src="madrasa.jpeg" alt="মাদ্রাসার লোগো"><div class="st-title"><b>আল হামরা নূরানী মাদ্রাসা</b><span>${esc(subtitle)}</span></div></header>`;
}