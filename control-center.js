/* =====================================================================
   control-center.js — Admin Control Center (ধাপ ১ক–১খ: শ্রেণির কার্ড/পেজ ও হোম পেজের অংশ)
   - সেটিংস পড়ে: publicSite/control/items (শুধু পড়ে, কিছু লেখে না)
   - সেটিংস লোড ব্যর্থ হলে সব চালু ধরা হয় না: শেষ জানা সেটিংস (cache)
     থাকলে সেটাই, না থাকলে পেজ/শ্রেণি/অংশ বন্ধ ধরা হয় (fail-closed-ish);
     হোম পেজ ও মেনু খোলা থাকে যাতে অভিভাবক আটকে না যান
   - বন্ধ থাকলে Admin-এর লেখা বার্তা দেখায়; লুকানো থাকলে অংশ দেখায় না
   ===================================================================== */
import { db } from "./app-core.js?v=20261215b";
import { ref, get, onValue, push } from "./firebase-bundle.js";

const PATH = "publicSite/control/items";
const DEFAULTS = {
  classCards: {
    title: "শ্রেণির তথ্য এখন বন্ধ আছে",
    message: "দুঃখিত, এই মুহূর্তে শ্রেণির তথ্য দেখা বন্ধ আছে। প্রয়োজনে মাদ্রাসায় যোগাযোগ করুন।"
  },
  section: {
    title: "এই অংশটি এখন বন্ধ আছে",
    message: "দুঃখিত, এই মুহূর্তে এই অংশটি বন্ধ আছে। প্রয়োজনে মাদ্রাসায় যোগাযোগ করুন।"
  }
};

const CONTROL_CACHE_KEY = "alhamra_control_items_v1";
let loadFailed = false;
function readControlCache() {
  try {
    const v = JSON.parse(localStorage.getItem(CONTROL_CACHE_KEY) || "null");
    return v && typeof v === "object" ? normalize(v) : null;
  } catch (e) { return null; }
}
function saveControlCache() {
  try { localStorage.setItem(CONTROL_CACHE_KEY, JSON.stringify(items)); } catch (e) {}
}
/* শেষ জানা সেটিংস দিয়ে শুরু — লোড হওয়ার আগের মুহূর্তেও বন্ধ জিনিস খোলে না */
let items = readControlCache() || {};
let legacyOff = {};
let loaded = false;
const listeners = new Set();

function normalize(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== "object") continue;
    const mode = ["on", "off", "hidden"].includes(value.mode) ? value.mode : (key.startsWith("feature_") ? "hidden" : "on");
    out[key] = {
      mode,
      title: String(value.title || "").slice(0, 120),
      message: String(value.message || "").slice(0, 600),
      noticeOn: value.noticeOn === true,
      noticeTitle: String(value.noticeTitle || "").slice(0, 120),
      noticeMessage: String(value.noticeMessage || "").slice(0, 600)
    };
  }
  return out;
}

function emit() {
  listeners.forEach((fn) => { try { fn(items); } catch (e) { console.warn("Control listener failed:", e); } });
  applyHome();
  applySections();
  applyPages();
  applyWidgets();
  applyNotice();
  applyFeatures();
}

export function controlItem(key) {
  if (items[key]) return items[key];
  /* সেটিংস আসেনি আর cache-ও নেই: পেজ/শ্রেণি/অংশ/সুবিধা চালু ধরা হয় না।
     site_all ও ভাসমান বাটন চালু থাকে, যাতে হোম পেজে এসে বার্তা পড়া যায়। */
  if (loadFailed && (key === "classCards" || /^(page_|class_|section_|feature_)/.test(key))) {
    return {
      mode: key.startsWith("feature_") ? "hidden" : "off",
      title: "সাময়িকভাবে বন্ধ আছে",
      message: "দুঃখিত, এই মুহূর্তে এটি খোলা যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন। প্রয়োজনে মাদ্রাসায় যোগাযোগ করুন।"
    };
  }
  return { mode: "on", title: "", message: "" };
}

export function effectiveClassControl(code) {
  const all = controlItem("classCards");
  if (all.mode !== "on") return all;
  return controlItem("class_" + code);
}

export async function waitControl(timeoutMs = 6000) {
  if (loaded) return items;
  try {
    const snap = await Promise.race([
      get(ref(db, PATH)),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), timeoutMs))
    ]);
    items = normalize(snap.exists() ? snap.val() : {});
    loadFailed = false;
    saveControlCache();
    try {
      const legacySnap = await get(ref(db, "publicSite/sectionOff"));
      legacyOff = legacySnap.exists() && legacySnap.val() && typeof legacySnap.val() === "object" ? legacySnap.val() : {};
    } catch (e) { legacyOff = {}; }
  } catch (e) {
    console.warn("Control settings load failed:", e);
    const cached = readControlCache();
    if (cached) { items = cached; loadFailed = false; }
    else { items = {}; loadFailed = true; }
  }
  loaded = true;
  emit();
  return items;
}

export function watchControl(fn) {
  listeners.add(fn);
  if (loaded) { try { fn(items); } catch (e) {} }
  return () => listeners.delete(fn);
}

