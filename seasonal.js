/* Pacecraft Runner seasonal weather effect (snow / rain / leaves).
 * Light canvas overlay: pointer-events none, paused when the tab is hidden,
 * off for prefers-reduced-motion, and can be turned off by the visitor.
 * Preview another season with ?season=snow|rain|leaves|off. */
(function () {
  'use strict';
  var KEY = 'pcSeasonalEffect';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var param = (location.search.match(/[?&]season=(snow|rain|leaves|off)/) || [])[1];

  function seasonNow() {
    // Month in Korea (UTC+9), so the season follows Korean time for every visitor.
    var m = new Date(Date.now() + 9 * 3600 * 1000).getUTCMonth() + 1;
    if (m === 12 || m <= 2) return 'snow';
    if (m >= 9 && m <= 11) return 'leaves';
    return 'rain';
  }
  var kind = param || seasonNow();
  var LABEL = { snow: '❄️ 눈', rain: '🌧️ 비', leaves: '🍂 낙엽' };

  var canvas, ctx, parts = [], raf = 0, last = 0, W = 0, H = 0, dpr = 1, running = false;

  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function enabled() {
    if (kind === 'off') return false;
    if (param) return true;
    var s = stored();
    if (s === 'off') return false;
    if (s === 'on') return true;
    return !(reduce && reduce.matches);
  }

  function count() {
    var base = Math.round((W * H) / 26000);
    var cap = kind === 'rain' ? 70 : kind === 'leaves' ? 18 : 55;
    return Math.max(8, Math.min(cap, base));
  }
  function make(initial) {
    var p = { x: Math.random() * W, y: initial ? Math.random() * H : -20 - Math.random() * 60 };
    if (kind === 'snow') {
      p.r = 1.2 + Math.random() * 2.6; p.vy = 18 + p.r * 9; p.vx = -6 + Math.random() * 12;
      p.sw = Math.random() * Math.PI * 2; p.a = 0.35 + Math.random() * 0.45;
    } else if (kind === 'rain') {
      p.len = 10 + Math.random() * 12; p.vy = 420 + Math.random() * 260; p.vx = -40; p.a = 0.18 + Math.random() * 0.22;
    } else {
      p.s = 7 + Math.random() * 7; p.vy = 30 + Math.random() * 28; p.vx = -10 + Math.random() * 20;
      p.rot = Math.random() * Math.PI * 2; p.vr = -1.2 + Math.random() * 2.4; p.sw = Math.random() * Math.PI * 2;
      p.c = ['#d97706', '#b45309', '#ea580c', '#a16207', '#c2410c'][Math.floor(Math.random() * 5)]; p.a = 0.55 + Math.random() * 0.3;
    }
    return p;
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = count();
    while (parts.length < n) parts.push(make(true));
    parts.length = n;
  }
  function dark() { return document.documentElement.classList.contains('dark') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches && !document.documentElement.classList.length); }
  function leaf(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
    ctx.beginPath(); ctx.moveTo(0, -p.s / 2);
    ctx.quadraticCurveTo(p.s / 2, 0, 0, p.s / 2); ctx.quadraticCurveTo(-p.s / 2, 0, 0, -p.s / 2); ctx.fill();
    ctx.restore();
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    ctx.clearRect(0, 0, W, H);
    var isDark = dark();
    if (kind === 'snow') ctx.fillStyle = isDark ? '#ffffff' : '#94a3b8';
    if (kind === 'rain') { ctx.strokeStyle = isDark ? '#cbd5e1' : '#64748b'; ctx.lineWidth = 1; }
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (kind === 'snow') {
        p.sw += dt * 1.3; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.sw) * 12) * dt;
        ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'rain') {
        p.y += p.vy * dt; p.x += p.vx * dt;
        ctx.globalAlpha = p.a; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * 0.02, p.y + p.len); ctx.stroke();
      } else {
        p.sw += dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.sw) * 25) * dt; p.rot += p.vr * dt; leaf(p);
      }
      if (p.y > H + 30 || p.x < -40 || p.x > W + 40) parts[i] = make(false);
    }
    ctx.globalAlpha = 1;
  }
  function start() {
    if (running || !enabled()) return;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'pc-season-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:35';
      document.body.appendChild(canvas);
      ctx = canvas.getContext && canvas.getContext('2d');
      if (!ctx) { canvas.remove(); canvas = null; return; }
      window.addEventListener('resize', resize, { passive: true });
    }
    canvas.style.display = 'block'; resize(); running = true; last = 0; raf = requestAnimationFrame(frame);
    updateBtn();
  }
  function stop() {
    running = false; cancelAnimationFrame(raf);
    if (canvas) { ctx.clearRect(0, 0, W, H); canvas.style.display = 'none'; }
    updateBtn();
  }

  var btn;
  function updateBtn() {
    if (!btn) return;
    btn.textContent = running ? (LABEL[kind] + ' 효과 끄기') : (LABEL[kind] + ' 효과 켜기');
    btn.setAttribute('aria-pressed', running ? 'true' : 'false');
  }
  function addButton() {
    if (kind === 'off') return;
    btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'pc-season-toggle';
    btn.className = 'pc-season-toggle';
    btn.addEventListener('click', function () {
      if (running) { store('off'); stop(); } else { store('on'); start(); }
    });
    document.body.appendChild(btn); updateBtn();
  }

  function init() {
    addButton();
    start();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (running) { cancelAnimationFrame(raf); running = false; canvas && (canvas.dataset.paused = '1'); } }
      else if (canvas && canvas.dataset.paused === '1') { canvas.dataset.paused = ''; start(); }
    });
    if (reduce && reduce.addEventListener) reduce.addEventListener('change', function () { if (reduce.matches && stored() !== 'on') stop(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
