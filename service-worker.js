/* =====================================================================
   আল হামরা মাদ্রাসা — Service Worker
   - GitHub Pages সাবফোল্ডারে চলার জন্য সব পথ আপেক্ষিক (relative)।
   - Firebase Database / শিক্ষার্থীর তথ্য / বেতন কখনোই ক্যাশ করা হয় না
     (Firebase এর অনুরোধ এই ফাইল স্পর্শই করে না)।
   - শুধু অ্যাপের কাঠামো (HTML, CSS, লোগো, আইকন, ফন্ট, Firebase SDK কোড) ক্যাশ হয়।
   - নতুন সংস্করণ দিলে নিচের VERSION বদলান।
   ===================================================================== */
const VERSION = 'v2.7.41'; // v2.7.41: পরিচয় অমিলে ভুল শিক্ষার্থী নয়, নাম মিলিয়ে যাচাই/হালনাগাদ // v2.7.40: মাসের সব তারিখ সিরিয়ালে, শুক্রবার নিজে থেকে বন্ধ নয়, control fail-closed // v2.7.39: ছুটি আলাদা তালিকা নয়, হাজিরার তারিখ-ক্রমে এক তালিকা // v2.7.38: মোবাইল মেনু scroll, ছুটির তালিকা পরিষ্কার তারিখসহ // v2.7.37: শুভেচ্ছা বেশি সময়, সেকেন্ড সেটিং, সুন্দর কার্ড, বেশি আতশবাজি // v2.7.36: বিশেষ শুভেচ্ছা কার্ড + আতশবাজি (হোম পেজ) // v2.7.35: হাজিরা/ছুটি মোবাইল/PC একই (ঢাকার তারিখ, পেজ/JS নেটওয়ার্ক-আগে) // v2.7.34: নিরাপত্তা ঠিক (বাতিল এক update, XSS যাচাই) // v2.7.33: বইয়ের তৈরি ৩০ প্রশ্ন পাবলিকেই, নাম লিখলেই পরীক্ষা // v2.7.31: অনলাইন অনুশীলনী পরীক্ষা (প্রথমে লুকানো) // v2.7.24: শিরোনাম লেবেল ঠিক, রুটিন বাটনে লাইভ কাউন্টডাউন, সেরা ছাত্রের নতুন ডিজাইন // v2.7.23: অভিভাবক সুবিধা ধাপ ১ — কাউন্টডাউন ও সেরা ছাত্র (চালু করলেই দেখাবে) // v2.7.22: চ্যাট উত্তরে বাটন না এলে বিষয় অনুযায়ী বাটন // v2.7.21: চ্যাটে চেনা প্রশ্নের সরাসরি উত্তর // v2.7.20: বিশেষ বার্তা ছোট ঝলমলে ব্যানার // v2.7.19: মেনুতে সিলেবাস, বিস্তারিতে পরামর্শ আগে, ফলাফল একটা খুললে বাকি বন্ধ // v2.7.18: মোবাইলে বিশেষ বার্তার বাক্স ছোট // v2.7.17: বিশেষ বার্তার নতুন ডিজাইন // v2.7.16: প্রতিটি পেজে বিশেষ বার্তা // v2.7.15: সিলেবাস লোকালে সেভ, অফলাইনে দেখা যায় // v2.7.14: শ্রেণির বাটন ছোট, এক লাইনে
// আগের সংস্করণ: v2.7.13 // v2.7.13: পরীক্ষা অনুযায়ী আলাদা প্রকাশ
// আগের সংস্করণ: v2.7.12 // v2.7.12: বিষয় বাটন ও আলাদা subject.html পেজ
// আগের সংস্করণ: v2.7.11 // v2.7.11: সিলেবাস নতুন ডিজাইন
// আগের সংস্করণ: v2.7.10 // v2.7.10: সিলেবাস কার্ডে পুরোনো পপআপ বন্ধ
// আগের সংস্করণ: v2.7.9 // v2.7.9: শ্রেণি অনুযায়ী সিলেবাস পেজ
// আগের সংস্করণ: v2.7.8 // v2.7.8: Control Center ধাপ ২গ + সাম্প্রতিক কার্যকলাপ/সাময়িক ব্লক
// আগের সংস্করণ: v2.7.7 // v2.7.7: Control Center ধাপ ২খ (পরিচয়/হাজিরা/বেতন/বিস্তারিত পেজ)
// আগের সংস্করণ: v2.7.6 // v2.7.6: AI চ্যাট নিজের ব্রাউজারে নিরাপদ সংরক্ষণ
// আগের সংস্করণ: v2.7.5 // v2.7.5: Control Center ধাপ ২ক (ফলাফল/রুটিন/সিলেবাস/AI চ্যাট পেজ)
// আগের সংস্করণ: v2.7.4 // v2.7.4: বন্ধ অংশে ক্লিক করলেই বার্তা (শ্রেণির কার্ডের মতো)
// আগের সংস্করণ: v2.7.3 // v2.7.3: বন্ধ-বার্তা বারবার তৈরি হওয়ার বাগ ঠিক
// আগের সংস্করণ: v2.7.2 // v2.7.2: Control Center ধাপ ১খ (হোম পেজের অংশ)
// আগের সংস্করণ: v2.7.1 // v2.7.1: Control Center ধাপ ১ক (শ্রেণির কার্ড/পেজ নিয়ন্ত্রণ)
// আগের সংস্করণ: v2.7.0 // v2.7.0: অনলাইন ভর্তি আবেদন পেজ (apply.html); v2.6.5: হোম পেজ ওভারল্যাপ ঠিক, শিক্ষার্থী তালিকার নতুন ডিজাইন; v2.6.4: অভিভাবকের একাধিক সন্তান যুক্ত করা; v2.6.3: হাজিরা পেজে শ্রেণীভিত্তিক ছুটি; v2.6.2: শেয়ার বাটন মোবাইলে পৌঁছানো; v2.6.1: মেনুতে শেয়ার বাটন; v2.6.0: নিরাপত্তা আপডেট — ছাত্র তালিকা Worker থেকে, ব্যক্তিগত তথ্য ক্যাশে নয়; v2.5.0: Firebase SDK ও ফন্ট এখন লোকাল (firebase-bundle.js) — অফলাইনেও অ্যাপ খোলে; v2.4.0: ছোট অফলাইন পিল, হিরো রুটিন/শিক্ষার্থী কার্ড/ফুটার ঠিক করা, নোটিস ও ডেটা ৬ সেকেন্ড টাইমআউট; v2.3.0: পেজ/অ্যাসেট এখন ক্যাশ-আগে (stale-while-revalidate) — পেজ বদলে ফিরলে সঙ্গে সঙ্গে দেখায়, রিলোড/সাদা স্ক্রিন হয় না; পেছনে নতুন কপি আপডেট হয়। v2.2.0: ধীর নেটওয়ার্কে পেজ/JS টাইমআউট ২০ সেকেন্ড (আগে ৫–৬ সেকেন্ডে মডিউল ব্যর্থ হয়ে লোডিংয়ে আটকে যেত); v2.1.0: student-details.html নতুন পেজ + routine.html মূল (প্রথম) ডিজাইনে ফেরত; v2.0.0: নতুন ডিজাইন — identity/fee/payment পেজ, Kalpurush ফন্ট; CSS/JS এখন নেটওয়ার্ক-আগে (পুরোনো ক্যাশে ডিজাইন ভাঙা বন্ধ)
const SHELL_CACHE = 'alhamra-shell-' + VERSION;
const RUNTIME_CACHE = 'alhamra-runtime-' + VERSION;

