/* =====================================================================
   identity-guard.js — ব্যক্তিগত তথ্য দেখার আগে "পরিচয় দিন" বাটন
   - পরিচয় (ahnm_visitor_entry_data) থাকলে কিছুই করে না।
   - পরিচয় না থাকলে একটি ছোট পপআপ দেখায়: "পরিচয় দিন" বাটন সহ।
   - index.html-এ বাটন সরাসরি প্রবেশ ফরম খোলে; অন্য পেজে index.html-এ নিয়ে যায়
     এবং পরিচয় দেওয়া শেষ হলে আবার আগের পেজে ফিরিয়ে আনে।
   - Firebase বা অন্য কোনো ডেটায় হাত দেয় না।
   ===================================================================== */
(function () {
  "use strict";

  var KEY = "ahnm_visitor_entry_data";

  function hasIdentity() {
    try {
      var raw = localStorage.getItem(KEY) || sessionStorage.getItem(KEY);
      return !!(raw && JSON.parse(raw));
    } catch (e) { return false; }
  }

  function injectStyle() {
    if (document.getElementById("ahnmGuardStyle")) return;
    var s = document.createElement("style");
    s.id = "ahnmGuardStyle";
    s.textContent =
      ".ahnmGuard{position:fixed;inset:0;z-index:12000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,25,18,.68);backdrop-filter:blur(4px)}" +
      ".ahnmGuardBox{width:min(400px,100%);padding:24px 20px;border-radius:20px;background:#fffdf7;border:2px solid #c9a227;box-shadow:0 25px 70px #0006;text-align:center;font-family:'Hind Siliguri',sans-serif}" +
      ".ahnmGuardIcon{font-size:2.2rem;line-height:1}" +
      ".ahnmGuardBox h3{margin:10px 0 6px;color:#0f3d2e;font:700 1.15rem 'Noto Serif Bengali',serif}" +
      ".ahnmGuardBox p{margin:0 0 16px;color:#5c665e;line-height:1.7;font-size:.92rem}" +
      ".ahnmGuardBtn{display:block;width:100%;min-height:46px;padding:11px 14px;border:0;border-radius:12px;background:#0f3d2e;color:#fff;font:700 1rem 'Hind Siliguri',sans-serif;cursor:pointer}" +
      ".ahnmGuardBtn.later{margin-top:8px;background:#f1ecdc;color:#0f3d2e}" +
      ".ahnmGuardBtn:focus-visible{outline:3px solid #c9a227;outline-offset:2px}";
    document.head.appendChild(s);
  }

  function goIdentify() {
    /* index.html-এ থাকলে সরাসরি ফরম খুলুন */
    if (typeof window.ahnmOpenVisitorGate === "function") {
      window.ahnmOpenVisitorGate();
      return;
    }
    var page = (location.pathname.split("/").pop() || "index.html");
    location.href = "index.html?identify=1&back=" + encodeURIComponent(page);
  }

  function closePrompt() {
    var m = document.getElementById("ahnmGuardPrompt");
    if (m) m.remove();
    document.body.style.overflow = "";
  }

  function showPrompt() {
    if (document.getElementById("ahnmGuardPrompt")) return;
    injectStyle();
    var wrap = document.createElement("div");
    wrap.className = "ahnmGuard";
    wrap.id = "ahnmGuardPrompt";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "ahnmGuardTitle");

    var box = document.createElement("div");
    box.className = "ahnmGuardBox";

    var icon = document.createElement("div");
    icon.className = "ahnmGuardIcon";
    icon.textContent = "🪪";

    var h = document.createElement("h3");
    h.id = "ahnmGuardTitle";
    h.textContent = "আগে পরিচয় দিন";

    var p = document.createElement("p");
    p.textContent = "শিক্ষার্থীর ব্যক্তিগত তথ্য (বেতন খাতা, ফলাফল) দেখতে আগে আপনার পরিচয় দিতে হবে।";

    var ok = document.createElement("button");
    ok.type = "button";
    ok.className = "ahnmGuardBtn";
    ok.textContent = "🪪 পরিচয় দিন";
    ok.addEventListener("click", function () { closePrompt(); goIdentify(); });

    var later = document.createElement("button");
    later.type = "button";
    later.className = "ahnmGuardBtn later";
    later.textContent = "এখন নয়";
    later.addEventListener("click", closePrompt);

    box.append(icon, h, p, ok, later);
    wrap.appendChild(box);
    wrap.addEventListener("click", function (e) { if (e.target === wrap) closePrompt(); });
    document.addEventListener("keydown", function esc(e) {
      if (e.key === "Escape") { closePrompt(); document.removeEventListener("keydown", esc); }
    });
    document.body.appendChild(wrap);
    document.body.style.overflow = "hidden";
    ok.focus();
  }

  /* পরিচয় থাকলে true; না থাকলে পপআপ দেখিয়ে false */
  function ensure() {
    if (hasIdentity()) return true;
    showPrompt();
    return false;
  }

  window.AhnmIdentity = { hasIdentity: hasIdentity, ensure: ensure, prompt: showPrompt };
})();