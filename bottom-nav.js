/* bottom-nav.js — শুধু মোবাইলের জন্য নিচের নেভিগেশন বার (হোম, ফলাফল, আপনার পরিচয়, হাজিরা খাতা) */
(function () {
  'use strict';
  var page = (location.pathname.split('/').pop() || 'index.html');
  var st = document.createElement('style');
  st.textContent =
    '.bnav{display:none}' +
    '@media(max-width:768px){' +
    '.bnav{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:1000;background:#fff;border-top:2px solid #c9a227;box-shadow:0 -4px 16px rgba(15,61,46,.14);padding:4px 4px calc(4px + env(safe-area-inset-bottom));font-family:"Hind Siliguri",sans-serif}' +
    '.bnav a{flex:1;display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 2px;color:#657067;text-decoration:none;font-size:.62rem;font-weight:600;line-height:1.2;border-radius:10px;-webkit-tap-highlight-color:transparent}' +
    '.bnav a .bi{font-size:1.02rem;line-height:1.2}' +
    '.bnav a.on{color:#0f3d2e;background:#e7efe8}' +
    'body{padding-bottom:calc(52px + env(safe-area-inset-bottom)) !important}' +
    '.fabWrap{bottom:66px !important}' +
    '}' +
    '@media print{.bnav{display:none !important}}';
  document.head.appendChild(st);

  function onIdentity() { return page === 'index.html' || page === ''; }
  var items = [
    { id: 'home', icon: '🏠', label: 'হোম', href: 'index.html', on: onIdentity() },
    { id: 'result', icon: '📊', label: 'ফলাফল', href: 'results.html', on: page === 'results.html' },
    { id: 'identity', icon: '🪪', label: 'আপনার পরিচয়', href: 'index.html?nav=identity', on: false },
    { id: 'hajira', icon: '📝', label: 'হাজিরা খাতা', href: 'hajira.html', on: page === 'hajira.html' }
  ];
  var nav = document.createElement('nav');
  nav.className = 'bnav';
  nav.setAttribute('aria-label', 'নিচের মেনু');
  items.forEach(function (it) {
    var a = document.createElement('a');
    a.href = it.href;
    if (it.on) a.className = 'on';
    a.innerHTML = '<span class="bi">' + it.icon + '</span><span>' + it.label + '</span>';
    if (it.id === 'identity' && onIdentity()) {
      a.addEventListener('click', function (e) {
        var l = document.getElementById('visitorIdentityLink');
        if (l) { e.preventDefault(); l.click(); }
      });
    }
    nav.appendChild(a);
  });
  function add() { document.body.appendChild(nav); }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);

  /* অন্য পেজ থেকে "আপনার পরিচয়" চাপলে হোমে এসে পপআপ খোলা */
  if (onIdentity() && /[?&]nav=identity/.test(location.search)) {
    var tries = 0;
    var t = setInterval(function () {
      var l = document.getElementById('visitorIdentityLink');
      var gate = document.querySelector('.hidden');
      tries++;
      if (l && document.readyState === 'complete' && tries > 3) { clearInterval(t); l.click(); }
      if (tries > 40) clearInterval(t);
    }, 200);
  }
})();
