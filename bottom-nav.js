/* bottom-nav.js — মোবাইলের নিচের মেনু: হোম • ফলাফল • আপনার পরিচয় • হাজিরা খাতা
   স্টাইল theme.css-এ আছে। মেনুর নাম ও কাজ আগের মতোই; শুধু 'আপনার পরিচয়' এখন identity.html খোলে। */
(function () {
  'use strict';
  if (document.querySelector('.bnav')) return;

  var page = (location.pathname.split('/').pop() || 'index.html');
  var ICONS = {
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/></svg>',
    result: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10"/><path d="M12 20V4"/><path d="M19 20v-7"/><path d="M3 20h18"/></svg>',
    identity: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4"/><path d="M14.5 10h4"/><path d="M14.5 14h3"/></svg>',
    hajira: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="2.5"/><path d="M8 3v3"/><path d="M16 3v3"/><path d="M8 12l2.6 2.6L16 9.5"/></svg>'
  };
  var identityPages = /^(identity|fee|payment|student-details)\.html$/;
  var items = [
    { icon: 'home', label: 'হোম', href: 'index.html', on: page === 'index.html' || page === '' },
    { icon: 'result', label: 'ফলাফল', href: 'results.html', on: page === 'results.html' },
    { icon: 'identity', label: 'আপনার পরিচয়', href: 'identity.html', on: page === 'identity.html' || identityPages.test(page) },
    { icon: 'hajira', label: 'হাজিরা খাতা', href: 'hajira.html', on: page === 'hajira.html' }
  ];

  var nav = document.createElement('nav');
  nav.className = 'bnav';
  nav.id = 'bnav';
  nav.setAttribute('aria-label', 'নিচের মেনু');
  items.forEach(function (it) {
    var a = document.createElement('a');
    a.href = it.href;
    if (it.on) { a.className = 'on'; a.setAttribute('aria-current', 'page'); }
    a.innerHTML = ICONS[it.icon] + '<span>' + it.label + '</span>';
    nav.appendChild(a);
  });

  function add() {
    document.body.appendChild(nav);
    document.body.classList.add('has-bnav');
    /* বাস্তব উচ্চতা মেপে নিচের বার ও ভাসমান বাটনের জায়গা ঠিক করা */
    function fit() {
      var shown = getComputedStyle(nav).display !== 'none';
      var h = shown ? Math.ceil(nav.getBoundingClientRect().height) : 0;
      var inset = 0;
      document.documentElement.style.setProperty('--bnav-h', Math.max(0, h - inset) + 'px');
      document.body.classList.toggle('has-bnav', shown);
    }
    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