function ensureDialog() {
  let box = document.getElementById("ahnmControlDialog");
  if (box) return box;
  box = document.createElement("div");
  box.id = "ahnmControlDialog";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.style.cssText = "position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(8,35,25,.58)";
  box.innerHTML =
    '<div style="width:min(430px,100%);background:#fffdf7;border:1px solid #e5dfca;border-top:5px solid #c9a227;border-radius:18px;padding:22px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.28);font-family:inherit">' +
    '<div aria-hidden="true" style="font-size:2rem;line-height:1">🔒</div>' +
    '<h2 id="ahnmControlTitle" style="margin:10px 0 8px;color:#0f3d2e;font-size:1.25rem"></h2>' +
    '<p id="ahnmControlMessage" style="margin:0;color:#435248;line-height:1.7;white-space:pre-line"></p>' +
    '<button type="button" id="ahnmControlClose" style="margin-top:16px;border:0;border-radius:10px;padding:11px 22px;background:#0f3d2e;color:#fff;font:inherit;font-weight:700;cursor:pointer">ঠিক আছে</button>' +
    "</div>";
  document.body.appendChild(box);
  const close = () => { box.style.display = "none"; document.body.style.overflow = ""; };
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  box.querySelector("#ahnmControlClose").addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && box.style.display !== "none") close(); });
  return box;
}

export function showControlMessage(item, fallbackKey = "classCards") {
  const fallback = DEFAULTS[fallbackKey] || DEFAULTS.classCards;
  const box = ensureDialog();
  box.querySelector("#ahnmControlTitle").textContent = item.title || fallback.title;
  box.querySelector("#ahnmControlMessage").textContent = item.message || fallback.message;
  box.style.display = "flex";
  document.body.style.overflow = "hidden";
  box.querySelector("#ahnmControlClose").focus();
}

function applyHome() {
  const section = document.getElementById("classes");
  if (!section) return;
  const all = controlItem("classCards");
  section.hidden = all.mode === "hidden";
  section.querySelectorAll("a.classBox").forEach((card) => {
    const href = card.getAttribute("href") || "";
    const match = href.match(/class-(c[0-3])\.html/);
    const item = match ? effectiveClassControl(match[1]) : all;
    card.hidden = item.mode === "hidden";
    card.setAttribute("aria-disabled", item.mode === "off" ? "true" : "false");
  });
}


/* ---------- হোম পেজের অংশ (ধাপ ১খ) ---------- */
const SECTIONS = [
  { key: "section_about", id: "about", content: "#aboutText, #aboutStats, #aboutAddr" },
  { key: "section_teachers", id: "teachers", content: "#teachersGrid > *" },
  { key: "section_admission", id: "admission", content: "#admRows > *, #admDocs > *, #admCta > *" },
  { key: "section_gallery", id: "gallery", content: "#galleryGrid > *" },
  { key: "section_faq", id: "faq", content: "#faqList > *" },
  { key: "section_links", id: "links", content: ".links > *" },
  { key: "section_contact", id: "contact", content: ".contactGrid > *, #feedback" }
];

function sectionMessage(section, item) {
  /* বার্তা container-এর ভেতরে থাকে; আগের ভুল selector-এ প্রতিবার নতুন বার্তা তৈরি হতো */
  const existing = section.querySelectorAll(".ahnm-control-message");
  existing.forEach((node, index) => { if (index > 0) node.remove(); });
  let box = existing[0] || null;
  if (!box) {
    box = document.createElement("div");
    box.className = "ahnm-control-message";
    box.style.cssText = "max-width:760px;margin:0 auto 8px;padding:20px;text-align:center;background:#fffdf7;border:1px solid #e5dfca;border-top:5px solid #c9a227;border-radius:16px;color:#435248";
    const icon = document.createElement("div");
    icon.textContent = "🔒";
    icon.setAttribute("aria-hidden", "true");
    icon.style.cssText = "font-size:1.8rem;line-height:1";
    const title = document.createElement("h3");
    title.className = "ahnm-control-title";
    title.style.cssText = "margin:8px 0 6px;color:#0f3d2e";
    const message = document.createElement("p");
    message.className = "ahnm-control-text";
    message.style.cssText = "margin:0;line-height:1.7;white-space:pre-line";
    box.append(icon, title, message);
    const container = section.querySelector(":scope > .container") || section;
    container.appendChild(box);
  }
  box.querySelector(".ahnm-control-title").textContent = item.title || DEFAULTS.section.title;
  box.querySelector(".ahnm-control-text").textContent = item.message || DEFAULTS.section.message;
  return box;
}

function setSectionChildren(section, hideContent) {
  const container = section.querySelector(":scope > .container") || section;
  Array.from(container.children).forEach((child) => {
    if (child.classList.contains("sectionTitle") || child.classList.contains("ahnm-control-message")) return;
    if (hideContent) {
      if (child.dataset.ahnmPrevDisplay === undefined) child.dataset.ahnmPrevDisplay = child.style.display || "";
      child.style.display = "none";
    } else if (child.dataset.ahnmPrevDisplay !== undefined) {
      child.style.display = child.dataset.ahnmPrevDisplay;
      delete child.dataset.ahnmPrevDisplay;
    }
  });
}

function effectiveSectionItem(def) {
  const item = controlItem(def.key);
  const legacyKey = def.key.replace("section_", "");
  /* সাইট কনটেন্ট পেজে আগে থেকে লুকানো থাকলে সেটাই সম্মান করা হয়,
     তবে Control Center-এ "বন্ধ" বেছে নিলে বার্তা দেখানো হয় */
  if (legacyOff[legacyKey] && item.mode === "on") return { ...item, mode: "hidden" };
  return item;
}