const SHELL_FILES = [
  './',
  'index.html',
  'class-c0.html',
  'class-c1.html',
  'class-c2.html',
  'class-c3.html',
  'identity.html',
  'student-details.html',
  'fee.html',
  'payment.html',
  'apply.html',
  'results.html',
  'silebas.html',
  'diary.html',
  'leave.html',
  'practice.html',
  'subject.html',
  'offline.html',
  'style.css',
  'theme.css',
  'class-page.css',
  'class-page.js',
  'app-core.js',
  'firebase-bundle.js',
  'pdf-help.js',
  'fonts/Kalpurush.woff2',
  'design-upgrade.css',
  'madrasa.jpeg',
  'manifest.json',
  'pwa.js',
  'exam-routine.js',
  'routine.html',
  'chat.html',
  'chat-config.js',
  'mobile-fit.css',
  'site-extras.js',
  'control-center.js',
  'greeting.js',
  'identity-guard.js',
  'nav-restore.js',
  'bottom-nav.js',
  'hajira.html',
  'pwa-config.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-192.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png'
];

/* শুধু এই বাইরের হোস্টগুলো ক্যাশ হবে — এগুলো পাবলিক স্ট্যাটিক ফাইল */
function isCacheableCrossOrigin(url) {
  if (url.hostname === 'fonts.googleapis.com') return true;
  if (url.hostname === 'fonts.gstatic.com') return true;
  if (url.hostname === 'www.gstatic.com' && url.pathname.indexOf('/firebasejs/') === 0) return true;
  return false;
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      /* একটি ফাইল না পেলেও বাকিগুলো সংরক্ষিত হবে */
      return Promise.allSettled(SHELL_FILES.map(function (f) {
        return cache.add(new Request(f, { cache: 'reload' }));
      }));
    })
  );
  /* skipWaiting এখানে নয়: ব্যবহারকারী "আপডেট করুন" চাপলে pwa.js বার্তা পাঠাবে */
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('alhamra-') === 0 && k !== SHELL_CACHE && k !== RUNTIME_CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function okToStore(res) {
  return res && (res.ok || res.type === 'opaque');
}

