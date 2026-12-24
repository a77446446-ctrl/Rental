/**
 * Модуль праздничных и сезонных подтем (EcoHolidayThemes)
 * Размещает готовые SVG-иллюстрации из /seasonal-decor/<theme>/ поверх выбранной цветовой темы:
 * Декор закреплён на верхних границах; содержимое и управление остаются свободными.
 */
(function () {
  'use strict';

  var SUBTHEMES = ['none', 'new-year', 'feb23', 'mar8', 'spring', 'may1', 'sep1', 'nov4'];
  var ASSET_BASE = '/seasonal-decor/';
  var ASSET_VERSION = '?v=20261224-1';

  var META = {
    'none': {
      label: 'Выключено',
      description: 'Стандартный вид сайта без сезонного декора'
    },
    'new-year': {
      label: 'Новый год и Рождество',
      description: 'Снеговик машет у чата, еловые ветви с игрушками, снежные шапки и неподвижные сосульки'
    },
    'feb23': {
      label: '23 Февраля',
      description: 'День защитника Отечества: лавровый орнамент, латунные звёзды и оливково-золотая лента'
    },
    'mar8': {
      label: '8 Марта',
      description: 'Веточки мимозы, розовые тюльпаны, цветочные гирлянды и лепестки'
    },
    'spring': {
      label: 'Весна',
      description: 'Берёзовые ветви с серёжками, подснежники, листья с росой и цветы яблони'
    },
    'may1': {
      label: '1 Мая (Первомай)',
      description: 'Тканевые флажки, цветущая яблоня, праздничные ленты и бумажные спирали'
    },
    'sep1': {
      label: '1 Сентября / Золотая осень',
      description: 'Кленовые листья, гроздья рябины, школьный колокольчик с бантом'
    },
    'nov4': {
      label: 'Ноябрьские праздники (4 ноября)',
      description: 'День народного единства: дубовые ветви с желудями, рябина и лента триколора'
    }
  };

  var THEME_ASSETS = {
    'new-year': {
      folder: 'new-year',
      header: 'header.svg',
      branches: 'garland-continuous.webp',
      heroSnow: 'snow-layer-7.webp',
      territorySnow: 'snow-layer-8.webp',
      cardSnow: [
        'snow-layer-1.webp', 'snow-layer-2.webp', 'snow-layer-3.webp',
        'snow-layer-4.webp', 'snow-layer-5.webp', 'snow-layer-6.webp'
      ],
      buttonSnow: 'snow-cap.svg',
      logoCharm: 'logo-charm.svg',
      accent: 'snowman.webp',
      particles: ['particle.svg', 'particle-alt.svg', 'snowflake-detail.svg'],
      cardCornerRight: [
        'house-fir-branch.webp',
        'house-fir-branch-2.webp',
        'house-fir-branch-3.webp',
        'house-fir-branch-4.webp'
      ],
      icicles: 'icicles-short.svg',
      buttonCharm: 'snowflake-detail.svg'
    },
    'feb23': {
      folder: 'february-23',
      header: 'header.svg',
      blockEdge: 'block-edge.svg',
      cornerLeft: 'corner-left.svg',
      cornerRight: 'corner-right.svg',
      logoCharm: 'logo-charm.svg',
      accent: 'accent.svg',
      particles: ['particle.svg', 'particle-alt.svg'],
      cardCornerRight: 'laurel-star.svg',
      buttonCharm: 'logo-charm.svg'
    },
    'mar8': {
      folder: 'march-8',
      header: 'header.svg',
      blockEdge: 'block-edge.svg',
      cornerLeft: 'corner-left.svg',
      cornerRight: 'corner-right.svg',
      logoCharm: 'logo-charm.svg',
      accent: 'accent.svg',
      particles: ['particle.svg', 'particle-alt.svg'],
      cardCornerRight: 'mimosa-sprig.svg',
      buttonCharm: 'tulip-stem.svg'
    },
    'spring': {
      folder: 'spring',
      header: 'header.svg',
      blockEdge: 'block-edge.svg',
      cornerLeft: 'corner-left.svg',
      cornerRight: 'corner-right.svg',
      logoCharm: 'logo-charm.svg',
      accent: 'accent.svg',
      particles: ['particle.svg', 'particle-alt.svg'],
      cardCornerRight: 'birch-sprig.svg',
      buttonCharm: 'dewy-leaf.svg'
    },
    'may1': {
      folder: 'may-1',
      header: 'header.svg',
      blockEdge: 'block-edge.svg',
      cornerLeft: 'corner-left.svg',
      cornerRight: 'corner-right.svg',
      logoCharm: 'logo-charm.svg',
      accent: 'accent.svg',
      particles: ['particle.svg', 'particle-alt.svg'],
      cardCornerRight: 'fabric-flags.svg',
      buttonCharm: 'ribbon-knot.svg'
    },
    'sep1': {
      folder: 'september-1',
      header: 'header.svg',
      blockEdge: 'block-edge.svg',
      cornerLeft: 'corner-left.svg',
      cornerRight: 'corner-right.svg',
      logoCharm: 'logo-charm.svg',
      accent: 'accent.svg',
      particles: ['particle.svg', 'particle-alt.svg'],
      cardCornerRight: 'rowan-sprig.svg',
      buttonCharm: 'maple-leaf.svg'
    },
    'nov4': {
      folder: 'november-4',
      header: 'header.svg',
      blockEdge: 'block-edge.svg',
      cornerLeft: 'corner-left.svg',
      cornerRight: 'corner-right.svg',
      logoCharm: 'logo-charm.svg',
      accent: 'accent.svg',
      particles: ['particle.svg', 'particle-alt.svg'],
      cardCornerRight: 'oak-sprig.svg',
      buttonCharm: 'tricolor-bow.svg'
    }
  };

  var DECOR_SELECTOR =
    '.holiday-particles-layer, .holiday-screen-corners, .holiday-header-decor, ' +
    '.holiday-banner-decor, .holiday-card-decor, .holiday-corner-mascot, ' +
    '.holiday-corner-mascot-inline, .holiday-logo-badge, .holiday-btn-decor, .holiday-text-decor';

  var currentState = {
    subtheme: 'none',
    particles: true
  };

  var observer = null;
  var syncScheduled = false;
  var particleRuntime = null;

  function normalizeSubtheme(value) {
    var v = String(value || 'none').trim();
    return SUBTHEMES.indexOf(v) !== -1 ? v : 'none';
  }

  function normalizeParticles(value) {
    return value !== false && value !== 'false';
  }

  function getAssets(subtheme) {
    return THEME_ASSETS[subtheme] || null;
  }

  function assetUrl(subtheme, file) {
    var assets = getAssets(subtheme);
    if (!assets || !file) return '';
    return ASSET_BASE + assets.folder + '/' + file + ASSET_VERSION;
  }

  function createDecorImg(src, className) {
    var img = document.createElement('img');
    if (className) img.className = className;
    img.src = src;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.setAttribute('draggable', 'false');
    img.setAttribute('decoding', 'async');
    return img;
  }

  function createDecorBox(className, src, imgClass) {
    var box = document.createElement('div');
    box.className = className;
    box.setAttribute('aria-hidden', 'true');
    box.appendChild(createDecorImg(src, imgClass || ''));
    return box;
  }

  function clearBodySubthemeClasses(target) {
    if (!target || !target.classList) return;
    SUBTHEMES.forEach(function (name) {
      target.classList.remove('subtheme-' + name);
    });
    target.classList.remove('subtheme-particles-on');
  }

  function stopParticlesRuntime() {
    if (!particleRuntime) return;
    particleRuntime.active = false;
    if (particleRuntime.rafId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(particleRuntime.rafId);
    }
    if (particleRuntime.onResize && typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', particleRuntime.onResize);
    }
    if (particleRuntime.onVisibility && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', particleRuntime.onVisibility);
    }
    particleRuntime = null;
  }

  function removeAllDecorations() {
    stopParticlesRuntime();
    document.querySelectorAll(DECOR_SELECTOR).forEach(function (el) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    });
    document.querySelectorAll('[data-holiday-subtheme]').forEach(function (el) {
      el.removeAttribute('data-holiday-subtheme');
    });
  }

  /* ========================================================================
     1. Фоновые падающие частицы на графическом холсте (canvas + rAF)
     Работает плавно на реальных телефонах, включая режим энергосбережения.
     ======================================================================== */
  function isReducedMotionPreferred() {
    try {
      return typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_e) {
      return false;
    }
  }

  function renderParticles(subtheme) {
    var assets = getAssets(subtheme);
    if (!document.body || !assets || !currentState.particles) return;
    if (document.querySelector('.holiday-particles-layer')) return;

    var layer = document.createElement('div');
    layer.className = 'holiday-particles-layer';
    layer.setAttribute('aria-hidden', 'true');

    var canvas = document.createElement('canvas');
    canvas.className = 'holiday-particles-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    layer.appendChild(canvas);
    document.body.appendChild(layer);

    if (typeof canvas.getContext !== 'function') return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var list = assets.particles && assets.particles.length ? assets.particles : ['particle.svg'];
    var winter = subtheme === 'new-year';
    var reduced = isReducedMotionPreferred();
    var sprites = list.map(function (file) {
      var img = document.createElement('img');
      img.decoding = 'async';
      img.src = assetUrl(subtheme, file);
      return img;
    });

    var state = {
      active: true,
      rafId: 0,
      width: 0,
      height: 0,
      dpr: 1,
      items: [],
      lastTime: 0,
      onResize: null,
      onVisibility: null
    };

    function targetCount(w) {
      var mobile = w <= 760;
      var base = winter ? (mobile ? 20 : 40) : (mobile ? 9 : 16);
      return reduced ? Math.max(8, Math.round(base * 0.6)) : base;
    }

    function pickX(w) {
      if (winter || w <= 760) {
        return Math.random() * w;
      }
      var side = Math.random() < 0.5;
      var band = Math.max(60, w * 0.16);
      return side ? Math.random() * band : w - Math.random() * band;
    }

    function createParticle(w, h, randomY) {
      var mobile = w <= 760;
      var speedFactor = reduced ? 0.65 : 1;
      var minSize = winter ? (mobile ? 8 : 9) : 9;
      var maxSize = winter ? (mobile ? 17 : 21) : 16;
      var size = minSize + Math.random() * (maxSize - minSize);
      var speedY = (winter ? (24 + Math.random() * 36) : (18 + Math.random() * 24)) * speedFactor;
      return {
        x: pickX(w),
        y: randomY ? Math.random() * (h + 40) - 20 : -size - Math.random() * 40,
        size: size,
        speedY: speedY,
        swayAmp: (12 + Math.random() * 26) * (mobile ? 0.75 : 1),
        swaySpeed: (0.45 + Math.random() * 0.85) * speedFactor,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * (winter ? 0.7 : 0.9) * speedFactor,
        opacity: winter ? (0.48 + Math.random() * 0.36) : (0.28 + Math.random() * 0.24),
        spriteIdx: Math.floor(Math.random() * sprites.length)
      };
    }

    function resize() {
      var w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 360);
      var h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 640);
      // На телефонах используем dpr=1, чтобы снежинки рисовались мгновенно без нагрузки на GPU при скролле
      var dpr = w <= 760 ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      state.width = w;
      state.height = h;
      state.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var needed = targetCount(w);
      while (state.items.length < needed) {
        state.items.push(createParticle(w, h, true));
      }
      if (state.items.length > needed) {
        state.items.length = needed;
      }
    }

    function step(now) {
      if (!state.active) return;
      if (document.hidden) {
        state.lastTime = 0;
        state.rafId = 0;
        return;
      }

      if (!state.lastTime) state.lastTime = now;
      // Ограничиваем шаг времени, чтобы после разблокировки телефона не было рывков
      var dt = Math.min(0.05, Math.max(0.001, (now - state.lastTime) / 1000));
      state.lastTime = now;

      var w = state.width;
      var h = state.height;
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < state.items.length; i++) {
        var p = state.items[i];
        p.y += p.speedY * dt;
        p.phase += p.swaySpeed * dt;
        p.rot += p.rotSpeed * dt;

        var drawX = p.x + Math.sin(p.phase) * p.swayAmp;
        if (p.y > h + p.size + 12) {
          state.items[i] = createParticle(w, h, false);
          continue;
        }

        // Мягкое появление сверху и затухание у самого нижнего края
        var fadeIn = Math.min(1, Math.max(0, (p.y + p.size) / 60));
        var fadeOut = Math.min(1, Math.max(0, (h - p.y + 20) / 80));
        var alpha = p.opacity * fadeIn * fadeOut;
        if (alpha <= 0.01) continue;

        var sprite = sprites[p.spriteIdx];
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(drawX, p.y);
        ctx.rotate(p.rot);
        if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
        } else if (winter) {
          ctx.fillStyle = '#eef5ff';
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      state.rafId = requestAnimationFrame(step);
    }

    state.onResize = function () {
      if (!state.active) return;
      resize();
    };
    state.onVisibility = function () {
      if (!state.active) return;
      if (!document.hidden && !state.rafId) {
        state.lastTime = 0;
        state.rafId = requestAnimationFrame(step);
      }
    };

    resize();
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('resize', state.onResize, { passive: true });
    }
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', state.onVisibility);
    }

    particleRuntime = state;
    if (!document.hidden) {
      state.rafId = requestAnimationFrame(step);
    }
  }

  /* ========================================================================
     2. Углы экрана и верхняя гирлянда экрана
     ======================================================================== */
  function renderScreenCorners(subtheme) {
    var assets = getAssets(subtheme);
    if (!document.body || !assets || subtheme === 'new-year') return;
    if (document.querySelector('.holiday-screen-corners')) return;

    var container = document.createElement('div');
    container.className = 'holiday-screen-corners';
    container.setAttribute('aria-hidden', 'true');

    container.appendChild(
      createDecorBox('holiday-corner-branch holiday-corner-branch--left', assetUrl(subtheme, assets.cornerLeft))
    );
    container.appendChild(
      createDecorBox('holiday-corner-branch holiday-corner-branch--right', assetUrl(subtheme, assets.cornerRight))
    );

    document.body.appendChild(container);
  }

  /* ========================================================================
     3. Один зимний персонаж, привязанный к кнопке чата или её предпросмотру
     ======================================================================== */
  function renderCornerMascot(subtheme) {
    var assets = getAssets(subtheme);
    if (!document.body || !assets || subtheme !== 'new-year') return;
    var anchor = document.getElementById('chat-widget') || document.getElementById('previewFab');
    if (!anchor || anchor.querySelector('.holiday-corner-mascot')) return;
    var src = assetUrl(subtheme, assets.accent);
    var mascot = createDecorBox('holiday-corner-mascot', src, 'holiday-mascot-img');
    // Обе части используют одну картинку. Маска выделяет только поднятую руку.
    mascot.appendChild(createDecorImg(src, 'holiday-mascot-arm'));
    anchor.appendChild(mascot);
  }

  function createWinterGarland(assets) {
    return createDecorBox('holiday-winter-garland', assetUrl('new-year', assets.branches));
  }

  function createIcicles(assets, className) {
    var row = document.createElement('span');
    row.className = className;
    row.setAttribute('aria-hidden', 'true');
    row.style.setProperty('--winter-ice', 'url("' + assetUrl('new-year', assets.icicles) + '")');
    return row;
  }

  /* ========================================================================
     4. Декор шапки сайта (.header, .cabin-header, .admin-header)
     ======================================================================== */
  function decorateHeaders(subtheme) {
    var assets = getAssets(subtheme);
    if (!assets) return;

    var headerSrc = assetUrl(subtheme, assets.header);

    document.querySelectorAll('.header, .cabin-header, .admin-header').forEach(function (header) {
      if (header.getAttribute('data-holiday-subtheme') === subtheme && header.querySelector('.holiday-header-decor')) return;
      var old = header.querySelector('.holiday-header-decor');
      if (old) old.remove();

      var decor = document.createElement('div');
      decor.className = 'holiday-header-decor';
      decor.setAttribute('aria-hidden', 'true');
      if (subtheme === 'new-year') {
        decor.appendChild(createWinterGarland(assets));
      } else {
        decor.appendChild(createDecorImg(headerSrc, 'holiday-header-garland'));
      }

      header.setAttribute('data-holiday-subtheme', subtheme);
      header.appendChild(decor);
    });
  }

  /* ========================================================================
     6. Главный баннер, предпросмотр админки и сцена территории
     ======================================================================== */
  function decorateBanner(container, subtheme) {
    var assets = getAssets(subtheme);
    if (!container || !assets) return;
    if (container.getAttribute('data-holiday-subtheme') === subtheme && container.querySelector('.holiday-banner-decor')) return;

    var old = container.querySelector('.holiday-banner-decor');
    if (old) old.remove();

    var decor = document.createElement('div');
    decor.className = 'holiday-banner-decor';
    decor.setAttribute('aria-hidden', 'true');

    if (subtheme === 'new-year') {
      var territory = container.classList.contains('territory-stage');
      var snow = territory ? assets.territorySnow : assets.heroSnow;
      decor.appendChild(createDecorBox('holiday-banner-edge', assetUrl(subtheme, snow)));
      decor.appendChild(createIcicles(assets, territory ? 'holiday-territory-icicles' : 'holiday-banner-icicles'));
    } else {
      decor.appendChild(createDecorBox('holiday-banner-garland', assetUrl(subtheme, assets.header)));
    }

    container.setAttribute('data-holiday-subtheme', subtheme);
    container.appendChild(decor);
  }

  /* ========================================================================
     7. Карточки и контентные блоки
     ======================================================================== */
  function decorateCard(card, subtheme, index) {
    var assets = getAssets(subtheme);
    if (!card || !assets) return;

    // После первого прохода отражаем силуэты, чтобы соседние карточки не повторялись.
    var profiles = assets.cardSnow;
    var slot = profiles ? index % (profiles.length * 2) : 0;
    var old = card.querySelector('.holiday-card-decor');
    if (old && card.getAttribute('data-holiday-subtheme') === subtheme &&
        (!profiles || old.getAttribute('data-snow-slot') === String(slot))) return;
    if (old) old.remove();

    var decor = document.createElement('div');
    decor.className = 'holiday-card-decor';
    decor.setAttribute('aria-hidden', 'true');

    var snow = profiles ? profiles[slot % profiles.length] : assets.blockEdge;
    var edge = createDecorBox('holiday-block-edge', assetUrl(subtheme, snow));
    if (profiles) {
      decor.setAttribute('data-snow-slot', String(slot));
      if (slot >= profiles.length) edge.classList.add('holiday-block-edge-mirrored');
    }
    decor.appendChild(edge);
    // Подвеска допустима только над фотографией дома, вдали от текста и формы.
    if (card.classList.contains('house-card') && assets.cardCornerRight) {
      var cornerFile = Array.isArray(assets.cardCornerRight)
        ? assets.cardCornerRight[index % assets.cardCornerRight.length]
        : assets.cardCornerRight;
      decor.appendChild(createDecorBox('holiday-card-top-right', assetUrl(subtheme, cornerFile)));
    }
    if (subtheme === 'new-year' && card.id === 'contact-bg-card') {
      decor.appendChild(createIcicles(assets, 'holiday-banner-icicles'));
    }

    card.setAttribute('data-holiday-subtheme', subtheme);
    card.appendChild(decor);
  }

  /* ========================================================================
     8. Декор кнопок
     ======================================================================== */
  function decorateButtons(subtheme) {
    var assets = getAssets(subtheme);
    if (!assets) return;

    var charmSrc = assetUrl(subtheme, assets.buttonCharm || assets.logoCharm);
    var edgeSrc = assetUrl(subtheme, assets.buttonSnow);

    var buttonSelector = '.btn-primary, .header-action';
    if (subtheme === 'new-year') buttonSelector += ', .house-details-btn';
    document.querySelectorAll(buttonSelector).forEach(function (btn) {
      if (btn.getAttribute('data-holiday-subtheme') === subtheme && btn.querySelector('.holiday-btn-decor')) return;
      var old = btn.querySelector('.holiday-btn-decor');
      if (old) old.remove();

      var decor = document.createElement('span');
      decor.className = 'holiday-btn-decor';
      decor.setAttribute('aria-hidden', 'true');

      if (subtheme === 'new-year') {
        var bookingButton = btn.classList.contains('header-action') || btn.id === 'submitBookingBtn';
        decor.appendChild(bookingButton
          ? createIcicles(assets, 'holiday-btn-icicles')
          : createDecorImg(edgeSrc, 'holiday-btn-edge'));
      } else if (charmSrc) {
        decor.appendChild(createDecorImg(charmSrc, 'holiday-btn-charm'));
      }

      btn.setAttribute('data-holiday-subtheme', subtheme);
      btn.appendChild(decor);
    });
  }

  function syncDomDecorations() {
    var subtheme = currentState.subtheme;
    if (!document.body || subtheme === 'none' || !getAssets(subtheme)) return;

    renderParticles(subtheme);
    renderScreenCorners(subtheme);
    renderCornerMascot(subtheme);
    decorateHeaders(subtheme);

    document.querySelectorAll('.hero-stage, #previewArea, .territory-stage').forEach(function (el) {
      decorateBanner(el, subtheme);
    });

    document.querySelectorAll('.house-card, .hero-booking, .calendar-card, .checkout-card, .cta-card, .feature-panel, .review, .cabin-hero-card, .success-container').forEach(function (card, index) {
      decorateCard(card, subtheme, index);
    });

    decorateButtons(subtheme);
  }

  function scheduleSync() {
    if (syncScheduled || currentState.subtheme === 'none') return;
    syncScheduled = true;
    requestAnimationFrame(function () {
      syncScheduled = false;
      syncDomDecorations();
    });
  }

  function isOwnDecorNode(node) {
    if (!node || node.nodeType !== 1) return false;
    var cn = typeof node.className === 'string' ? node.className : '';
    return cn.indexOf('holiday-') !== -1;
  }

  function ensureObserver() {
    if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
    observer = new MutationObserver(function (mutations) {
      if (currentState.subtheme === 'none') return;
      var hasForeignNodes = mutations.some(function (m) {
        if (!m.addedNodes || m.addedNodes.length === 0) return false;
        for (var i = 0; i < m.addedNodes.length; i++) {
          if (!isOwnDecorNode(m.addedNodes[i])) return true;
        }
        return false;
      });
      if (hasForeignNodes) {
        scheduleSync();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function apply(subtheme, particlesEnabled) {
    var nextSubtheme = normalizeSubtheme(subtheme);
    var nextParticles = particlesEnabled === undefined ? currentState.particles : normalizeParticles(particlesEnabled);

    var changedSubtheme = nextSubtheme !== currentState.subtheme;
    currentState.subtheme = nextSubtheme;
    currentState.particles = nextParticles;

    clearBodySubthemeClasses(document.documentElement);
    clearBodySubthemeClasses(document.body);

    if (nextSubtheme !== 'none') {
      if (document.documentElement) {
        document.documentElement.classList.add('subtheme-' + nextSubtheme);
      }
      if (document.body) {
        document.body.classList.add('subtheme-' + nextSubtheme);
        if (nextParticles) {
          document.body.classList.add('subtheme-particles-on');
        }
      }
    }

    try {
      localStorage.setItem('siteSubtheme', nextSubtheme);
      localStorage.setItem('siteSubthemeParticles', nextParticles ? '1' : '0');
    } catch (e) {}

    if (!document.body) return;

    if (changedSubtheme || nextSubtheme === 'none') {
      removeAllDecorations();
    } else {
      var pLayer = document.querySelector('.holiday-particles-layer');
      if (!nextParticles && pLayer && pLayer.parentNode) {
        stopParticlesRuntime();
        pLayer.parentNode.removeChild(pLayer);
      }
    }

    if (nextSubtheme !== 'none') {
      syncDomDecorations();
      ensureObserver();
    }
  }

  function initFromCache() {
    try {
      var cached = localStorage.getItem('siteSubtheme');
      var cachedParticles = localStorage.getItem('siteSubthemeParticles');
      if (cached && cached !== 'none') {
        apply(cached, cachedParticles !== '0');
      }
    } catch (e) {}
  }

  function playCalendarSnowball(cell) {
    if (!cell || currentState.subtheme !== 'new-year' ||
      typeof cell.animate !== 'function') return;

    var bounds = cell.getBoundingClientRect();
    var flightMs = 250;
    var burstMs = 320;
    var layer = document.createElement('span');
    layer.className = 'holiday-calendar-snowball';
    layer.setAttribute('aria-hidden', 'true');
    function moveToCell(rect) {
      layer.style.left = (rect.left + rect.width / 2) + 'px';
      layer.style.top = (rect.top + Math.min(24, rect.height / 2)) + 'px';
    }
    moveToCell(bounds);
    document.body.appendChild(layer);

    var ball = document.createElement('span');
    ball.className = 'holiday-snowball-flight';
    layer.appendChild(ball);
    var side = bounds.left < window.innerWidth / 2 ? 1 : -1;
    var flight = ball.animate([
      { transform: 'translate(' + (side * 86) + 'px, -66px) rotate(-100deg) scale(.55)', opacity: 0 },
      { opacity: 1, offset: .2 },
      { transform: 'translate(' + (side * 37) + 'px, -38px) rotate(-48deg) scale(.85)' },
      { transform: 'translate(0, 0) rotate(0) scale(1)', opacity: 1 }
    ], { duration: flightMs, easing: 'ease-in', fill: 'forwards' });

    var listeners = new AbortController();
    function cleanup() {
      listeners.abort();
      layer.remove();
    }
    function followCell() {
      if (cell.isConnected) moveToCell(cell.getBoundingClientRect());
      else cleanup();
    }
    window.addEventListener('scroll', followCell, { capture: true, passive: true, signal: listeners.signal });
    window.addEventListener('resize', followCell, { signal: listeners.signal });

    flight.onfinish = function () {
      if (!layer.isConnected) return;
      ball.remove();
      for (var i = 0; i < 12; i++) {
        var crumb = document.createElement('span');
        crumb.className = 'holiday-snowball-crumb';
        var size = 3 + (i * 7 % 6);
        crumb.style.width = crumb.style.height = size + 'px';
        layer.appendChild(crumb);
        var angle = i * Math.PI / 6;
        var distance = 17 + (i * 11 % 24);
        var x = Math.cos(angle) * distance;
        var y = Math.sin(angle) * distance;
        crumb.animate([
          { transform: 'translate(0, 0)', opacity: 1 },
          { transform: 'translate(' + x * .75 + 'px,' + y * .75 + 'px)', opacity: .85, offset: .5 },
          { transform: 'translate(' + x + 'px,' + (y + 14) + 'px) scale(.4)', opacity: 0 }
        ], { duration: burstMs, easing: 'ease-out', fill: 'forwards' }).onfinish = i === 11 ? cleanup : null;
      }
    };
    return flightMs + burstMs;
  }

  window.EcoHolidayThemes = {
    SUBTHEMES: SUBTHEMES,
    META: META,
    THEME_ASSETS: THEME_ASSETS,
    apply: apply,
    playCalendarSnowball: playCalendarSnowball,
    getState: function () {
      return { subtheme: currentState.subtheme, particles: currentState.particles };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFromCache);
  } else {
    initFromCache();
  }
})();