function applySections() {
  for (const def of SECTIONS) {
    const section = document.getElementById(def.id);
    if (!section) continue;
    const item = effectiveSectionItem(def);
    const hasContent = !!section.querySelector(def.content);
    if (item.mode === "hidden") {
      section.hidden = true;
      continue;
    }
    if (item.mode === "off") {
      /* শ্রেণির কার্ডের মতো: অংশ আগের মতোই দেখা যাবে,
         শুধু ক্লিক করলে বন্ধের বার্তা আসবে */
      setSectionChildren(section, false);
      section.querySelectorAll(".ahnm-control-message").forEach((node) => node.remove());
      if (hasContent) section.hidden = false;
      section.dataset.ahnmControlHidden = "0";
      continue;
    }
    /* চালু: আগের অবস্থায় ফেরত; কনটেন্ট না থাকলে ফাঁকা অংশ জোর করে দেখানো হয় না */
    setSectionChildren(section, false);
    const box = section.querySelector(":scope .ahnm-control-message");
    if (box) box.hidden = true;
    if (hasContent && section.dataset.ahnmControlHidden === "1") section.hidden = false;
    if (section.hidden && hasContent && def.id !== "about") {
      /* site-extras কনটেন্ট বসানোর পর নিজেই দেখায়; এখানে শুধু Control-এর লুকানো তুলে দেওয়া হয় */
    }
    section.dataset.ahnmControlHidden = "0";
    if (item.mode === "on" && hasContent && ["links", "contact"].includes(def.id)) section.hidden = false;
  }
  /* hidden অবস্থা মনে রাখা, যাতে চালু করলে ফিরে আসে */
  for (const def of SECTIONS) {
    const section = document.getElementById(def.id);
    if (section && effectiveSectionItem(def).mode === "hidden") section.dataset.ahnmControlHidden = "1";
  }
}

/* site-extras পরে কনটেন্ট বসালে/দেখালে Control আবার প্রয়োগ করা হয় */
let sectionObserverStarted = false;
function watchSections() {
  if (sectionObserverStarted || typeof MutationObserver === "undefined") return;
  sectionObserverStarted = true;
  let timer = null;
  const observer = new MutationObserver((mutations) => {
    const onlyOurs = mutations.every((m) =>
      Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).every((n) =>
        n.nodeType !== 1 || n.classList.contains("ahnm-control-message")));
    if (onlyOurs && mutations.some((m) => m.type === "childList")) return;
    clearTimeout(timer);
    timer = setTimeout(() => { applySections(); applyHome(); }, 120);
  });
  for (const def of SECTIONS) {
    const section = document.getElementById(def.id);
    if (section) observer.observe(section, { attributes: true, attributeFilter: ["hidden"], childList: true, subtree: true });
  }
}

function guardHomeClicks() {
  document.addEventListener("click", (event) => {
    const card = event.target.closest && event.target.closest("#classes a.classBox");
    if (!card) return;
    const match = (card.getAttribute("href") || "").match(/class-(c[0-3])\.html/);
    const item = match ? effectiveClassControl(match[1]) : controlItem("classCards");
    if (item.mode === "on") return;
    event.preventDefault();
    event.stopPropagation();
    if (item.mode === "off") showControlMessage(item);
  }, true);
}

function guardSectionClicks() {
  document.addEventListener("click", (event) => {
    if (!event.target.closest) return;
    if (event.target.closest("#ahnmControlDialog")) return;
    for (const def of SECTIONS) {
      const section = document.getElementById(def.id);
      if (!section || !section.contains(event.target)) continue;
      const item = effectiveSectionItem(def);
      if (item.mode !== "off") return;
      event.preventDefault();
      event.stopPropagation();
      showControlMessage(item, "section");
      return;
    }
  }, true);
}


