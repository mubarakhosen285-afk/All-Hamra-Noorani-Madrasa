/* =====================================================================
   greeting.js — বিশেষ শুভেচ্ছা (হোম পেজে ঢুকলে কার্ড + আতশবাজি/কনফেটি)
   - Admin (বিশেষ বার্তা পেজ) থেকে লেখা/তারিখ বদলানো যায়: publicSite/greeting
   - কিছু সেভ না থাকলে ১ জানুয়ারি ২০২৭-এ নববর্ষের শুভেচ্ছা নিজে থেকে দেখাবে
   - দিনে একবার (চাইলে বন্ধ করা যায়), বন্ধ বাটন, Admin-এর দেওয়া সেকেন্ডে
     নিজে চলে যায় (৩–৬০ সেকেন্ড, না দিলে ১২ সেকেন্ড)
   - কোনো ভুল হলে ওয়েবসাইট আটকায় না; লেখা textContent দিয়ে বসে (HTML চলে না)
   ===================================================================== */

export const GREETING_PATH = "publicSite/greeting";
export const FALLBACK_GREETING = {
  enabled: true,
  emoji: "🎉",
  title: "শুভ নববর্ষ ২০২৭!",
  message: "আল হামরা নূরানী মাদ্রাসার পক্ষ থেকে সবাইকে নতুন বছরের শুভেচ্ছা। নতুন বছর সবার জন্য বরকতময় হোক।",
  animation: "fireworks",
  startDate: "2027-01-01",
  endDate: "2027-01-01",
  oncePerDay: true,
  durationSeconds: 12
};

/* কত সেকেন্ড চলবে: Admin-এর দেওয়া মান, ৩–৬০-এর মধ্যে আটকানো; ভুল হলে ১২ */
export const DEFAULT_DURATION_SECONDS = 12;
export function clampDurationSeconds(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_DURATION_SECONDS;
  return Math.min(60, Math.max(3, n));
}

/* ঢাকার তারিখ YYYY-MM-DD (ডিভাইসের ঘড়ি যেখানেই থাকুক) */
export function dhakaDateStr(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(now);
    const p = {};
    for (const part of parts) p[part.type] = part.value;
    return `${p.year}-${p.month}-${p.day}`;
  } catch (e) {
    return now.toISOString().slice(0, 10);
  }
}

function cleanDate(v) {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
}

/* সেভ করা শুভেচ্ছা থাকলে সেটাই; না থাকলে শুধু ১ জানুয়ারি ২০২৭-এর তৈরি শুভেচ্ছা।
   তারিখের বাইরে বা বন্ধ থাকলে null (কিছু দেখাবে না)। */
export function resolveGreeting(saved, todayStr) {
  let g = null;
  if (saved && typeof saved === "object") {
    g = {
      enabled: saved.enabled === true,
      emoji: String(saved.emoji || "🎉").slice(0, 8),
      title: String(saved.title || "").slice(0, 120),
      message: String(saved.message || "").slice(0, 600),
      animation: ["fireworks", "confetti", "none"].includes(saved.animation) ? saved.animation : "fireworks",
      startDate: cleanDate(saved.startDate),
      endDate: cleanDate(saved.endDate),
      oncePerDay: saved.oncePerDay !== false,
      durationSeconds: clampDurationSeconds(saved.durationSeconds),
      id: String(saved.id || saved.updatedAt || "greeting").slice(0, 64)
    };
  } else if (todayStr === FALLBACK_GREETING.startDate) {
    g = { ...FALLBACK_GREETING, id: "newyear-2027" };
  }
  if (!g || !g.enabled || !g.title) return null;
  if (g.startDate && todayStr < g.startDate) return null;
  if (g.endDate && todayStr > g.endDate) return null;
  return g;
}

export function seenKey(greeting, todayStr) {
  return `ahnm_greeting_seen_${greeting.id}_${todayStr}`;
}

export function shouldShow(greeting, todayStr, storage) {
  if (!greeting) return false;
  if (!greeting.oncePerDay) return true;
  try { return !storage || storage.getItem(seenKey(greeting, todayStr)) !== "1"; }
  catch (e) { return true; }
}

