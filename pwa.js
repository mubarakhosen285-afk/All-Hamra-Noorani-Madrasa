/* =====================================================================
   আল হামরা মাদ্রাসা — PWA সহায়ক স্ক্রিপ্ট
   কাজ: Service Worker চালু করা, "অ্যাপ ইনস্টল করুন" বাটন, অফলাইন বার্তা,
        নতুন সংস্করণের বার্তা, (ঐচ্ছিক) Notification চালু করার বাটন।
   এই ফাইল Firebase Database বা লগইনের কোডে হাত দেয় না।
   ===================================================================== */
(function () {
  'use strict';

  var scriptSrc = (document.currentScript && document.currentScript.src) || location.href;
  var cfg = window.ALHAMRA_PWA || {};

  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  /* ---------- স্টাইল (সবুজ-সোনালি, বিদ্যমান ডিজাইনের সাথে মেলানো) ---------- */
  var css = [
    'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}',
    'body{-webkit-tap-highlight-color:rgba(27,94,66,.15)}',
    '@keyframes pwaBarIn{from{transform:translateY(24px);opacity:0}to{transform:translateY(0);opacity:1}}',
    '.pwaBar{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:2147483000;',
    'max-width:460px;margin:0 auto;background:linear-gradient(135deg,#0f3d2e,#1b6848);color:#fff;border:1.5px solid #c9a227;border-radius:18px;',
    'padding:12px 14px;box-shadow:0 14px 34px rgba(15,61,46,.4);font-family:"Hind Siliguri",system-ui,sans-serif;',
    'font-size:.98rem;line-height:1.45;display:flex;align-items:center;gap:8px;flex-wrap:nowrap;animation:pwaBarIn .35s ease}',
    '.pwaBar .pwaTxt{flex:1 1 auto;min-width:0;font-weight:600}',
    '.pwaBar button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:9px 15px;min-height:42px;cursor:pointer;white-space:nowrap;flex:0 0 auto}',
    '.pwaBar .pwaGo{background:linear-gradient(145deg,#f0d878,#c9a227);color:#0f3d2e;box-shadow:0 3px 10px rgba(201,162,39,.5)}',
    '.pwaBar .pwaNo{background:rgba(255,255,255,.12);color:#e7efe8;padding:9px 13px}',
    '.pwaStatus{position:fixed;top:max(6px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483001;',
    'display:flex;align-items:center;gap:7px;max-width:calc(100% - 24px);padding:6px 8px 6px 13px;border-radius:999px;',
    'font-family:"Hind Siliguri",system-ui,sans-serif;font-size:.86rem;font-weight:600;line-height:1.35;white-space:nowrap;',
    'box-shadow:0 8px 22px rgba(15,35,26,.28);border:1px solid rgba(255,255,255,.35)}',
    '.pwaStatus .pwaDot{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:#fff;opacity:.95}',
    '.pwaStatus .pwaStatusTxt{overflow:hidden;text-overflow:ellipsis}',
    '.pwaStatus .pwaStatusX{flex:0 0 auto;border:0;background:rgba(255,255,255,.18);color:#fff;width:22px;height:22px;',
    'border-radius:50%;font-size:.82rem;line-height:1;cursor:pointer;padding:0}',
    '.pwaStatus.off{background:rgba(148,52,38,.97);color:#fff}',
    '.pwaStatus.on{background:rgba(27,94,66,.97);color:#fff}'
  ].join('');
  var st = document.createElement('style');
  st.setAttribute('data-pwa', '1');
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- নিচের বার তৈরি (ইনস্টল / আপডেট / নোটিফিকেশন) ---------- */
  function showBar(id, text, goLabel, onGo, noLabel, onNo) {
    var old = document.getElementById(id);
    if (old) old.remove();
    var bar = document.createElement('div');
    bar.className = 'pwaBar';
    bar.id = id;
    bar.setAttribute('role', 'status');
    var t = document.createElement('div');
    t.className = 'pwaTxt';
    t.textContent = text;
    bar.appendChild(t);
    if (goLabel) {
      var go = document.createElement('button');
      go.type = 'button'; go.className = 'pwaGo'; go.textContent = goLabel;
      go.addEventListener('click', function () { onGo && onGo(bar); });
      bar.appendChild(go);
    }
    if (noLabel) {
      var no = document.createElement('button');
      no.type = 'button'; no.className = 'pwaNo'; no.textContent = noLabel;
      no.addEventListener('click', function () { bar.remove(); onNo && onNo(); });
      bar.appendChild(no);
    }
    document.body.appendChild(bar);
    return bar;
  }

  /* ---------- অফলাইন / অনলাইন বার্তা ---------- */
  var statusEl = null, statusTimer = null, statusDismissed = false;
  function showStatus(kind, text, autoHideMs) {
    if (kind === 'off') statusDismissed = false;
    if (kind !== 'off' && statusDismissed) return;
    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.className = 'pwaStatus';
      statusEl.setAttribute('role', 'status');
      var dot = document.createElement('span'); dot.className = 'pwaDot';
      var txt = document.createElement('span'); txt.className = 'pwaStatusTxt';
      var x = document.createElement('button'); x.type = 'button'; x.className = 'pwaStatusX';
      x.textContent = '\u00d7'; x.setAttribute('aria-label', 'বন্ধ করুন');
      x.addEventListener('click', function () {
        statusDismissed = true;
        if (statusEl) statusEl.style.display = 'none';
      });
      statusEl.appendChild(dot); statusEl.appendChild(txt); statusEl.appendChild(x);
      document.body.appendChild(statusEl);
    }
    clearTimeout(statusTimer);
    statusEl.className = 'pwaStatus ' + kind;
    var txtEl = statusEl.querySelector('.pwaStatusTxt');
    if (txtEl) txtEl.textContent = text;
    statusEl.style.display = 'flex';
    if (autoHideMs) statusTimer = setTimeout(function () { statusEl.style.display = 'none'; }, autoHideMs);
  }
  window.addEventListener('offline', function () {
    showStatus('off', 'ইন্টারনেট নেই');
  });
  window.addEventListener('online', function () {
    statusDismissed = false;
    showStatus('on', 'ইন্টারনেট ফিরে এসেছে', 2500);
  });
  function initialStatus() { if (navigator.onLine === false) window.dispatchEvent(new Event('offline')); }
  if (document.body) initialStatus(); else document.addEventListener('DOMContentLoaded', initialStatus);

  /* ---------- অ্যাপ ইনস্টল ---------- */
  var deferredPrompt = null;
  var DISMISS_KEY = 'alhamra_install_dismissed_at';
  function recentlyDismissed() {
    var t = parseInt(safeGet(DISMISS_KEY) || '0', 10);
    return t && (Date.now() - t) < 7 * 24 * 3600 * 1000;
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    if (isStandalone || recentlyDismissed()) return;
    showBar('pwaInstallBar', '📲 "মাদ্রাসার" অ্যাপটি মোবাইলে ইনস্টল করুন', 'ইনস্টল করুন', function (bar) {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () { deferredPrompt = null; bar.remove(); });
    }, 'পরে', function () { safeSet(DISMISS_KEY, String(Date.now())); });
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    var b = document.getElementById('pwaInstallBar');
    if (b) b.remove();
  });
  /* কোনো জায়গা থেকে নিজের বাটনে ইনস্টল চালু করতে: window.alHamraInstall() */
  window.alHamraInstall = function () {
    if (deferredPrompt) { deferredPrompt.prompt(); return true; }
    return false;
  };

  /* iPhone (Safari) এ install prompt নেই — একবার নিয়ম দেখাও */
  var ua = navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua);
  if (isIOS && !isStandalone && !recentlyDismissed()) {
    window.addEventListener('load', function () {
      showBar('pwaIosBar', 'ইনস্টল করতে Safari-র শেয়ার বাটন চাপুন, তারপর "Add to Home Screen" বেছে নিন।', null, null, 'ঠিক আছে',
        function () { safeSet(DISMISS_KEY, String(Date.now())); });
    });
  }

  /* ---------- Service Worker ---------- */
  var swReg = null;
  var canSW = 'serviceWorker' in navigator &&
    (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');

  if (canSW) {
    var reloading = false;
    /* B5: প্রথমবার ঢোকার সময় (আগে কোনো controller ছিল না) অকারণে পেজ রিলোড নয়।
       শুধু ব্যবহারকারী 'আপডেট করুন' চাপলে (আগে থেকেই controller ছিল) রিলোড হবে। */
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; }
      if (reloading) return;
      reloading = true;
      location.reload();
    });

    window.addEventListener('load', function () {
      var swUrl = new URL('service-worker.js', scriptSrc).href;
      navigator.serviceWorker.register(swUrl).then(function (reg) {
        swReg = reg;
        function promptUpdate(worker) {
          showBar('pwaUpdateBar', '🔄 অ্যাপের নতুন সংস্করণ এসেছে।', 'আপডেট করুন', function () {
            worker.postMessage({ type: 'SKIP_WAITING' });
          }, 'পরে');
        }
        if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', function () {
            if (w.state === 'installed' && navigator.serviceWorker.controller) promptUpdate(w);
          });
        });
        /* অ্যাপ খোলা থাকলে মাঝে মাঝে নতুন সংস্করণ খোঁজা */
        setInterval(function () { reg.update().catch(function () {}); }, 60 * 60 * 1000);
        setupNotifications();
      }).catch(function (err) {
        console.warn('Service Worker চালু হয়নি:', err);
      });
    });
  }

  /* ---------- Notification (ডিফল্টে বন্ধ — pwa-config.js এ চালু করতে হয়) ---------- */
  function setupNotifications() {
    if (!cfg.ENABLE_NOTIFICATIONS || !cfg.VAPID_KEY) return;
    if (!('Notification' in window) || !('PushManager' in window)) return;
    if (Notification.permission === 'granted') { enableNotifications(true); return; }
    if (Notification.permission === 'denied') return;
    if (safeGet('alhamra_notif_dismissed') === 'yes') return;
    showBar('pwaNotifBar', '🔔 মাদ্রাসার নোটিশ ও পরীক্ষার খবর নোটিফিকেশনে পেতে চান?', 'চালু করুন', function (bar) {
      enableNotifications(false).then(function () { bar.remove(); });
    }, 'পরে', function () { safeSet('alhamra_notif_dismissed', 'yes'); });
  }

  function enableNotifications(silent) {
    var v = cfg.FIREBASE_SDK_VERSION;
    var base = 'https://www.gstatic.com/firebasejs/' + v + '/';
    var permissionStep = silent ? Promise.resolve('granted') : Notification.requestPermission();
    return permissionStep.then(function (p) {
      if (p !== 'granted') return null;
      return Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-messaging.js')]).then(function (m) {
        var app = m[0].initializeApp(cfg.FIREBASE_CONFIG, 'alhamra-messaging');
        var messaging = m[1].getMessaging(app);
        return m[1].getToken(messaging, { vapidKey: cfg.VAPID_KEY, serviceWorkerRegistration: swReg }).then(function (token) {
          window.dispatchEvent(new CustomEvent('alhamra:fcm-token', { detail: { token: token } }));
          m[1].onMessage(messaging, function (payload) {
            var n = (payload && payload.notification) || {};
            showBar('pwaMsgBar', (n.title ? n.title + ' — ' : '') + (n.body || ''), null, null, 'বন্ধ করুন');
          });
          return token;
        });
      });
    }).catch(function (err) { console.warn('Notification চালু করা যায়নি:', err); });
  }
  window.alHamraEnableNotifications = function () { return enableNotifications(false); };

  /* ---------- ফিরে এলে রিলোড-ঝলক ছাড়া আগের জায়গায় (সব পেজে) ---------- */
  try {
    var sKey = 'alhamra_scroll_v1:' + location.pathname;
    var savePos = function () { try { sessionStorage.setItem(sKey, String(Math.round(window.pageYOffset || 0))); } catch (e) {} };
    var sTimer = null;
    window.addEventListener('scroll', function () { if (sTimer) return; sTimer = setTimeout(function () { sTimer = null; savePos(); }, 150); }, { passive: true });
    window.addEventListener('pagehide', savePos);
    function restorePos() {
      var y = 0; try { y = parseInt(sessionStorage.getItem(sKey) || '0', 10) || 0; } catch (e) {}
      if (y > 0) { try { window.scrollTo(0, y); } catch (e) {} }
    }
    var navType = null;
    try { navType = (performance.getEntriesByType('navigation')[0] || {}).type; } catch (e) {}
    if (navType === 'back_forward') { restorePos(); window.addEventListener('load', restorePos); }
    window.addEventListener('pageshow', function (e) { if (e.persisted) restorePos(); });
  } catch (e) {}

  /* ---------- নিচের মেনুর পেজগুলো আগে থেকে ক্যাশে (ট্যাপ করলেই সঙ্গে সঙ্গে খোলে) ---------- */
  function prefetchNav() {
    if (!navigator.onLine || navigator.connection && navigator.connection.saveData) return;
    var seen = {};
    document.querySelectorAll('.bnav a[href]').forEach(function (a) {
      var u = a.getAttribute('href');
      if (!u || seen[u] || /^https?:\/\//i.test(u)) return;
      seen[u] = 1;
      fetch(u, { credentials: 'same-origin' }).catch(function () {});
    });
  }
  if (window.requestIdleCallback) window.requestIdleCallback(prefetchNav, { timeout: 4000 });
  else setTimeout(prefetchNav, 2500);
})();