/* ---------- বিশেষ বার্তা (প্রতিটি পেজে) ---------- */
const NOTICE_PAGES = {
  "index.html": "page_home", "": "page_home",
  "results.html": "page_results", "routine.html": "page_routine",
  "silebas.html": "page_syllabus", "subject.html": "page_syllabus",
  "chat.html": "page_chat", "identity.html": "page_identity",
  "hajira.html": "page_hajira", "fee.html": "page_fee",
  "student-details.html": "page_student_details",
  "apply.html": "page_apply", "payment.html": "page_payment",
  "class-c0.html": "class_c0", "class-c1.html": "class_c1",
  "class-c2.html": "class_c2", "class-c3.html": "class_c3"
};
function applyNotice() {
  const current = (location.pathname.split("/").pop() || "index.html");
  const key = NOTICE_PAGES[current];
  const old = document.getElementById("ahnmNotice");
  if (!key) { if (old) old.remove(); return; }
  const item = controlItem(key);
  if (!item.noticeOn || (!item.noticeTitle && !item.noticeMessage)) { if (old) old.remove(); return; }
  if (!document.getElementById("ahnmNoticeStyle")) {
    const st = document.createElement("style");
    st.id = "ahnmNoticeStyle";
    st.textContent = "@keyframes ahnmShine{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}@keyframes ahnmPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.15) rotate(-6deg)}}@keyframes ahnmGlow{0%,100%{box-shadow:0 4px 14px rgba(201,162,39,.35)}50%{box-shadow:0 4px 22px rgba(201,162,39,.75)}}";
    document.head.appendChild(st);
  }
  const box = old || document.createElement("section");
  box.id = "ahnmNotice";
  box.setAttribute("role", "note");
  box.style.cssText = "width:min(820px,calc(100% - 24px));margin:10px auto 2px;padding:8px 14px;display:flex;gap:10px;align-items:center;background:linear-gradient(110deg,#0f3d2e,#1b6848,#0f3d2e);background-size:200% 100%;animation:ahnmShine 4s ease infinite,ahnmGlow 2.2s ease-in-out infinite;border:1.5px solid #c9a227;border-radius:999px;color:#fff";
  box.textContent = "";
  const icon = document.createElement("span");
  icon.textContent = "📢";
  icon.setAttribute("aria-hidden", "true");
  icon.style.cssText = "flex:0 0 auto;font-size:1.05rem;animation:ahnmPulse 1.6s ease-in-out infinite";
  const text = document.createElement("p");
  text.style.cssText = "flex:1;min-width:0;margin:0;font-size:.92rem;line-height:1.5;white-space:pre-line";
  if (item.noticeTitle) {
    const b = document.createElement("b");
    b.textContent = item.noticeTitle;
    b.style.cssText = "color:#f3d97b";
    text.appendChild(b);
    if (item.noticeMessage) text.appendChild(document.createTextNode(" — "));
  }
  if (item.noticeMessage) text.appendChild(document.createTextNode(item.noticeMessage));
  box.append(icon, text);
  if (!old) {
    const header = document.querySelector("header");
    const main = document.querySelector("main");
    if (header && header.parentNode) header.parentNode.insertBefore(box, header.nextSibling);
    else if (main) main.insertBefore(box, main.firstChild);
    else document.body.insertBefore(box, document.body.firstChild);
  }
}


