/* ==========================================================================
   Manual para (No) Asaltar Fortalezas — Presentación final
   Navegación, notas del orador, índice, lightbox, antes/después y campos editables
   ========================================================================== */
(() => {
  'use strict';

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const STORE_PREFIX = 'mpnf-deck:v1:';
  const STAGE_W = 1280;
  const STAGE_H = 720;

  const stage     = $('#stage');
  const slides    = $$('.slide', stage);
  const total     = slides.length;
  const topbar    = $('#topbar');
  const counter   = $('#counter');
  const progress  = $('#progress-bar');
  const notesEl   = $('#notes');
  const notesBody = $('#notes-body');
  const notesSlide = $('#notes-slide');
  const overview  = $('#overview');
  const overviewGrid = $('#overview-grid');
  const lightbox  = $('#lightbox');
  const lightboxImg = $('#lightbox-img');
  const lightboxCap = $('#lightbox-cap');
  const hint      = $('#hint');
  const btnPrev   = $('#btn-prev');
  const btnNext   = $('#btn-next');
  const btnOverview = $('#btn-overview');
  const btnNotes  = $('#btn-notes');
  const btnFull   = $('#btn-full');

  let cur = 0;
  let notesOpen = false;
  let overviewOpen = false;
  let lightboxOpen = false;

  /* ------------------------------------------------------------------ */
  /* Almacenamiento seguro (localStorage puede fallar en file://)        */
  /* ------------------------------------------------------------------ */
  const store = {
    get(key) { try { return localStorage.getItem(STORE_PREFIX + key); } catch { return null; } },
    set(key, val) { try { localStorage.setItem(STORE_PREFIX + key, val); } catch { /* sin persistencia */ } }
  };

  /* ------------------------------------------------------------------ */
  /* Escalado del escenario 1280×720 al viewport                         */
  /* ------------------------------------------------------------------ */
  function fit() {
    const s = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    document.documentElement.style.setProperty('--scale', String(Math.max(0.2, s)));
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  fit();

  /* ------------------------------------------------------------------ */
  /* Campos editables persistentes                                       */
  /* ------------------------------------------------------------------ */
  const editables = $$('[data-save]');

  function syncKey(key, value, except) {
    $$('[data-save="' + CSS.escape(key) + '"]').forEach(el => {
      if (el !== except && el.textContent !== value) el.textContent = value;
    });
  }

  function refreshHints() {
    $$('.status').forEach(box => {
      const hintEl = box.querySelector('.edit-hint');
      if (!hintEl) return;
      const pending = $$('.chip[contenteditable]', box).some(ch => {
        const txt = ch.textContent.trim();
        return txt === '' || txt === (ch.dataset.placeholder || '');
      });
      hintEl.hidden = !pending;
    });
  }

  editables.forEach(el => {
    const key = el.dataset.save;
    const saved = store.get(key);
    if (saved !== null && saved !== '') el.textContent = saved;

    el.addEventListener('input', () => {
      const val = el.textContent.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      store.set(key, val);
      syncKey(key, val, el);
      refreshHints();
    });

    el.addEventListener('focus', () => {
      document.body.classList.remove('chrome-hidden');
    });

    el.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        el.blur();
        return;
      }
      // Evita que la navegación global capture teclas mientras se escribe.
      e.stopPropagation();
    });

    el.addEventListener('paste', e => {
      e.preventDefault();
      const data = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
      const clean = data.replace(/\s+/g, ' ');
      document.execCommand('insertText', false, clean);
    });
  });

  // Sincroniza duplicados (p. ej. nombres de la portada y del cierre).
  const seen = new Map();
  editables.forEach(el => {
    const key = el.dataset.save;
    if (key === 'name-1' || key === 'name-2' || key === 'name-3') {
      const val = store.get(key);
      if (val !== null && val !== '') {
        seen.set(key, val);
        el.textContent = val;
      }
    }
  });
  seen.forEach((val, key) => syncKey(key, val, null));
  refreshHints();

  /* ------------------------------------------------------------------ */
  /* Navegación entre diapositivas                                       */
  /* ------------------------------------------------------------------ */
  slides.forEach(s => s.setAttribute('aria-hidden', 'true'));

  function renderNotes() {
    const slide = slides[cur];
    if (!slide) return;
    const tpl = slide.querySelector('template.notes-tpl');
    notesBody.innerHTML = tpl ? tpl.innerHTML : '<p>Sin notas para esta diapositiva.</p>';
    // Reparto acordado: Pasos 1–3 (diapositivas 1–5) → Miguel; Pasos 4–6 (diapositivas 6–12) → Daniel.
    let presenter = cur < 5 ? 'Miguel Angel Castillo' : 'Daniel Andrade Reyes';
    if (cur === 10) presenter += ' · Miguel Angel Castillo se suma para leer su tarjeta individual';
    notesBody.insertAdjacentHTML('afterbegin', '<p class="notes-presenter"><b>Presenta</b> ' + presenter + '</p>');
    notesBody.scrollTop = 0;
    notesSlide.textContent = String(cur + 1).padStart(2, '0') + ' · ' + (slide.dataset.title || '');
    highlightOverview();
  }

  function updateHash() {
    try { history.replaceState(null, '', '#' + (cur + 1)); }
    catch { /* file:// en algunos navegadores */ }
  }

  function goTo(index) {
    const i = Math.max(0, Math.min(total - 1, index));
    if (i === cur && slides[cur].classList.contains('active')) return;

    slides[cur].classList.remove('active');
    slides[cur].setAttribute('aria-hidden', 'true');

    cur = i;
    const s = slides[cur];
    // Fuerza el reinicio de las animaciones de revelado al cambiar de slide.
    s.classList.remove('active');
    void s.offsetWidth;
    s.classList.add('active');
    s.removeAttribute('aria-hidden');

    counter.innerHTML = '<b>' + String(cur + 1).padStart(2, '0') + '</b> / ' + String(total).padStart(2, '0');
    progress.style.width = (((cur + 1) / total) * 100).toFixed(2) + '%';
    renderNotes();
    updateHash();
  }

  const next = () => goTo(cur + 1);
  const prev = () => goTo(cur - 1);

  btnPrev.addEventListener('click', prev);
  btnNext.addEventListener('click', next);

  // Teaser del Paso 4: salta a los hallazgos.
  $$('[data-goto]').forEach(btn => {
    btn.addEventListener('click', () => goTo(parseInt(btn.dataset.goto, 10) || 0));
  });

  /* ------------------------------------------------------------------ */
  /* Índice (overview)                                                   */
  /* ------------------------------------------------------------------ */
  function buildOverview() {
    slides.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ov-card';
      b.innerHTML =
        '<span class="ov-num">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="ov-kicker"></span>' +
        '<strong class="ov-title"></strong>';
      b.querySelector('.ov-kicker').textContent = s.dataset.kicker || '';
      b.querySelector('.ov-title').textContent = s.dataset.title || ('Diapositiva ' + (i + 1));
      b.addEventListener('click', () => { closeOverview(); goTo(i); });
      overviewGrid.appendChild(b);
    });
  }

  function highlightOverview() {
    const cards = $$('.ov-card', overviewGrid);
    cards.forEach((c, i) => c.classList.toggle('current', i === cur));
  }

  function openOverview() {
    closeNotes();
    closeLightbox();
    overviewOpen = true;
    overview.classList.add('open');
    overview.setAttribute('aria-hidden', 'false');
    document.body.classList.remove('chrome-hidden');
    highlightOverview();
    const current = overviewGrid.querySelector('.ov-card.current');
    if (current) current.focus({ preventScroll: true });
  }

  function closeOverview() {
    overviewOpen = false;
    overview.classList.remove('open');
    overview.setAttribute('aria-hidden', 'true');
  }

  btnOverview.addEventListener('click', () => (overviewOpen ? closeOverview() : openOverview()));
  $('#overview-close').addEventListener('click', closeOverview);
  overview.addEventListener('click', e => {
    if (e.target === overview) closeOverview();
  });

  /* ------------------------------------------------------------------ */
  /* Lightbox de capturas                                                */
  /* ------------------------------------------------------------------ */
  function openLightbox(src, caption) {
    if (!src) return;
    lightboxImg.src = src;
    lightboxImg.alt = caption || 'Captura ampliada';
    lightboxCap.textContent = caption || '';
    lightboxOpen = true;
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.remove('chrome-hidden');
    $('#lightbox-close').focus({ preventScroll: true });
  }

  function closeLightbox() {
    if (!lightboxOpen) return;
    lightboxOpen = false;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
  }

  $$('[data-zoom]').forEach(el => {
    el.addEventListener('click', () => openLightbox(el.dataset.zoom, el.dataset.caption || ''));
  });
  $('#lightbox-close').addEventListener('click', e => { e.stopPropagation(); closeLightbox(); });
  lightbox.addEventListener('click', e => {
    if (e.target === lightbox) closeLightbox();
  });

  /* ------------------------------------------------------------------ */
  /* Notas del orador                                                    */
  /* ------------------------------------------------------------------ */
  function openNotes() {
    notesOpen = true;
    notesEl.classList.add('open');
    notesEl.setAttribute('aria-hidden', 'false');
    btnNotes.setAttribute('aria-pressed', 'true');
    document.body.classList.remove('chrome-hidden');
    renderNotes();
  }

  function closeNotes() {
    notesOpen = false;
    notesEl.classList.remove('open');
    notesEl.setAttribute('aria-hidden', 'true');
    btnNotes.setAttribute('aria-pressed', 'false');
  }

  const toggleNotes = () => (notesOpen ? closeNotes() : openNotes());

  btnNotes.addEventListener('click', toggleNotes);
  $('#notes-close').addEventListener('click', closeNotes);

  /* ------------------------------------------------------------------ */
  /* Pantalla completa                                                   */
  /* ------------------------------------------------------------------ */
  function toggleFullscreen() {
    const doc = document;
    const el = doc.documentElement;
    if (!doc.fullscreenElement) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (req) { Promise.resolve(req.call(el)).catch(() => {}); }
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen || doc.msExitFullscreen;
      if (exit) { Promise.resolve(exit.call(doc)).catch(() => {}); }
    }
  }

  btnFull.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    btnFull.setAttribute('aria-pressed', document.fullscreenElement ? 'true' : 'false');
    setTimeout(fit, 60);
  });

  /* ------------------------------------------------------------------ */
  /* Antes / después de Flynn (slider arrastrable)                       */
  /* ------------------------------------------------------------------ */
  $$('.ba').forEach(ba => {
    const handle = ba.querySelector('.ba-handle');

    function setPos(pct) {
      const p = Math.max(0, Math.min(100, pct));
      ba.style.setProperty('--pos', p.toFixed(1) + '%');
      if (handle) handle.setAttribute('aria-valuenow', String(Math.round(p)));
    }

    function fromEvent(e) {
      const r = ba.getBoundingClientRect();
      if (!r.width) return;
      setPos(((e.clientX - r.left) / r.width) * 100);
    }

    ba.addEventListener('pointerdown', e => {
      e.preventDefault();
      ba.classList.add('dragging');
      try { ba.setPointerCapture(e.pointerId); } catch { /* noop */ }
      fromEvent(e);
      if (handle) handle.focus({ preventScroll: true });
    });

    ba.addEventListener('pointermove', e => {
      if (ba.classList.contains('dragging')) fromEvent(e);
    });

    function endDrag(e) {
      if (!ba.classList.contains('dragging')) return;
      ba.classList.remove('dragging');
      try { ba.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    }
    ba.addEventListener('pointerup', endDrag);
    ba.addEventListener('pointercancel', endDrag);

    if (handle) {
      handle.addEventListener('keydown', e => {
        const now = parseFloat(ba.style.getPropertyValue('--pos')) || 50;
        let val = null;
        if (e.key === 'ArrowLeft') val = now - 4;
        else if (e.key === 'ArrowRight') val = now + 4;
        else if (e.key === 'Home') val = 0;
        else if (e.key === 'End') val = 100;
        if (val !== null) {
          e.preventDefault();
          e.stopPropagation();
          setPos(val);
        }
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Teclado                                                             */
  /* ------------------------------------------------------------------ */
  window.addEventListener('keydown', e => {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.defaultPrevented) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const key = e.key;

    if (lightboxOpen) {
      if (key === 'Escape' || key === 'Enter' || key === ' ') { e.preventDefault(); closeLightbox(); }
      return;
    }

    if (overviewOpen) {
      if (key === 'Escape' || key === 'o' || key === 'O') { e.preventDefault(); closeOverview(); }
      else if (key === 'ArrowRight' || key === 'ArrowDown') { e.preventDefault(); next(); }
      else if (key === 'ArrowLeft' || key === 'ArrowUp') { e.preventDefault(); prev(); }
      return;
    }

    switch (key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
        e.preventDefault(); next(); break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
        e.preventDefault(); prev(); break;
      case ' ':
      case 'Spacebar':
        if (t && t.closest && t.closest('button, .ba, a')) return;
        e.preventDefault(); next(); break;
      case 'Home':
        e.preventDefault(); goTo(0); break;
      case 'End':
        e.preventDefault(); goTo(total - 1); break;
      case 'f': case 'F':
        e.preventDefault(); toggleFullscreen(); break;
      case 'n': case 'N':
        e.preventDefault(); toggleNotes(); break;
      case 'o': case 'O':
        e.preventDefault(); openOverview(); break;
      case 'Escape':
        if (notesOpen) closeNotes();
        break;
      default:
        break;
    }
  });

  /* ------------------------------------------------------------------ */
  /* Gesto táctil (swipe horizontal)                                     */
  /* ------------------------------------------------------------------ */
  let tx = 0, ty = 0, tracking = false;
  stage.addEventListener('touchstart', e => {
    if (e.target.closest('.ba, [contenteditable], button')) { tracking = false; return; }
    const p = e.changedTouches[0];
    tx = p.clientX; ty = p.clientY; tracking = true;
  }, { passive: true });

  stage.addEventListener('touchend', e => {
    if (!tracking) return;
    tracking = false;
    const p = e.changedTouches[0];
    const dx = p.clientX - tx;
    const dy = p.clientY - ty;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) next(); else prev();
    }
  }, { passive: true });

  /* ------------------------------------------------------------------ */
  /* Brasas animadas (canvas)                                            */
  /* ------------------------------------------------------------------ */
  const canvas = $('#embers');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    let particles = [];
    let rafId = 0;

    function spawn(initial) {
      const gold = Math.random() < 0.72;
      return {
        x: Math.random() * W,
        y: initial ? Math.random() * H : H + 12,
        r: 0.6 + Math.random() * 1.9,
        vy: 0.12 + Math.random() * 0.5,
        vx: (Math.random() - 0.5) * 0.22,
        phase: Math.random() * Math.PI * 2,
        tw: 0.008 + Math.random() * 0.026,
        hue: gold ? 38 + Math.random() * 14 : 12 + Math.random() * 10,
        alpha: 0.22 + Math.random() * 0.5
      };
    }

    function resizeCanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(W * dpr));
      canvas.height = Math.max(1, Math.floor(H * dpr));
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!particles.length) {
        const n = Math.round(Math.min(86, Math.max(26, (W * H) / 26000)));
        particles = Array.from({ length: n }, () => spawn(true));
      }
    }

    function tick() {
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += p.tw * 2;
        p.x += p.vx + Math.sin(p.phase) * 0.12;
        p.y -= p.vy;
        if (p.y < -14) { particles[i] = spawn(false); continue; }
        const a = p.alpha * (0.55 + 0.45 * Math.sin(p.phase * 2.1));
        const radius = p.r * 4.2;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
        g.addColorStop(0, 'hsla(' + p.hue + ', 95%, 66%, ' + a.toFixed(3) + ')');
        g.addColorStop(0.4, 'hsla(' + p.hue + ', 90%, 55%, ' + (a * 0.42).toFixed(3) + ')');
        g.addColorStop(1, 'hsla(' + p.hue + ', 90%, 50%, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(tick);
    }

    function startEmbers() {
      if (reduceMotion.matches) { document.body.classList.add('no-embers'); return; }
      document.body.classList.remove('no-embers');
      resizeCanvas();
      cancelAnimationFrame(rafId);
      tick();
    }

    window.addEventListener('resize', resizeCanvas);
    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', () => {
        cancelAnimationFrame(rafId);
        startEmbers();
      });
    }
    startEmbers();
  }

  /* ------------------------------------------------------------------ */
  /* Chrome que se oculta solo + aviso de teclas                         */
  /* ------------------------------------------------------------------ */
  let idleTimer = 0;
  function wakeChrome() {
    document.body.classList.remove('chrome-hidden');
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
      if (notesOpen || overviewOpen || lightboxOpen) return;
      const ae = document.activeElement;
      if (ae && ae.isContentEditable) return;
      if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return;
      document.body.classList.add('chrome-hidden');
    }, 3600);
  }
  ['pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach(ev => {
    window.addEventListener(ev, wakeChrome, { passive: true });
  });
  wakeChrome();
  window.setTimeout(() => { if (hint) hint.classList.add('hide'); }, 9000);

  /* ------------------------------------------------------------------ */
  /* Inicio                                                              */
  /* ------------------------------------------------------------------ */
  buildOverview();

  const fromHash = parseInt((location.hash || '').replace('#', ''), 10);
  const startAt = Number.isFinite(fromHash) && fromHash >= 1 && fromHash <= total ? fromHash - 1 : 0;
  goTo(startAt);

  // Si el usuario entra con #12, deja el hash coherente.
  window.addEventListener('hashchange', () => {
    const n = parseInt((location.hash || '').replace('#', ''), 10);
    if (Number.isFinite(n) && n >= 1 && n <= total && n - 1 !== cur) goTo(n - 1);
  });
})();
