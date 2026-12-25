/* =====================================================================
   control-center.js — Admin Control Center (ধাপ ১ক–১খ: শ্রেণির কার্ড/পেজ ও হোম পেজের অংশ)
   - সেটিংস পড়ে: publicSite/control/items (শুধু পড়ে, কিছু লেখে না)
   - সেটিংস না থাকলে/না এলে আগের মতোই সব চালু থাকে (ডিজাইন বদলায় না)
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

let items = {};
let legacyOff = {};
let loaded = false;
const listeners = new Set();

function normalize(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== "object") continue;
    const mode = ["on", "off", "hidden"].includes(value.mode) ? value.mode : "on";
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
}

export function controlItem(key) {
  return items[key] || { mode: "on", title: "", message: "" };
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
    try {
      const legacySnap = await get(ref(db, "publicSite/sectionOff"));
      legacyOff = legacySnap.exists() && legacySnap.val() && typeof legacySnap.val() === "object" ? legacySnap.val() : {};
    } catch (e) { legacyOff = {}; }
  } catch (e) {
    console.warn("Control settings load failed; keeping site on:", e);
    items = {};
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
  const box = old || document.createElement("section");
  box.id = "ahnmNotice";
  box.setAttribute("role", "note");
  const small = window.matchMedia("(max-width:640px)").matches;
  box.style.cssText = "position:relative;overflow:hidden;width:min(820px,calc(100% - 24px));margin:" + (small ? "12px" : "16px") + " auto 4px;padding:" + (small ? "12px 14px" : "16px 18px") + ";display:flex;gap:" + (small ? "10px" : "14px") + ";align-items:flex-start;background:linear-gradient(135deg,#0f3d2e,#1b6848);border:1px solid #c9a227;border-radius:20px;box-shadow:0 12px 30px rgba(15,61,46,.28);color:#fff";
  box.textContent = "";
  const glow = document.createElement("div");
  glow.setAttribute("aria-hidden", "true");
  glow.style.cssText = "position:absolute;right:-34px;top:-34px;width:110px;height:110px;border-radius:50%;background:radial-gradient(circle,rgba(201,162,39,.45),rgba(201,162,39,0) 70%);pointer-events:none";
  const icon = document.createElement("div");
  icon.textContent = "📢";
  icon.setAttribute("aria-hidden", "true");
  icon.style.cssText = "flex:0 0 " + (small ? "36px;width:36px;height:36px" : "46px;width:46px;height:46px") + ";display:grid;place-items:center;font-size:" + (small ? "1.05rem" : "1.35rem") + ";background:linear-gradient(145deg,#e3c65a,#c9a227);border-radius:50%;box-shadow:0 6px 16px rgba(0,0,0,.25)";
  const text = document.createElement("div");
  text.style.cssText = "position:relative;flex:1;min-width:0;padding-top:2px";
  const h = document.createElement("h2");
  h.textContent = item.noticeTitle || "বিশেষ বার্তা";
  h.style.cssText = "margin:0 0 4px;color:#f3d97b;font-size:" + (small ? "1rem" : "1.12rem") + ";line-height:1.35";
  text.appendChild(h);
  if (item.noticeMessage) {
    const m = document.createElement("p");
    m.textContent = item.noticeMessage;
    m.style.cssText = "margin:0;color:#f4f7f2;font-size:" + (small ? ".92rem" : "1rem") + ";line-height:" + (small ? "1.6" : "1.75") + ";white-space:pre-line";
    text.appendChild(m);
  }
  box.append(glow, icon, text);
  if (!old) {
    const header = document.querySelector("header");
    const main = document.querySelector("main");
    if (header && header.parentNode) header.parentNode.insertBefore(box, header.nextSibling);
    else if (main) main.insertBefore(box, main.firstChild);
    else document.body.insertBefore(box, document.body.firstChild);
  }
}

/* ---------- আলাদা পেজ (ধাপ ২ক) ---------- */
const PAGES = [
  { key: "page_results", file: "results.html" },
  { key: "page_routine", file: "routine.html" },
  { key: "page_syllabus", file: "silebas.html" },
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
    loaded = true;
    emit();
  }, (error) => console.warn("Control settings watch failed:", error));
  onValue(ref(db, "publicSite/control/blocked"), (snap) => {
    blockedDevices = snap.exists() && snap.val() && typeof snap.val() === "object" ? snap.val() : {};
    applyDeviceBlock();
  }, () => {});
  onValue(ref(db, "publicSite/sectionOff"), (snap) => {
    legacyOff = snap.exists() && snap.val() && typeof snap.val() === "object" ? snap.val() : {};
    applySections();
  }, () => {});
} catch (e) {
  console.warn("Control settings watch unavailable:", e);
}