/* ---------- অভিভাবক সুবিধা: লাইভ কাউন্টডাউন ও সেরা ছাত্র (চালু করলেই দেখাবে) ---------- */
let featureRoutine = null;
let featureBest = null;
let countdownTimer = null;
function bnNum(n) { return String(n).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[d]); }
function bnPad(n) { return bnNum(String(n).padStart(2, "0")); }
function isHomePage() { const c = location.pathname.split("/").pop(); return c === "" || c === "index.html"; }
function isRoutinePage() { return location.pathname.split("/").pop() === "routine.html"; }
function featureOn(key) { const it = items[key]; return !!(it && it.mode === "on"); }
function insertAfterHeader(box) {
  const notice = document.getElementById("ahnmNotice");
  if (notice && notice.parentNode) { notice.parentNode.insertBefore(box, notice.nextSibling); return; }
  const header = document.querySelector("header");
  const main = document.querySelector("main");
  if (header && header.parentNode) header.parentNode.insertBefore(box, header.nextSibling);
  else if (main) main.insertBefore(box, main.firstChild);
  else document.body.insertBefore(box, document.body.firstChild);
}
function ensureFeatureStyle() {
  if (document.getElementById("ahnmFeatureStyle")) return;
  const st = document.createElement("style");
  st.id = "ahnmFeatureStyle";
  st.textContent =
    "@keyframes ahnmCdShine{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}" +
    "@keyframes ahnmCdPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}" +
    ".ahnm-cd-line{display:inline-flex;align-items:center;gap:5px;margin-top:5px;padding:3px 11px;border-radius:999px;" +
    "background:linear-gradient(110deg,#8a6d1a,#c9a227,#f0d878,#c9a227,#8a6d1a);background-size:220% 100%;animation:ahnmCdShine 3s ease infinite;" +
    "color:#123524;font-weight:700;font-size:.82rem;line-height:1.45;box-shadow:0 2px 8px rgba(201,162,39,.45);white-space:nowrap}" +
    ".ahnm-cd-line .ahnm-cd-ico{display:inline-block;animation:ahnmCdPulse 1.2s ease-in-out infinite}" +
    ".ahnm-cd-days{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:52px;padding:5px 6px;border-radius:12px;background:linear-gradient(145deg,#f0d878,#c9a227,#8a6d1a);background-size:200% 200%;animation:ahnmCdShine 3s ease infinite,ahnmCdPulse 1.6s ease-in-out infinite;color:#123524;box-shadow:0 3px 10px rgba(201,162,39,.55);line-height:1.1}" +
    ".ahnm-cd-days b{font-size:1.25rem;line-height:1}" +
    ".ahnm-cd-days small{font-size:.62rem;font-weight:700}" +
    ".ahnm-cd-banner{width:min(820px,calc(100% - 24px));margin:10px auto 2px;padding:7px 14px;text-align:center;border-radius:999px;" +
    "background:linear-gradient(110deg,#0f3d2e,#1b6848,#c9a227,#1b6848,#0f3d2e);background-size:220% 100%;animation:ahnmCdShine 4s ease infinite;" +
    "border:1.5px solid #c9a227;color:#fff;font-weight:700;font-size:.9rem;line-height:1.5;box-shadow:0 4px 14px rgba(15,61,46,.28)}" +
    ".ahnm-cd-banner .ahnm-cd-ico{display:inline-block;animation:ahnmCdPulse 1.2s ease-in-out infinite}" +
    ".ahnm-best{width:min(820px,calc(100% - 24px));margin:12px auto 4px;border-radius:18px;overflow:hidden;background:#fffdf6;" +
    "border:1.5px solid #e3c65a;box-shadow:0 8px 24px rgba(201,162,39,.28);color:#0f3d2e}" +
    ".ahnm-best-head{padding:10px 14px;text-align:center;color:#fff;font-weight:800;font-size:1.08rem;line-height:1.4;" +
    "background:linear-gradient(110deg,#0f3d2e,#1b6848,#c9a227,#1b6848,#0f3d2e);background-size:220% 100%;animation:ahnmCdShine 5s ease infinite}" +
    ".ahnm-best-list{margin:0;padding:8px;list-style:none;display:grid;gap:7px}" +
    ".ahnm-best-row{display:flex;align-items:center;gap:10px;padding:8px 11px;border-radius:13px;background:linear-gradient(135deg,#fffefa,#fdf3d3);" +
    "border:1px solid #efe0ae;box-shadow:0 2px 7px rgba(201,162,39,.16)}" +
    ".ahnm-best-medal{flex:0 0 auto;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1.25rem;" +
    "background:radial-gradient(circle at 35% 30%,#fff6d8,#f0d878 60%,#c9a227);border:1.5px solid #c9a227;box-shadow:0 2px 6px rgba(201,162,39,.4)}" +
    ".ahnm-best-copy{min-width:0}.ahnm-best-name{display:block;font-weight:800;font-size:1rem;line-height:1.35}" +
    ".ahnm-best-meta{display:block;font-size:.85rem;line-height:1.45;color:#6b7a6e}" +
    "@media(max-width:640px){.ahnm-best{margin:10px auto 2px;border-radius:15px}.ahnm-best-head{font-size:1rem;padding:9px 10px}" +
    ".ahnm-best-row{padding:7px 9px;gap:8px}.ahnm-best-medal{width:33px;height:33px;font-size:1.1rem}" +
    ".ahnm-best-name{font-size:.95rem}.ahnm-best-meta{font-size:.8rem}.ahnm-cd-line{font-size:.78rem;padding:3px 9px}.ahnm-cd-banner{font-size:.85rem}}";
  document.head.appendChild(st);
}
function countdownTarget() {
  if (!featureOn("feature_countdown") || !featureRoutine || !Array.isArray(featureRoutine.rows)) return null;
  const now = new Date();
  let best = null;
  for (const row of featureRoutine.rows) {
    if (!row || !row.date) continue;
    const d = new Date(String(row.date) + "T00:00:00");
    if (isNaN(d) || d <= now) continue;
    if (!best || d < best) best = d;
  }
  if (!best) return null;
  const exam = String(featureRoutine.examName || featureRoutine.title || "পরীক্ষা").slice(0, 80);
  const examFull = /পরীক্ষা\s*$/.test(exam) ? exam : exam + " পরীক্ষা";
  return { at: best, examFull };
}
function countdownText(target) {
  const diff = target.at - new Date();
  if (diff <= 0) return "⏳ আজ " + target.examFull;
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  const clock = bnPad(h) + ":" + bnPad(m) + ":" + bnPad(sec);
  return "⏳ " + target.examFull + "র বাকি " + bnNum(days) + " দিন " + clock;
}
function renderCountdown() {
  const target = countdownTarget();
  const line = document.getElementById("ahnmCountdownLine");
  const banner = document.getElementById("ahnmCountdown");
  if (!target) {
    const ic0 = document.querySelector("#examRoutineBtn .rhb-icon");
    if (ic0 && ic0.dataset.cd) { ic0.textContent = "📅"; ic0.className = "rhb-icon"; delete ic0.dataset.cd; }
    if (line) line.remove();
    if (banner) banner.remove();
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    return;
  }
  ensureFeatureStyle();
  const text = countdownText(target);
  if (isHomePage()) {
    const copy = document.querySelector("#examRoutineBtn .rhb-copy");
    const iconBox = document.querySelector("#examRoutineBtn .rhb-icon");
    if (iconBox) {
      const diffMs = target.at - new Date();
      const dLeft = Math.max(0, Math.floor(diffMs / 86400000));
      iconBox.className = "rhb-icon ahnm-cd-days";
      iconBox.dataset.cd = "1";
      iconBox.textContent = "";
      const bEl = document.createElement("b"); bEl.textContent = bnNum(dLeft);
      const sEl = document.createElement("small"); sEl.textContent = "দিন বাকি";
      iconBox.append(bEl, sEl);
    }
    if (copy) {
      let el = line;
      if (!el) {
        el = document.createElement("span");
        el.id = "ahnmCountdownLine";
        el.className = "ahnm-cd-line";
        el.setAttribute("role", "timer");
        copy.appendChild(el);
      }
      el.textContent = "";
      const ico = document.createElement("span");
      ico.className = "ahnm-cd-ico"; ico.textContent = "⏳";
      el.appendChild(ico);
      el.appendChild(document.createTextNode(" " + text.replace(/^⏳\s*/, "")));
    }
    if (banner) banner.remove();
  } else if (isRoutinePage()) {
    let el = banner;
    if (!el) {
      el = document.createElement("section");
      el.id = "ahnmCountdown";
      el.className = "ahnm-cd-banner";
      el.setAttribute("role", "timer");
      insertAfterHeader(el);
    }
    el.textContent = "";
    const ico = document.createElement("span");
    ico.className = "ahnm-cd-ico"; ico.textContent = "⏳";
    el.appendChild(ico);
    el.appendChild(document.createTextNode(" " + text.replace(/^⏳\s*/, "")));
    if (line) line.remove();
  } else {
    if (line) line.remove();
    if (banner) banner.remove();
  }
  if (!countdownTimer) countdownTimer = setInterval(renderCountdown, 1000);
}
function applyFeatures() {
  const diaryLink = document.getElementById("menuDiaryLink");
  if (diaryLink) diaryLink.style.display = featureOn("feature_diary") ? "" : "none";
  const leaveLink = document.getElementById("menuLeaveLink");
  if (leaveLink) leaveLink.style.display = featureOn("feature_leave") ? "" : "none";
  const practiceLink = document.getElementById("menuPracticeLink");
  if (practiceLink) practiceLink.style.display = featureOn("feature_practice_exam") ? "" : "none";
  renderCountdown();
  const oldB = document.getElementById("ahnmBestStudent");
  if (!isHomePage()) { if (oldB) oldB.remove(); return; }
  const entries = (featureOn("feature_best_student") && featureBest && Array.isArray(featureBest.entries))
    ? featureBest.entries.filter((e) => e && String(e.name || "").trim()).slice(0, 12) : [];
  if (!entries.length) { if (oldB) oldB.remove(); return; }
  ensureFeatureStyle();
  const card = oldB || document.createElement("section");
  card.id = "ahnmBestStudent"; card.className = "ahnm-best"; card.setAttribute("role", "note");
  card.removeAttribute("style");
  card.textContent = "";
  const title = String(featureBest.title || "সেরা ছাত্র").slice(0, 100);
  const head = document.createElement("div");
  head.className = "ahnm-best-head";
  head.textContent = title.includes("🏆") ? title : "🏆 " + title;
  card.appendChild(head);
  const ul = document.createElement("ul");
  ul.className = "ahnm-best-list";
  const medals = ["🥇", "🥈", "🥉"];
  entries.forEach((e, i) => {
    const li = document.createElement("li");
    li.className = "ahnm-best-row";
    const medal = document.createElement("span");
    medal.className = "ahnm-best-medal";
    medal.textContent = medals[i] || bnNum(i + 1);
    li.appendChild(medal);
    const copy = document.createElement("span");
    copy.className = "ahnm-best-copy";
    const name = document.createElement("span");
    name.className = "ahnm-best-name";
    name.textContent = String(e.name).slice(0, 80);
    copy.appendChild(name);
    const meta = [e.className, e.note].filter((x) => x && String(x).trim()).map((x) => String(x).slice(0, 120)).join(" — ");
    if (meta) {
      const m = document.createElement("span");
      m.className = "ahnm-best-meta";
      m.textContent = meta;
      copy.appendChild(m);
    }
    li.appendChild(copy);
    ul.appendChild(li);
  });
  card.appendChild(ul);
  if (!oldB) {
    const anchor = document.getElementById("visitorChildSwitch") || document.getElementById("visitorStudentCard");
    if (anchor && anchor.parentNode) {
      card.style.width = "100%";
      card.style.margin = "14px 0 4px";
      anchor.parentNode.insertBefore(card, anchor.nextSibling);
    } else insertAfterHeader(card);
  }
}

