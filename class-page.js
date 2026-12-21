/* =====================================================================
   class-page.js — চারটি শ্রেণির পেজের (class-c0..c3.html) অভিন্ন কোড
   প্রবাহ: শিক্ষার্থী তালিকা → শিক্ষার্থীতে চাপ → নাম ও মোবাইল যাচাই → fee.html (বেতন খাতা)
   ডেটা: Worker থেকে পাবলিক তালিকা (নাম/রোল/শ্রেণি/ছবি); যাচাই সার্ভারে হয়।
   ===================================================================== */
import {
  bn, esc, norm, normName, $, qs, wireBack, studentAvatarHtml, NAME_BY_CODE,
  loadStudents, cachedStudents, markVerified, isVerified, verifyFee, hasFeeToken,
  fetchMobileHint, mobileHintHtml
} from "./app-core.js?v=20261215b";
import { waitControl, effectiveClassControl } from "./control-center.js?v=20261221a";

window.__ahnmBooted = true; /* মডিউল গ্রাফ সফলভাবে লোড হয়েছে */

const CODE = document.body.dataset.classCode;
const CLASS_NAME = NAME_BY_CODE[CODE] || document.body.dataset.className || "";

wireBack($("stBack"), "index.html");
$("yr").textContent = bn(new Date().getFullYear());

let students = [];
let usingCache = false;
let selected = null;
let lastFocus = null;

/* ---------- তালিকা ---------- */
async function load() {
  const box = $("studentList");
  box.innerHTML = '<div class="msg info">⏳ শিক্ষার্থীর তথ্য লোড হচ্ছে…</div>';
  usingCache = false;
  /* আগে দেখা তালিকা থাকলে নেটওয়ার্কের অপেক্ষা না করে তাৎক্ষণিক দেখানো হয়; পরে নতুন তথ্য এলে আপডেট হবে */
  const c0 = cachedStudents();
  if (c0 && c0.list.length) {
    const fromCache = c0.list.filter(s => String(s.className || "").trim() === CLASS_NAME);
    if (fromCache.length) {
      students = fromCache; usingCache = true;
      $("studentCount").textContent = bn(students.length);
      $("cacheNote").hidden = false;
      render();
    }
  }
  try {
    const all = await loadStudents(fresh => {
      /* পেছনে নতুন তালিকা এলে পেজ নিজে থেকে হালনাগাদ হবে */
      students = fresh.filter(s => String(s.className || "").trim() === CLASS_NAME);
      usingCache = false;
      $("studentCount").textContent = bn(students.length);
      $("cacheNote").hidden = true;
      render();
    });
    students = all.filter(s => String(s.className || "").trim() === CLASS_NAME);
    usingCache = !!(c0 && c0.list.length); /* ক্যাশ থেকে এলে পেছনের হালনাগাদ না আসা পর্যন্ত নোট থাকবে */
  } catch (e) {
    console.error("Student list loading error:", e);
    if (students.length) {
      /* ক্যাশের তালিকা ইতিমধ্যে দেখানো হয়েছে — নিচের সাধারণ ধাপে (গণনা/রেন্ডার) চলবে */
    } else {
      const c = cachedStudents();
      if (c && c.list.length) {
        students = c.list.filter(s => String(s.className || "").trim() === CLASS_NAME);
        usingCache = true;
      } else {
      $("studentCount").textContent = "—";
      box.innerHTML = '<div class="msg err">❌ শিক্ষার্থীর তালিকা এখন লোড করা যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।</div>' +
        '<button type="button" class="btn-p block" id="retry">🔄 আবার চেষ্টা করুন</button>';
        $("retry").addEventListener("click", load);
        return;
      }
    }
  }
  $("studentCount").textContent = bn(students.length);
  $("cacheNote").hidden = !usingCache;
  render();
  const open = qs("open");
  if (open) {
    const s = students.find(x => String(x.roll) === String(open));
    if (s) openStudent(s.roll);
  }
}

function render() {
  const q = $("studentSearch").value.trim().toLowerCase();
  const list = students.filter(s => !q || String(s.roll || "").toLowerCase().includes(q) || String(s.name || "").toLowerCase().includes(q));
  const box = $("studentList");
  if (!students.length) { box.innerHTML = '<div class="msg warn">এই শ্রেণিতে এখনো কোনো শিক্ষার্থীর তথ্য নেই।</div>'; return; }
  if (!list.length) { box.innerHTML = '<div class="msg warn">কোনো শিক্ষার্থী পাওয়া যায়নি। অন্য নাম বা রোল লিখে খুঁজুন।</div>'; return; }
  box.innerHTML = list.map(s =>
    `<button type="button" class="stu" data-roll="${esc(String(s.roll || ""))}">${studentAvatarHtml(s)}` +
    `<span class="tx"><b>${esc(s.name)}</b><small>রোল: ${esc(bn(s.roll || "—"))}</small></span><span class="go" aria-hidden="true">›</span></button>`
  ).join("");
}
$("studentList").addEventListener("click", e => {
  const b = e.target.closest(".stu");
  if (b) { lastFocus = b; openStudent(b.dataset.roll); }
});
$("studentSearch").addEventListener("input", render);

