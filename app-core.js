/* =====================================================================
   app-core.js — নতুন পেজগুলোর (identity / fee / payment / hajira / ক্লাস) সাধারণ কোড
   - আগের পেজগুলোর হুবহু একই Firebase কনফিগ, একই ডেটা-পাথ ও একই হিসাবের নিয়ম।
   - Firebase-এর কোনো কাঠামো বা ডেটার নাম বদলানো হয়নি।
   ===================================================================== */
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.17.1/firebase-app.js";
import {
  getDatabase, ref, get, query, orderByKey, startAt, endAt, push, set
} from "https://www.gstatic.com/firebasejs/12.17.1/firebase-database.js";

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
export const getPhoto = s => s.photo || s.image || s.photoUrl || s.imageUrl || s.profileImage || s.studentImage || "";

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

/* ---------- শিক্ষার্থী ---------- */
export function studentCode(s) { return CODE_BY_NAME[String(s.className || "").trim()] || ""; }
export function studentKey(s) { return "student:" + (studentCode(s) || "legacy") + ":" + String(s.roll || ""); }

function parseStudentValue(v, key) {
  try {
    const x = typeof v === "string" ? JSON.parse(v) : v;
    if (!x || !x.name) return null;
    if (key) x.__key = key;           /* হাজিরার পরিচয়-চাবির জন্য (student:<শ্রেণি>:<রোল>) */
    return x;
  } catch (e) { return null; }
}

/* শুধু student: রেকর্ড আনে (fee: নয়)। ব্যর্থ হলে ছুড়ে দেয় — ডাকা পাশ সিদ্ধান্ত নেবে। */
export async function loadStudents() {
  if (navigator.onLine === false) {   // নেট নেই — অপেক্ষা না করে ক্যাশ থাকলে সেটাই, না থাকলে সঙ্গে সঙ্গে ব্যর্থ
    const c = cachedStudents();
    if (c && c.list.length) return c.list;
    throw new Error("offline");
  }
  const snap = await withTimeout(get(query(ref(db, "madrasaData"), orderByKey(), startAt("student:"), endAt("student:\uf8ff"))), 6000);
  const list = [];
  if (snap.exists()) {
    const data = snap.val();
    for (const k of Object.keys(data)) {
      if (!k.startsWith("student:")) continue;
      const s = parseStudentValue(data[k], k);
      if (s) list.push(s);
    }
  }
  list.sort((a, b) => (parseInt(a.roll) || 0) - (parseInt(b.roll) || 0));
  try { localStorage.setItem("ahnm_students_cache_v2", JSON.stringify({ at: Date.now(), list })); } catch (e) {}
  return list;
}

/* নেটওয়ার্ক না থাকলে শুধু নাম-তালিকা দেখানোর জন্য (বেতনের তথ্য নয়) */
export function cachedStudents() {
  try {
    const c = JSON.parse(localStorage.getItem("ahnm_students_cache_v2") || "null");
    if (c && Array.isArray(c.list)) return c;
  } catch (e) {}
  try {
    const c = JSON.parse(localStorage.getItem("alHamraMadrasaFirebaseCache_v1") || "null");
    if (c && c.data) {
      const list = [];
      for (const k of Object.keys(c.data)) { if (k.startsWith("student:")) { const s = parseStudentValue(c.data[k], k); if (s) list.push(s); } }
      list.sort((a, b) => (parseInt(a.roll) || 0) - (parseInt(b.roll) || 0));
      return { at: c.savedAt || 0, list };
    }
  } catch (e) {}
  return null;
}

/* ---------- পরিচয় (প্রবেশের সময় দেওয়া তথ্য) — আগের কী ও কাঠামো অপরিবর্তিত ---------- */
export const ID_KEY = "ahnm_visitor_entry_data";
export const ID_DONE = "ahnm_visitor_entry_done";
export const ID_SKIP = "ahnm_visitor_entry_skipped";