/* ---------- আলাদা পেজ (ধাপ ২ক) ---------- */
const PAGES = [
  { key: "page_results", file: "results.html" },
  { key: "page_routine", file: "routine.html" },
  { key: "page_syllabus", file: "silebas.html" },
  { key: "page_syllabus", file: "subject.html" },
  { key: "page_chat", file: "chat.html" },
  { key: "page_identity", file: "identity.html" },
  { key: "page_hajira", file: "hajira.html" },
  { key: "page_fee", file: "fee.html" },
  { key: "page_student_details", file: "student-details.html" }
];

function pageItemForHref(href) {
  const clean = String(href || "").split(/[?#]/)[0].split("/").pop();
  const def = PAGES.find((x) => x.file === clean);
  return def ? { def, item: controlItem(def.key) } : null;
}

function applyPages() {
  /* লুকানো পেজের লিংক/বাটন লুকানো হয়; বন্ধ পেজের লিংক দেখা যায়, ক্লিকে বার্তা আসে */
  document.querySelectorAll("a[href]").forEach((link) => {
    const found = pageItemForHref(link.getAttribute("href"));
    if (!found) return;
    if (found.item.mode === "hidden") {
      if (link.dataset.ahnmPrevDisplay === undefined) link.dataset.ahnmPrevDisplay = link.style.display || "";
      link.style.display = "none";
    } else if (link.dataset.ahnmPrevDisplay !== undefined) {
      link.style.display = link.dataset.ahnmPrevDisplay;
      delete link.dataset.ahnmPrevDisplay;
    }
  });

  /* সরাসরি পেজ খুললে বন্ধ/লুকানো অবস্থায় বার্তার পর্দা */
  const current = (location.pathname.split("/").pop() || "index.html");
  const def = PAGES.find((x) => x.file === current);
  const old = document.getElementById("ahnmPageBlock");
  if (!def) { if (old) old.remove(); return; }
  const item = controlItem(def.key);
  if (item.mode === "on") { if (old) old.remove(); document.body.style.overflow = ""; return; }
  if (old) return;
  const box = document.createElement("div");
  box.id = "ahnmPageBlock";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.style.cssText = "position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(8,35,25,.62)";
  const card = document.createElement("div");
  card.style.cssText = "width:min(430px,100%);background:#fffdf7;border:1px solid #e5dfca;border-top:5px solid #c9a227;border-radius:18px;padding:22px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.28)";
  const icon = document.createElement("div");
  icon.textContent = "🔒"; icon.setAttribute("aria-hidden", "true");
  icon.style.cssText = "font-size:2rem;line-height:1";
  const title = document.createElement("h2");
  title.textContent = item.title || DEFAULTS.section.title;
  title.style.cssText = "margin:10px 0 8px;color:#0f3d2e;font-size:1.25rem";
  const message = document.createElement("p");
  message.textContent = item.message || DEFAULTS.section.message;
  message.style.cssText = "margin:0;color:#435248;line-height:1.7;white-space:pre-line";
  const home = document.createElement("a");
  home.href = "index.html";
  home.textContent = "← হোমে ফিরুন";
  home.style.cssText = "display:inline-block;margin-top:16px;border-radius:10px;padding:11px 22px;background:#0f3d2e;color:#fff;font-weight:700;text-decoration:none";
  card.append(icon, title, message, home);
  box.appendChild(card);
  document.body.appendChild(box);
  document.body.style.overflow = "hidden";
}

function guardPageClicks() {
  document.addEventListener("click", (event) => {
    if (!event.target.closest) return;
    const link = event.target.closest("a[href]");
    if (!link) return;
    const found = pageItemForHref(link.getAttribute("href"));
    if (!found || found.item.mode === "on") return;
    event.preventDefault();
    event.stopPropagation();
    if (found.item.mode === "off") showControlMessage(found.item, "section");
  }, true);
}

/* bottom-nav পরে তৈরি হলে লুকানো লিংক আবার প্রয়োগ করা হয় */
let pageObserverStarted = false;
function watchPageLinks() {
  if (pageObserverStarted || typeof MutationObserver === "undefined" || !document.body) return;
  pageObserverStarted = true;
  let timer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => { applyPages(); applyWidgets(); }, 150);
  });
  observer.observe(document.body, { childList: true, subtree: true });
}