/* ---------- মোডাল ---------- */
function openStudent(roll) {
  if (window.AhnmIdentity && !window.AhnmIdentity.ensure()) return;
  const s = students.find(x => String(x.roll || "") === String(roll || ""));
  if (!s) return;
  selected = s;
  $("mTitle").textContent = s.name;
  /* যাচাইয়ের আগে শুধু পাবলিক তথ্য (নাম/রোল/শ্রেণি/ছবি) দেখানো হয় */
  $("mProfile").innerHTML =
    `<div class="prof">${studentAvatarHtml(s, "pav")}<div class="ptx"><h3>${esc(s.name)}</h3>` +
    `<div class="tags"><span class="tag">রোল: ${esc(bn(s.roll))}</span><span class="tag">${esc(s.className || CLASS_NAME)}</span></div>` +
    `</div></div>`;

  /* আগের যাচাই মনে থাকলেও বৈধ টোকেন না থাকলে আবার মোবাইল নম্বর চাওয়া হয় */
  const done = isVerified(CODE, String(s.roll)) && hasFeeToken(CODE, String(s.roll));
  $("vForm").hidden = done;
  $("vDone").hidden = !done;
  $("vMsg").textContent = ""; $("vMsg").className = "msg";
  $("vName").value = s.name || "";
  $("vMobile").value = "";
  /* মোবাইলের ইঙ্গিত (017**********96) — না এলে কিছু দেখানো হয় না */
  const hintBox = $("vHint");
  if (hintBox) {
    hintBox.innerHTML = "";
    if (!done) fetchMobileHint(CODE, s.roll).then(h => {
      if (selected === s) hintBox.innerHTML = mobileHintHtml(h);
    });
  }
  $("vVerify").disabled = false;
  $("vVerify").textContent = "✅ যাচাই করুন";
  $("vGo").href = feeUrl(s);

  const m = $("studentModal");
  m.classList.add("show"); m.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  setTimeout(() => { (done ? $("vGo") : $("vMobile")).focus(); }, 80);
}

function closeModal() {
  const m = $("studentModal");
  m.classList.remove("show"); m.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  selected = null;
  if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
}
$("mClose").addEventListener("click", closeModal);
$("studentModal").addEventListener("click", e => { if (e.target.id === "studentModal") closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("studentModal").classList.contains("show")) closeModal(); });

function feeUrl(s) { return "fee.html?c=" + encodeURIComponent(CODE) + "&roll=" + encodeURIComponent(String(s.roll)); }

/* ---------- যাচাই → fee.html ---------- */
let verifying = false;
async function verify() {
  const s = selected; if (!s || verifying) return;
  const msg = $("vMsg");
  const name = normName($("vName").value), mobile = norm($("vMobile").value);
  if (!name || !mobile) { msg.className = "msg err"; msg.textContent = "ছাত্রের নাম ও মোবাইল নম্বর দুটিই দিন।"; return; }
  if (name !== normName(s.name)) {
    msg.className = "msg err";
    msg.textContent = "❌ তথ্য মিলেনি। শিক্ষার্থীর নিবন্ধিত নাম ও মোবাইল নম্বর সঠিকভাবে দিন।";
    return;
  }
  verifying = true;
  const btn = $("vVerify");
  btn.disabled = true;
  const btnText = btn.textContent;
  btn.textContent = "যাচাই হচ্ছে…";
  msg.className = "msg"; msg.textContent = "";
  try {
    const r = await verifyFee(Object.assign({}, s, { className: s.className || CLASS_NAME }), mobile);
    markVerified(r.student);
    msg.className = "msg ok";
    msg.textContent = "✅ পরিচয় যাচাই সফল। বেতন খাতা খোলা হচ্ছে…";
    location.href = feeUrl(s);
  } catch (e) {
    console.error("Verify error:", e);
    msg.className = "msg err";
    msg.textContent = (e && (e.status === 401 || e.status === 403))
      ? "❌ তথ্য মিলেনি। শিক্ষার্থীর নিবন্ধিত নাম ও মোবাইল নম্বর সঠিকভাবে দিন।"
      : "❌ যাচাই করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।";
    btn.disabled = false;
    btn.textContent = btnText;
  } finally { verifying = false; }
}
$("vVerify").addEventListener("click", verify);
$("vMobile").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); verify(); } });

/* Control Center: শ্রেণি বন্ধ/লুকানো থাকলে তালিকা লোড না করে Admin-এর বার্তা দেখানো হয় */
(async function startClassPage() {
  await waitControl();
  const item = effectiveClassControl(CODE);
  if (item.mode !== "on") {
    const title = item.title || "শ্রেণির তথ্য এখন বন্ধ আছে";
    const message = item.message || "দুঃখিত, এই মুহূর্তে শ্রেণির তথ্য দেখা বন্ধ আছে। প্রয়োজনে মাদ্রাসায় যোগাযোগ করুন।";
    $("studentCount").textContent = "—";
    const box = $("studentList");
    box.textContent = "";
    const wrap = document.createElement("div");
    wrap.className = "msg warn";
    const h = document.createElement("b"); h.textContent = title;
    const p = document.createElement("div"); p.textContent = message; p.style.whiteSpace = "pre-line"; p.style.marginTop = "6px";
    const back = document.createElement("a");
    back.href = "index.html"; back.textContent = "← হোমে ফিরুন";
    back.style.cssText = "display:inline-block;margin-top:12px;font-weight:700;color:inherit";
    wrap.append(h, p, document.createElement("br"), back);
    box.appendChild(wrap);
    const search = $("studentSearch"); if (search) search.disabled = true;
    return;
  }
  load();
})();