function startAnimation(canvas, type, doc, durationMs) {
  const ctx = canvas.getContext && canvas.getContext("2d");
  if (!ctx) return () => {};
  const W = canvas.width = (doc.defaultView && doc.defaultView.innerWidth) || 800;
  const H = canvas.height = (doc.defaultView && doc.defaultView.innerHeight) || 600;
  const colors = ["#c9a227", "#1b6848", "#e4572e", "#f2c14e", "#4ea5d9", "#e56399", "#ffffff", "#9b5de5", "#00c2a8"];
  const parts = [];
  let raf = 0, stopped = false;
  const t0 = Date.now();
  const runMs = Math.max(1000, durationMs || DEFAULT_DURATION_SECONDS * 1000);

  function burst() {
    const cx = W * (0.1 + Math.random() * 0.8), cy = H * (0.1 + Math.random() * 0.45);
    const color = colors[Math.floor(Math.random() * colors.length)];
    const color2 = colors[Math.floor(Math.random() * colors.length)];
    for (let i = 0; i < 56; i++) {
      const a = (Math.PI * 2 * i) / 56 + Math.random() * 0.2;
      const sp = 1.6 + Math.random() * 3.8;
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: i % 3 ? color : color2, size: 1.8 + Math.random() * 2.6 });
    }
    /* মাঝখানে ঝলক */
    parts.push({ x: cx, y: cy, vx: 0, vy: 0, life: 1, color: "#ffffff", size: 7, flash: true });
  }
  function confetti(count) {
    for (let i = 0; i < count; i++) {
      parts.push({
        x: Math.random() * W, y: -20 - Math.random() * H * 0.5,
        vx: -1 + Math.random() * 2, vy: 1.6 + Math.random() * 2.6,
        life: 1, color: colors[Math.floor(Math.random() * colors.length)],
        size: 4 + Math.random() * 5, rot: Math.random() * Math.PI
      });
    }
  }
  if (type === "fireworks") { burst(); burst(); burst(); } else { confetti(110); }
  let lastBurst = Date.now(), lastConfetti = Date.now();

  function frame() {
    if (stopped) return;
    /* হালকা লেজ (trail) রেখে মোছা */
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0,0,0,0.20)";
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
    const now = Date.now();
    const elapsed = now - t0;
    if (type === "fireworks" && now - lastBurst > 520 && elapsed < runMs - 900) { burst(); lastBurst = now; }
    if (type !== "fireworks" && now - lastConfetti > 1400 && elapsed < runMs - 1600) { confetti(55); lastConfetti = now; }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy;
      if (type === "fireworks") { p.vy += 0.045; p.vx *= 0.992; p.life -= p.flash ? 0.09 : 0.010; if (p.flash) p.size += 1.6; }
      else { p.rot += 0.08; if (p.y > H + 24) p.life = 0; }
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      if (type === "fireworks") {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    if (parts.length && now - t0 < runMs + 400) raf = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, W, H);
  }
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; if (raf) cancelAnimationFrame(raf); };
}