/* ---------- ধাপ ২গ: পুরো সাইট ও ভাসমান অংশ ---------- */
const WIDGETS = [
  { key: "bottom_nav", selector: "#bnav, .bnav" },
  { key: "install_button", selector: ".pwaBar" },
  { key: "fab_call", selector: "#fabCall" },
  { key: "fab_whatsapp", selector: "#fabWa" }
];

function applyWidgets() {
  for (const def of WIDGETS) {
    document.querySelectorAll(def.selector).forEach((node) => {
      const item = controlItem(def.key);
      if (item.mode === "hidden") {
        if (node.dataset.ahnmPrevDisplay === undefined) node.dataset.ahnmPrevDisplay = node.style.display || "";
        node.style.display = "none";
      } else if (node.dataset.ahnmPrevDisplay !== undefined) {
        node.style.display = node.dataset.ahnmPrevDisplay;
        delete node.dataset.ahnmPrevDisplay;
      }
    });
  }
  applySiteBlock();
}

function blockOverlay(id, item, fallbackTitle, fallbackMessage, showHome) {
  const old = document.getElementById(id);
  if (old) return;
  const box = document.createElement("div");
  box.id = id;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(8,35,25,.66)";
  const card = document.createElement("div");
  card.style.cssText = "width:min(430px,100%);background:#fffdf7;border:1px solid #e5dfca;border-top:5px solid #c9a227;border-radius:18px;padding:22px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.28)";
  const icon = document.createElement("div");
  icon.textContent = "🔒"; icon.setAttribute("aria-hidden", "true");
  icon.style.cssText = "font-size:2rem;line-height:1";
  const title = document.createElement("h2");
  title.textContent = (item && item.title) || fallbackTitle;
  title.style.cssText = "margin:10px 0 8px;color:#0f3d2e;font-size:1.25rem";
  const message = document.createElement("p");
  message.textContent = (item && item.message) || fallbackMessage;
  message.style.cssText = "margin:0;color:#435248;line-height:1.7;white-space:pre-line";
  card.append(icon, title, message);
  if (showHome) {
    const home = document.createElement("a");
    home.href = "index.html";
    home.textContent = "← হোমে ফিরুন";
    home.style.cssText = "display:inline-block;margin-top:16px;border-radius:10px;padding:11px 22px;background:#0f3d2e;color:#fff;font-weight:700;text-decoration:none";
    card.appendChild(home);
  }
  box.appendChild(card);
  document.body.appendChild(box);
  document.body.style.overflow = "hidden";
}

function applySiteBlock() {
  const item = controlItem("site_all");
  const old = document.getElementById("ahnmSiteBlock");
  if (item.mode === "on") {
    if (old) { old.remove(); document.body.style.overflow = ""; }
    return;
  }
  if (!old) blockOverlay("ahnmSiteBlock", item,
    "ওয়েবসাইট সাময়িক বন্ধ আছে",
    "রক্ষণাবেক্ষণের কাজ চলছে। কিছুক্ষণ পর আবার চেষ্টা করুন। প্রয়োজনে মাদ্রাসায় যোগাযোগ করুন।",
    false);
}

