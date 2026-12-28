/* Richa Cats Hotel — anonymous website statistics (v6)
 * Used by index.html and register.html only (never by Admin.html).
 * Sends: page views and button clicks, a random visitor id / visit id, where the visit came from (grouped), and device type (grouped).
 * Never sends: names, phones, form text, photos, full URLs or query strings, IP or the raw browser string.
 * Counts only on the real website hosts, so previews, localhost and tests are not counted.
 * Anything going wrong here is swallowed: booking must always keep working.
 */
(function () {
  'use strict';
  if (window.RichaStats) return;                       // loaded twice -> keep the first one
  var HOSTS = ['www.richacat.com', 'richacat.com', 'richaravii.github.io'];
  var TEST = window.__RICHA_TRACK_TEST__ === true;     // only the local test harness sets this
  var API = window.RICHA_API || '';
  var off = !API || (!TEST && (HOSTS.indexOf(location.hostname) < 0 || navigator.webdriver));
  var noop = { meta: function () { return null; }, track: function () {} };
  if (off) { window.RichaStats = noop; return; }

  var SESSION_MIN = 30;
  var page = document.documentElement.getAttribute('data-page') === 'register' ? 'register' : 'home';

  function rid(n) {
    var a = 'abcdefghijklmnopqrstuvwxyz0123456789', s = '';
    try { var b = new Uint8Array(n); crypto.getRandomValues(b); for (var i = 0; i < n; i++) s += a[b[i] % 36]; return s; }
    catch (e) { for (var j = 0; j < n; j++) s += a[Math.floor(Math.random() * 36)]; return s; }
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  function sourceGroup() {
    var q = '';
    try { q = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase(); } catch (e) { /* old browser */ }
    var map = { facebook: 'facebook', fb: 'facebook', instagram: 'instagram', ig: 'instagram', line: 'line', google: 'google' };
    if (map[q]) return map[q];
    var host = '';
    try { host = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; } catch (e) { host = ''; }
    if (!host || HOSTS.indexOf(host) >= 0 || host === location.hostname) return q ? 'other' : 'direct';
    if (/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/.test(host)) return 'facebook';
    if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
    if (/(^|\.)(line\.me|lin\.ee)$/.test(host)) return 'line';
    if (/(^|\.)google\./.test(host)) return 'google';
    return 'other';
  }
  function deviceGroup() {
    var ua = navigator.userAgent || '';
    if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
    if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'mobile';
    if (!ua) return 'unknown';
    return 'desktop';
  }
  // visitor id: one per browser. visit (session): shared by both pages and tabs, new after 30 minutes without activity.
  function visitor() { var v = store('rc_vid'); if (!/^[a-z0-9]{24}$/.test(v || '')) { v = rid(24); store('rc_vid', v); } return v; }
  function session() {
    var s = null;
    try { s = JSON.parse(store('rc_ses') || 'null'); } catch (e) { s = null; }
    var now = Date.now();
    if (!s || !/^[a-z0-9]{24}$/.test(s.id || '') || now - Number(s.t || 0) > SESSION_MIN * 60000) s = { id: rid(24), src: sourceGroup() };
    s.t = now;
    store('rc_ses', JSON.stringify(s));
    return s;
  }
  function meta() {
    var s = session();
    return { visitor_id: visitor(), session_id: s.id, source_group: s.src, device_group: deviceGroup() };
  }
  function send(events, leaving) {
    try {
      var m = meta();
      var body = JSON.stringify({ action: 'track', visitor_id: m.visitor_id, session_id: m.session_id, source_group: m.source_group, device_group: m.device_group, events: events });
      if (leaving && navigator.sendBeacon && navigator.sendBeacon(API, new Blob([body], { type: 'text/plain;charset=utf-8' }))) return;
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* never block the page */ }
  }
  function track(event, placement, leaving) {
    send([{ event: event, page: page, placement: placement || '', event_id: rid(20) }], leaving);
  }

  // one page view per load, once the page is actually visible (a background tab counts when it is first shown)
  var viewed = false;
  function view() { if (viewed || document.visibilityState === 'hidden') return; viewed = true; track('page_view', ''); }
  if (document.visibilityState === 'visible') view();
  else document.addEventListener('visibilitychange', view);

  // clicks: any element with data-ev="book_click|quick_book_click|line_click|phone_click|map_click" and data-pl="hero|room|footer|sticky|…"
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-ev]') : null;
    if (!el) return;
    var ev = el.getAttribute('data-ev');
    var leaving = /^(line|phone|map)_click$/.test(ev) || (el.tagName === 'A' && el.target !== '_blank');
    track(ev, el.getAttribute('data-pl') || '', leaving);      // never waits: LINE / maps / phone open straight away
  }, true);

  window.RichaStats = { meta: meta, track: track };
})();
