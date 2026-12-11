/* pdf-help.js — M9: PDF/প্রিন্ট কাজ না করলে Chrome-এ খোলার নির্দেশনা
   ব্যবহার: window.ahnmPrint()  — প্রিন্ট ডায়ালগ খোলে, আর নিচে সহজ নির্দেশনা দেখায়। */
(function () {
  "use strict";
  var ua = navigator.userAgent || "";
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Messenger|MiuiBrowser|UCBrowser|; wv\)|WebView|Snapchat|TikTok|Telegram/i.test(ua);
  var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  var noPrint = typeof window.print !== "function";

  function box() {
    var b = document.getElementById("ahnmPdfHelp");
    if (b) return b;
    b = document.createElement("div");
    b.id = "ahnmPdfHelp"; b.setAttribute("role", "status");
    b.style.cssText = "margin:12px auto;max-width:720px;padding:14px;border-radius:14px;background:#fff4d6;border:1px solid #ecd98e;color:#4a3a08;font-size:16px;line-height:1.8";
    b.className = "no-print";
    var anchor = document.querySelector("[data-pdf-anchor]") || document.querySelector("main") || document.body;
    anchor.parentNode.insertBefore(b, anchor);
    return b;
  }

  function copyLink(btn) {
    var url = location.href;
    function done(ok) { btn.textContent = ok ? "✅ লিংক কপি হয়েছে" : "লিংক কপি করা যায়নি"; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
    else {
      try { var t = document.createElement("textarea"); t.value = url; document.body.appendChild(t); t.select(); done(document.execCommand("copy")); t.remove(); } catch (e) { done(false); }
    }
  }

  function showHelp(strong) {
    var b = box();
    b.innerHTML = "";
    var p = document.createElement("p");
    p.style.margin = "0 0 8px";
    p.innerHTML = (strong ? "⚠️ <b>এই ব্রাউজারে PDF/প্রিন্ট কাজ নাও করতে পারে।</b><br>" : "ℹ️ <b>PDF না এলে:</b><br>") +
      "১) নিচের বাটনে লিংক কপি করুন।<br>২) <b>Chrome</b> ব্রাউজার খুলে লিংকটি পেস্ট করে খুলুন।<br>৩) সেখানে আবার <b>PDF</b> বাটনে চাপ দিন (প্রিন্টে “Save as PDF” বেছে নিন)।";
    b.appendChild(p);
    var btn = document.createElement("button");
    btn.type = "button"; btn.textContent = "📋 লিংক কপি করুন";
    btn.style.cssText = "min-height:48px;padding:8px 16px;border-radius:12px;border:2px solid #1b5e42;background:#fff;color:#0f3d2e;font-weight:700;font-size:16px;cursor:pointer";
    btn.addEventListener("click", function () { copyLink(btn); });
    b.appendChild(btn);
  }

  window.ahnmPrint = function () {
    if (noPrint || inApp || standalone) showHelp(true);
    else showHelp(false);
    try { window.print(); } catch (e) { showHelp(true); }
  };
  var st = document.createElement("style");
  st.textContent = "@media print{#ahnmPdfHelp{display:none!important}}";
  document.head.appendChild(st);
})();