function guardWidgetClicks() {
  document.addEventListener("click", (event) => {
    if (!event.target.closest) return;
    for (const def of WIDGETS) {
      const node = event.target.closest(def.selector);
      if (!node) continue;
      const item = controlItem(def.key);
      if (item.mode !== "off") return;
      event.preventDefault();
      event.stopPropagation();
      showControlMessage(item, "section");
      return;
    }
  }, true);
}

/* ---------- সাম্প্রতিক কার্যকলাপ ও সাময়িক ব্লক ----------
   * শুধু এই ব্রাউজারের একটি বেনামী device ID ব্যবহার হয়; IP বা অবস্থান নেওয়া হয় না।
   * ৩০ মিনিটে সর্বোচ্চ একবার কার্যকলাপ জমা হয়।
   * ব্লক সাময়িক; ব্রাউজারের ডেটা মুছলে বা অন্য ফোনে গেলে ব্লক এড়ানো যায় —
     তাই এটি শৃঙ্খলার সহায়ক, সম্পূর্ণ নিরাপত্তা ব্যবস্থা নয়। */
const DEVICE_KEY = "alhamra_device_id_v1";
const ACTIVITY_KEY = "alhamra_activity_at_v1";
let blockedDevices = {};

function deviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch (e) { return ""; }
}

function applyDeviceBlock() {
  const id = deviceId();
  const entry = id ? blockedDevices[id] : null;
  const old = document.getElementById("ahnmDeviceBlock");
  if (!entry || Number(entry.expiresAt || 0) <= Date.now()) {
    if (old) { old.remove(); document.body.style.overflow = ""; }
    return;
  }
  if (!old) blockOverlay("ahnmDeviceBlock", entry,
    "আপনার প্রবেশ সাময়িক বন্ধ আছে",
    "নিয়ম ভঙ্গের কারণে এই ব্রাউজার থেকে ওয়েবসাইট ব্যবহার সাময়িক বন্ধ করা হয়েছে। প্রয়োজনে মাদ্রাসায় যোগাযোগ করুন।",
    false);
}

async function recordActivity() {
  try {
    const now = Date.now();
    const last = Number(localStorage.getItem(ACTIVITY_KEY) || 0);
    if (now - last < 30 * 60 * 1000) return;
    let identity = null;
    try {
      const raw = localStorage.getItem("ahnm_visitor_entry_data") || sessionStorage.getItem("ahnm_visitor_entry_data");
      identity = raw ? JSON.parse(raw) : null;
    } catch (e) {}
    const record = {
      visitorName: String((identity && identity.visitorName) || "অতিথি").slice(0, 80),
      relation: String((identity && identity.relation) || "").slice(0, 40),
      relationDetail: "",
      className: String((identity && identity.className) || "").slice(0, 40),
      studentName: String((identity && identity.studentName) || "").slice(0, 80),
      studentRoll: String((identity && identity.studentRoll) || "").slice(0, 20),
      photo: "",
      createdAt: now,
      date: new Date(now).toISOString(),
      editToken: "activity-" + Math.random().toString(36).slice(2, 14),
      deviceId: deviceId(),
      page: (location.pathname.split("/").pop() || "index.html").slice(0, 60),
      activity: true
    };
    if (!record.deviceId) return;
    await push(ref(db, "visitorEntries"), record);
    localStorage.setItem(ACTIVITY_KEY, String(now));
  } catch (e) {
    console.warn("Activity record skipped:", e);
  }
}

guardHomeClicks();
guardSectionClicks();
guardWidgetClicks();
guardPageClicks();
watchPageLinks();
watchSections();
waitControl().then(() => { applyWidgets(); recordActivity(); });
try {
  onValue(ref(db, PATH), (snap) => {
    items = normalize(snap.exists() ? snap.val() : {});
    loadFailed = false;
    saveControlCache();
    loaded = true;
    emit();
  }, (error) => {
    console.warn("Control settings watch failed:", error);
    if (!loaded) {
      const cached = readControlCache();
      if (cached) items = cached;
      else { items = {}; loadFailed = true; }
      loaded = true;
      emit();
    }
  });
  onValue(ref(db, "publicSite/control/blocked"), (snap) => {
    blockedDevices = snap.exists() && snap.val() && typeof snap.val() === "object" ? snap.val() : {};
    applyDeviceBlock();
  }, () => {});
  if (isHomePage() || isRoutinePage()) {
    onValue(ref(db, "publicExamRoutine"), (snap) => {
      featureRoutine = snap.exists() ? snap.val() : null;
      applyFeatures();
    }, () => {});
    onValue(ref(db, "publicSite/features/bestStudent"), (snap) => {
      featureBest = snap.exists() ? snap.val() : null;
      applyFeatures();
    }, () => {});
  }
  onValue(ref(db, "publicSite/sectionOff"), (snap) => {
    legacyOff = snap.exists() && snap.val() && typeof snap.val() === "object" ? snap.val() : {};
    applySections();
  }, () => {});
} catch (e) {
  console.warn("Control settings watch unavailable:", e);
}