export function showGreeting(greeting, opts = {}) {
  const doc = opts.document || document;
  const todayStr = opts.todayStr || dhakaDateStr();
  const storage = opts.storage !== undefined ? opts.storage
    : (() => { try { return doc.defaultView.localStorage; } catch (e) { return null; } })();
  if (!shouldShow(greeting, todayStr, storage)) return null;
  if (doc.getElementById("ahnmGreeting")) return null;

  const reduced = opts.reducedMotion !== undefined ? opts.reducedMotion
    : !!(doc.defaultView && doc.defaultView.matchMedia &&
         doc.defaultView.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const durationMs = opts.autoMs !== undefined ? opts.autoMs
    : clampDurationSeconds(greeting.durationSeconds) * 1000;

  /* কার্ডের সাজ (একবারই বসে) */
  if (!doc.getElementById("ahnmGreetingStyle")) {
    const style = doc.createElement("style");
    style.id = "ahnmGreetingStyle";
    style.textContent = [
      "@keyframes ahnmGPop{0%{opacity:0;transform:scale(.82) translateY(26px)}60%{opacity:1;transform:scale(1.03) translateY(-4px)}100%{opacity:1;transform:scale(1) translateY(0)}}",
      "@keyframes ahnmGPulse{0%,100%{transform:scale(1);box-shadow:0 0 0 0 rgba(201,162,39,.55),0 10px 26px rgba(15,61,46,.28)}50%{transform:scale(1.07);box-shadow:0 0 0 14px rgba(201,162,39,0),0 10px 26px rgba(15,61,46,.28)}}",
      "@keyframes ahnmGShine{0%{background-position:200% 0}100%{background-position:-200% 0}}",
      "@keyframes ahnmGFade{from{opacity:0}to{opacity:1}}",
      ".ahnm-g-overlay{animation:ahnmGFade .35s ease both}",
      ".ahnm-g-card{animation:ahnmGPop .55s cubic-bezier(.2,1.4,.4,1) both}",
      ".ahnm-g-card::before{content:'';position:absolute;inset:7px;border:1.5px solid rgba(201,162,39,.65);border-radius:19px;pointer-events:none}",
      ".ahnm-g-emoji{animation:ahnmGPulse 1.8s ease-in-out infinite}",
      ".ahnm-g-shine{background:linear-gradient(100deg,#c9a227 20%,#ffe9a8 40%,#c9a227 60%);background-size:200% 100%;animation:ahnmGShine 2.6s linear infinite}",
      ".ahnm-g-close{transition:transform .15s ease,box-shadow .15s ease}",
      ".ahnm-g-close:hover{transform:translateY(-2px);box-shadow:0 12px 24px rgba(15,61,46,.35)}",
      ".ahnm-g-close:active{transform:scale(.97)}",
      "@media (prefers-reduced-motion:reduce){.ahnm-g-overlay,.ahnm-g-card,.ahnm-g-emoji,.ahnm-g-shine{animation:none!important}}"
    ].join("\n");
    (doc.head || doc.body).appendChild(style);
  }

  const overlay = doc.createElement("div");
  overlay.id = "ahnmGreeting";
  overlay.className = "ahnm-g-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", greeting.title);
  overlay.style.cssText = "position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:radial-gradient(ellipse at 50% 35%,rgba(27,104,72,.62),rgba(5,28,19,.82) 75%);font-family:inherit";

  let stopAnim = () => {};
  if (!reduced && greeting.animation !== "none") {
    const canvas = doc.createElement("canvas");
    canvas.id = "ahnmGreetingCanvas";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
    overlay.appendChild(canvas);
    try { stopAnim = startAnimation(canvas, greeting.animation, doc, durationMs); } catch (e) { /* অ্যানিমেশন না হলেও কার্ড দেখাবে */ }
  }

  const card = doc.createElement("div");
  card.className = "ahnm-g-card";
  card.style.cssText = "position:relative;width:min(410px,100%);background:linear-gradient(165deg,#fffef9 0%,#fdf6df 55%,#f7ecc8 100%);border:2px solid #c9a227;border-radius:26px;padding:30px 24px 24px;text-align:center;box-shadow:0 0 0 5px rgba(201,162,39,.22),0 26px 60px rgba(0,0,0,.45),inset 0 1px 0 #fff";
  const ornament = doc.createElement("div");
  ornament.setAttribute("aria-hidden", "true");
  ornament.style.cssText = "color:#c9a227;font-size:.85rem;letter-spacing:.55em;margin-bottom:10px";
  ornament.textContent = "✦ ✦ ✦";
  const emoji = doc.createElement("div");
  emoji.className = "ahnm-g-emoji";
  emoji.setAttribute("aria-hidden", "true");
  emoji.style.cssText = "width:86px;height:86px;margin:0 auto;display:flex;align-items:center;justify-content:center;font-size:2.9rem;line-height:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#2a8a5f,#0f3d2e 72%);border:3px solid #c9a227";
  emoji.textContent = greeting.emoji || "🎉";
  const title = doc.createElement("h2");
  title.style.cssText = "margin:16px 0 6px;color:#0f3d2e;font-size:1.6rem;line-height:1.35;font-weight:800";
  title.textContent = greeting.title;
  const shine = doc.createElement("div");
  shine.className = "ahnm-g-shine";
  shine.setAttribute("aria-hidden", "true");
  shine.style.cssText = "width:120px;height:4px;border-radius:99px;margin:8px auto 12px";
  const msg = doc.createElement("p");
  msg.style.cssText = "margin:0;color:#3d4a40;font-size:1.02rem;line-height:1.8;white-space:pre-line";
  msg.textContent = greeting.message || "";
  const closeBtn = doc.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "ahnm-g-close";
  closeBtn.textContent = "ধন্যবাদ ✓";
  closeBtn.style.cssText = "margin-top:20px;border:2px solid #c9a227;border-radius:14px;padding:12px 34px;background:linear-gradient(145deg,#1b6848,#0f3d2e);color:#fff;font:inherit;font-weight:700;font-size:1.02rem;cursor:pointer;min-height:48px;box-shadow:0 8px 20px rgba(15,61,46,.3)";
  /* বাকি সময়ের দাগ */
  const progressWrap = doc.createElement("div");
  progressWrap.setAttribute("aria-hidden", "true");
  progressWrap.style.cssText = "margin-top:18px;height:5px;border-radius:99px;background:rgba(15,61,46,.14);overflow:hidden";
  const progress = doc.createElement("div");
  progress.id = "ahnmGreetingProgress";
  progress.style.cssText = "height:100%;width:100%;border-radius:99px;background:linear-gradient(90deg,#1b6848,#c9a227)";
  progressWrap.appendChild(progress);
  card.append(ornament, emoji, title, shine, msg, closeBtn, progressWrap);
  overlay.appendChild(card);
  doc.body.appendChild(overlay);
  try { closeBtn.focus(); } catch (e) {}

  if (greeting.oncePerDay && storage) {
    try { storage.setItem(seenKey(greeting, todayStr), "1"); } catch (e) {}
  }

  let timer = 0;
  const close = () => {
    if (timer) clearTimeout(timer);
    stopAnim();
    overlay.remove();
    doc.removeEventListener("keydown", onKey);
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  doc.addEventListener("keydown", onKey);
  /* বাকি সময়ের দাগ ধীরে ধীরে কমবে */
  try {
    progress.style.transition = "none";
    progress.style.width = "100%";
    const startProgress = () => {
      progress.style.transition = `width ${durationMs}ms linear`;
      progress.style.width = "0%";
    };
    if (doc.defaultView && doc.defaultView.requestAnimationFrame) doc.defaultView.requestAnimationFrame(() => doc.defaultView.requestAnimationFrame(startProgress));
    else setTimeout(startProgress, 30);
  } catch (e) {}
  timer = setTimeout(close, durationMs);
  overlay._ahnmClose = close;
  return overlay;
}

async function init() {
  const todayStr = dhakaDateStr();
  let saved = null, controlMode = "on";
  try {
    const [{ db }, { ref, get }] = await Promise.all([
      import("./app-core.js?v=20261215b"),
      import("./firebase-bundle.js")
    ]);
    const read = (path) => Promise.race([
      get(ref(db, path)),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000))
    ]);
    const [gSnap, cSnap] = await Promise.allSettled([
      read(GREETING_PATH),
      read("publicSite/control/items/feature_greeting")
    ]);
    if (gSnap.status === "fulfilled" && gSnap.value.exists()) saved = gSnap.value.val();
    if (cSnap.status === "fulfilled" && cSnap.value.exists()) {
      const mode = cSnap.value.val() && cSnap.value.val().mode;
      if (mode === "off" || mode === "hidden") controlMode = mode;
    }
  } catch (e) {
    /* Firebase না এলে তৈরি নববর্ষ শুভেচ্ছাই দেখাবে (শুধু ১ জানুয়ারি ২০২৭) */
  }
  if (controlMode !== "on") return;
  const greeting = resolveGreeting(saved, todayStr);
  if (greeting) showGreeting(greeting, { todayStr });
}

if (typeof document !== "undefined" && typeof window !== "undefined" && !window.__AHNM_GREETING_TEST__) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}