/* নেটওয়ার্ক আগে, না পেলে ক্যাশ, তাও না পেলে offline পেজ */
function networkFirstPage(request) {
  var timeout = new Promise(function (_, reject) { setTimeout(reject, 4000); });
  return Promise.race([fetch(request), timeout]).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(SHELL_CACHE).then(function (c) { c.put(request, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(request, { ignoreSearch: true }).then(function (hit) {
      return hit || caches.match('offline.html');
    });
  });
}

function networkFirstAsset(request) {
  var timeout = new Promise(function (_, reject) { setTimeout(reject, 4000); });
  return Promise.race([fetch(request), timeout]).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(SHELL_CACHE).then(function (c) { c.put(request, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(request).then(function (hit) {
      return hit || caches.match(request, { ignoreSearch: true });
    }).then(function (hit) { return hit || Response.error(); });
  });
}

/* ক্যাশ থেকে দ্রুত দেখাও, পেছনে নতুনটা এনে রাখো */
function staleWhileRevalidate(request, cacheName) {
  return caches.open(cacheName).then(function (cache) {
    return cache.match(request).then(function (hit) {
      var fetching = fetch(request).then(function (res) {
        if (okToStore(res)) cache.put(request, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || fetching;
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') {
      /* নেটওয়ার্ক-আগে (৪ সেকেন্ড): অনলাইনে পুরোনো পেজ দেখাবে না —
         মোবাইলে নতুন, PC-তে পুরোনো দেখানোর অমিল বন্ধ। অফলাইনে ক্যাশ। */
      event.respondWith(
        networkFirstPage(request)
          .then(function (res) { return res || caches.match('offline.html'); })
      );
      return;
    }
    /* সার্ভিস ওয়ার্কার ফাইল নিজে কখনো ক্যাশ নয় */
    if (url.pathname.endsWith('/service-worker.js')) return;
    /* CSS/JS/JSON/HTML — নেটওয়ার্ক-আগে (৪ সেকেন্ড), না পেলে ক্যাশ;
       Firebase ডেটা ক্যাশ হয় না */
    if (/\.(css|js|json|html)$/i.test(url.pathname)) {
      event.respondWith(networkFirstAsset(request));
      return;
    }
    event.respondWith(
      staleWhileRevalidate(request, SHELL_CACHE).then(function (res) {
        return res || fetch(request);
      })
    );
    return;
  }

  if (isCacheableCrossOrigin(url)) {
    event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE));
    return;
  }

  /* বাকি সব (Firebase Database, Auth, Storage ইত্যাদি) — সরাসরি নেটওয়ার্কে, ক্যাশ ছাড়া */
});

/* ---------- Push Notification (ভবিষ্যতের জন্য প্রস্তুত) ---------- */
self.addEventListener('push', function (event) {
  var payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch (e) { payload = { notification: { body: event.data ? event.data.text() : '' } }; }

  var n = payload.notification || {};
  var d = payload.data || {};
  var title = n.title || d.title || 'আল হামরা মাদ্রাসা';
  var link = d.url || (payload.fcmOptions && payload.fcmOptions.link) || (n.click_action) || './';

  event.waitUntil(self.registration.showNotification(title, {
    body: n.body || d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    lang: 'bn',
    tag: d.tag || undefined,
    data: { url: link }
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var targetUrl = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope);
  var target = (targetUrl.protocol === 'https:' || targetUrl.protocol === 'http:') ? targetUrl.href : self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url === target && 'focus' in list[i]) return list[i].focus();
      }
      return self.clients.openWindow(target);
    })
  );
});