export function getIdentity() {
  try {
    const raw = localStorage.getItem(ID_KEY) || sessionStorage.getItem(ID_KEY);
    const r = raw ? JSON.parse(raw) : null;
    return r && typeof r === "object" ? r : null;
  } catch (e) { return null; }
}
export function saveIdentityLocal(visit) {
  try {
    localStorage.setItem(ID_KEY, JSON.stringify(visit));
    localStorage.setItem(ID_DONE, "yes");
    sessionStorage.setItem(ID_KEY, JSON.stringify(visit));
    sessionStorage.setItem(ID_DONE, "yes");
    sessionStorage.removeItem(ID_SKIP);
  } catch (e) { console.warn("পরিচয় এই ব্রাউজারে সংরক্ষণ করা যায়নি:", e); }
}
export function clearIdentityLocal() {
  try {
    localStorage.removeItem(ID_KEY); localStorage.removeItem(ID_DONE);
    sessionStorage.removeItem(ID_KEY); sessionStorage.removeItem(ID_DONE);
  } catch (e) {}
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

/* ---------- বেতন খাতা দেখার যাচাই (এই ডিভাইসে ১ মাস) ----------
   একবার নাম+মোবাইল মিললে এই ব্রাউজারে (localStorage) ৩০ দিন মনে থাকে —
   ট্যাব/ব্রাউজার বন্ধ করলেও আবার যাচাই লাগে না। একাধিক শিক্ষার্থী
   (ভাই-বোন) যাচাই করা থাকলে সবার তথ্য আলাদা আলাদা থাকে। */
const VKEY = "ahnm_fee_verified_v1";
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
    if (!map[k] || now - map[k] >= VERIFY_MS) { delete map[k]; changed = true; }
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
}

/* ---------- বেতন (fee:<শ্রেণি>:<রোল>) ---------- */
/* B1: নেটওয়ার্ক ব্যর্থ হলে ফাঁকা তালিকা নয় — ত্রুটি ছুড়ে দেয়, যাতে সব মাস বকেয়া দেখানো না হয়। */
export async function fetchFees(s) {
  const code = studentCode(s);
  if (!code) throw new Error("class-unknown");
  const snap = await withTimeout(get(ref(db, `madrasaData/fee:${code}:${s.roll}`)), 15000);
  let fees = [];
  if (snap.exists()) {
    const v = snap.val();
    if (typeof v === "string") { const p = JSON.parse(v); fees = Array.isArray(p) ? p : []; }
    else if (Array.isArray(v)) fees = v;
    else if (v && typeof v === "object") fees = Object.values(v);
  }
  return fees;
}

/* B10: শেষ সফলভাবে আনা বেতনের তথ্য — শুধু ইন্টারনেট না থাকলে, সময় দেখিয়ে */
const FCACHE = "ahnm_fee_cache_v1:";
export function saveFeeCache(s, fees) {
  try { localStorage.setItem(FCACHE + studentKey(s), JSON.stringify({ at: Date.now(), fees })); } catch (e) {}
}
export function loadFeeCache(s) {
  try {
    const c = JSON.parse(localStorage.getItem(FCACHE + studentKey(s)) || "null");
    return c && Array.isArray(c.fees) ? c : null;
  } catch (e) { return null; }
}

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

/* অতীত পেমেন্ট ইতিহাস (fee: রেকর্ডের এন্ট্রি) */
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

/* আবেদন জমা — আগের মতোই একই পাথ (onlinePayments) ও একই ফিল্ড */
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
    else if (fallback) { e.preventDefault(); location.href = fallback; }
  });
}

export function studentAvatarHtml(s, cls = "av") {
  const p = getPhoto(s);
  if (p) {
    return `<img class="${cls}" src="${esc(p)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=&quot;${cls}&quot;>${esc(initial(s.name))}</span>'">`;
  }
  return `<span class="${cls}">${esc(initial(s.name))}</span>`;
}

export const BACK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
export function headerHtml(subtitle, backHref) {
  return `<header class="site-top"><a class="st-back" id="stBack" href="${esc(backHref || "index.html")}" aria-label="ফিরে যান">${BACK_SVG}</a>` +
    `<img class="st-logo" src="madrasa.jpeg" alt="মাদ্রাসার লোগো"><div class="st-title"><b>আল হামরা নূরানী মাদ্রাসা</b><span>${esc(subtitle)}</span></div></header>`;
}