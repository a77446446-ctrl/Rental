/**
 * Основной скрипт Название проекта.ru
 * Связывает UI с API, управляет состоянием бронирования.
 */

(function () {
  'use strict';

  // Бренд и контакты подставляются только из настроек администратора.

  /* Вспомогательная функция для тостов (уведомлений) */
  window.showToast = function (message, type) {
    var container = document.getElementById('toast-container');
    if (!container) return;

    var toast = document.createElement('div');
    toast.className = 'toast ' + (type || 'success');
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(20px)';
      toast.style.transition = 'all 0.35s ease';
      setTimeout(function () {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 350);
    }, 4000);
  };

  /* Обычное обновление страницы всегда возвращает гостя к главному экрану. */
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'auto';
  }
  if (!window.location.hash) {
    // Браузер и PWA сохраняют текущую позицию самостоятельно.
    window.addEventListener('pageshow', function () {
      window.requestAnimationFrame(function () {
        // Не сбрасываем позицию после возврата на страницу.
      });
    }, { once: true });
  }

  /* Плавный скролл по якорным ссылкам */
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (event) {
      var targetId = link.getAttribute("href");
      if (targetId === '#') return;

      var target = document.querySelector(targetId);
      if (!target) return;
      
      /* Разрешаем клик по логотипу для пасхалки */
      if (link.id !== 'main-logo-link') {
        event.preventDefault();
      }
      
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  /* Отслеживание конверсионных кликов для Яндекс Метрики */
  document.addEventListener('click', function (event) {
    if (typeof window.reachGoal !== 'function') return;

    var telLink = event.target.closest('a[href^="tel:"]');
    if (telLink) {
      window.reachGoal('click_phone', { phone: telLink.getAttribute('href') });
      return;
    }

    var mailLink = event.target.closest('a[href^="mailto:"]');
    if (mailLink) {
      window.reachGoal('click_email', { email: mailLink.getAttribute('href') });
      return;
    }

    var messengerLink = event.target.closest('a[href*="t.me"], a[href*="wa.me"], a[href*="whatsapp.com"]');
    if (messengerLink) {
      window.reachGoal('click_messenger', { url: messengerLink.getAttribute('href') });
      return;
    }

    var chatToggleBtn = event.target.closest('#chat-toggle, #chat-widget-btn');
    if (chatToggleBtn) {
      window.reachGoal('open_chat');
      return;
    }
  });

  /* Инициализация глобального стейта */
  var state = {
    cabins: [],
    extraServices: [],
    settings: { checkInTime: '16:00', checkOutTime: '14:00' },
    amenities: {},
    selectedCabinId: null,
    selectedDates: [], // массив выбранных дат с ценами
    selectedExtras: [], // массив id выбранных услуг
    mainpage: {},
    tags: [],
    cabinTags: {},
    currentTagFilter: 'all'
  };
  var terminologyObserver = null;

  function getObjectWordForms() {
    var configured = String(state.settings.fundName || 'Домик').trim() || 'Домик';
    return { one: configured, many: configured, genOne: configured, genMany: configured, prep: configured, dat: configured, inst: configured };
  }

  function replaceObjectWords(value) {
    if (!value || !/домик/i.test(value)) return value;
    var forms = getObjectWordForms();
    var replacements = {
      'домиков': forms.genMany,
      'домиками': forms.inst,
      'домиках': forms.prep,
      'домики': forms.many,
      'домика': forms.genOne,
      'домике': forms.prep,
      'домику': forms.dat,
      'домиком': forms.inst,
      'домик': forms.one
    };
    return value.replace(/домиками|домиков|домиках|домики|домика|домике|домику|домиком|домик/gi, function(match) {
      var replacement = replacements[match.toLocaleLowerCase('ru-RU')] || forms.one;
      
      if (match === match.toLocaleUpperCase('ru-RU')) {
        return replacement.toLocaleUpperCase('ru-RU');
      } else if (match[0] === match[0].toLocaleUpperCase('ru-RU')) {
        return replacement.charAt(0).toLocaleUpperCase('ru-RU') + replacement.slice(1);
      }
      return replacement;
    });
  }

  function applyObjectTerminology(root) {
    var target = root && root.nodeType ? root : document.body;
    if (!target) return;

    if (target.nodeType === Node.TEXT_NODE) {
      var updatedText = replaceObjectWords(target.nodeValue);
      if (updatedText !== target.nodeValue) target.nodeValue = updatedText;
      return;
    }

    var walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    var textNode;
    while ((textNode = walker.nextNode())) {
      var parentTag = textNode.parentElement && textNode.parentElement.tagName;
      if (parentTag === 'SCRIPT' || parentTag === 'STYLE') continue;
      var updated = replaceObjectWords(textNode.nodeValue);
      if (updated !== textNode.nodeValue) textNode.nodeValue = updated;
    }

    if (target.querySelectorAll) {
      target.querySelectorAll('[title], [placeholder], [aria-label]').forEach(function(element) {
        ['title', 'placeholder', 'aria-label'].forEach(function(attribute) {
          if (element.hasAttribute(attribute)) {
            element.setAttribute(attribute, replaceObjectWords(element.getAttribute(attribute)));
          }
        });
      });
    }
    document.title = replaceObjectWords(document.title);
  }

  function watchObjectTerminology() {
    if (terminologyObserver || !document.body) return;
    terminologyObserver = new MutationObserver(function(mutations) {
      mutations.forEach(function(mutation) {
        mutation.addedNodes.forEach(function(node) { applyObjectTerminology(node); });
      });
    });
    terminologyObserver.observe(document.body, { childList: true, subtree: true });
  }


  /* Элементы UI */
  var els = {
    housesGrid: document.getElementById('houses-grid'),
    quickHouse: document.getElementById('quickHouse'),
    quickTotal: document.getElementById('quickTotal'),
    quickCheckIn: document.getElementById('quickCheckIn'),
    quickCheckOut: document.getElementById('quickCheckOut'),
    extrasContainer: document.getElementById('extras-container'),
    rentTotal: document.getElementById('rent-total'),
    extrasTotal: document.getElementById('extras-total'),
    grandTotal: document.getElementById('grand-total'),
    calTitle: document.getElementById('cal-title'),
    calSubtitle: document.getElementById('cal-subtitle'),
    calPrev: document.getElementById('cal-prev'),
    calNext: document.getElementById('cal-next'),
    calGrid: document.getElementById('calendarGrid'),
    quickGuests: document.getElementById('quickGuests'),
    btnQuickSearch: document.getElementById('btnQuickSearch'),
    housesSearchResult: document.getElementById('houses-search-result'),
    housesSearchText: document.getElementById('houses-search-text'),
    btnResetSearch: document.getElementById('btnResetSearch'),
    checkoutDatesInfo: document.getElementById('checkoutDatesInfo'),
    checkoutGuests: document.getElementById('checkoutGuests')
  };

  var isNavigatingDirectToCalendar = (window.location.search.indexOf('cabin=') !== -1) || (window.location.hash.indexOf('calendar') !== -1);
  var splashAlreadySeen = false;
  try { splashAlreadySeen = sessionStorage.getItem('eco_splash_seen') === '1'; } catch (e) {}
  var isPreviewParam = false;
  try { isPreviewParam = new URLSearchParams(window.location.search).has('preview') || (window.parent && window.parent !== window); } catch (e) {}
  var SPLASH_MIN_DURATION_MS = 5000;
  if (window.__SKIP_SPLASH__ || isNavigatingDirectToCalendar || splashAlreadySeen || isPreviewParam) {
    SPLASH_MIN_DURATION_MS = 0;
  }
  if (isPreviewParam && document.documentElement) {
    document.documentElement.classList.add('is-admin-preview');
  }
  var STARTUP_REQUEST_TIMEOUT_MS = 5000;
  var splashStartedAt = Number(window.__APP_SPLASH_STARTED_AT);
  if (!Number.isFinite(splashStartedAt)) splashStartedAt = performance.now();

  function setAppLoading(message, title) {
    var overlay = document.getElementById('app-loading');
    if (!overlay) return;
    var titleEl = document.getElementById('app-loading-title');
    var textEl = document.getElementById('app-loading-text');
    overlay.classList.remove('is-hidden', 'has-error', 'is-offline');
    document.body.classList.add('app-loading-active');
    if (titleEl && title) titleEl.textContent = title;
    if (textEl && message) textEl.textContent = message;
  }

  function hideAppLoading() {
    var overlay = document.getElementById('app-loading');
    document.body.classList.remove('app-loading-active');
    try { sessionStorage.setItem('eco_splash_seen', '1'); } catch (e) {}
    if (!overlay) return;
    overlay.classList.add('is-hidden');
  }

  function showAppLoadingError(message, isOffline) {
    var overlay = document.getElementById('app-loading');
    if (!overlay) return;
    overlay.classList.add('has-error');
    overlay.classList.toggle('is-offline', Boolean(isOffline));
    overlay.classList.remove('is-hidden');
    document.body.classList.add('app-loading-active');
    var welcomeEl = document.getElementById('app-loading-welcome');
    var textEl = document.getElementById('app-loading-text');
    if (welcomeEl) {
      welcomeEl.textContent = isOffline
        ? 'Извините, нет подключения к интернету'
        : 'Сервис временно недоступен';
    }
    if (textEl) {
      textEl.textContent = message || (
        isOffline
          ? 'Проверьте соединение и повторите загрузку.'
          : 'Не удалось получить данные. Повторите попытку немного позже.'
      );
    }
    var retryBtn = document.getElementById('app-loading-retry');
    if (retryBtn && !retryBtn.dataset.bound) {
      retryBtn.dataset.bound = '1';
      retryBtn.addEventListener('click', function () {
        window.location.reload();
      });
    }
    if (!window.__appOnlineRetryBound) {
      window.__appOnlineRetryBound = true;
      window.addEventListener('online', function () {
        window.location.reload();
      }, { once: true });
    }
  }

  function fetchRequiredApiData(url, unwrapData) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeoutId = controller ? setTimeout(function () {
      controller.abort();
    }, STARTUP_REQUEST_TIMEOUT_MS) : null;

    var options = { cache: 'no-store' };
    if (controller) options.signal = controller.signal;

    return fetch(url, options)
      .then(async function (res) {
        var json = await res.json().catch(function () { return null; });
        if (!res.ok || !json || json.success === false) {
          var error = new Error((json && json.error) || ('HTTP ' + res.status));
          error.status = res.status;
          throw error;
        }
        if (unwrapData !== false) {
          if (json.success !== true || !Object.prototype.hasOwnProperty.call(json, 'data')) {
            throw new Error('Некорректный ответ ' + url);
          }
          return json.data;
        }
        return json;
      })
      .catch(function (err) {
        console.error('[main] Обязательный запрос не выполнен:', url, err.name === 'AbortError' ? 'таймаут' : err.message);
        throw err;
      })
      .finally(function () {
        if (timeoutId) clearTimeout(timeoutId);
      });
  }

  function waitForSplashMinimum() {
    var elapsed = performance.now() - splashStartedAt;
    var remaining = Math.max(0, SPLASH_MIN_DURATION_MS - elapsed);
    return new Promise(function (resolve) {
      window.setTimeout(resolve, remaining);
    });
  }

  function updateSplashBrand(mainpage) {
    var logo = mainpage && mainpage.logo ? mainpage.logo : {};
    var name = String(logo.text || '').trim();
    var titleEl = document.getElementById('app-loading-title');
    var logoEl = document.getElementById('app-loading-logo');

    if (name && titleEl) titleEl.textContent = name;
    if (name) {
      try { localStorage.setItem('eco_splash_brand_name', name); } catch (err) {}
    }

    if (logoEl) {
      if (!logoEl.dataset.fallbackBound) {
        logoEl.dataset.fallbackBound = '1';
        logoEl.addEventListener('error', function () {
          if (logoEl.dataset.fallbackApplied === '1') return;
          logoEl.dataset.fallbackApplied = '1';
          logoEl.src = '/icons/icon-512.png';
        });
      }
      if (logo.url) {
        logoEl.dataset.fallbackApplied = '0';
        logoEl.src = window.EcoMedia ? window.EcoMedia.url(logo.url) : logo.url;
      }
    }
  }

  function isConnectionError(error) {
    return navigator.onLine === false ||
      Boolean(error && (error.name === 'AbortError' || error.name === 'TypeError'));
  }

  // Установка минимальной даты для нативных календарей (чтобы нельзя было выбрать прошедшие дни)
  if (els.quickCheckIn && els.quickCheckOut) {
    var todayStr = new Date().toLocaleDateString('en-CA'); // формат YYYY-MM-DD в локальном часовом поясе
    els.quickCheckIn.min = todayStr;
    els.quickCheckOut.min = todayStr;
  }

  /* Экземпляр календаря */
  var calendar = null;
  var lastMobileCheckoutRange = '';

  function scrollToCheckoutAfterDateSelection(checkIn, checkOut, animationMs) {
    if (window.innerWidth > 760 || !checkIn || !checkOut) {
      if (!checkOut) lastMobileCheckoutRange = '';
      return;
    }

    var rangeKey = checkIn + ':' + checkOut;
    if (rangeKey === lastMobileCheckoutRange) return;
    lastMobileCheckoutRange = rangeKey;

    var checkoutCard = document.querySelector('.checkout-card');
    if (!checkoutCard) return;
    function scrollToCheckout() {
      if (calendar.checkIn !== checkIn || calendar.checkOut !== checkOut) return;
      checkoutCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (animationMs) window.setTimeout(scrollToCheckout, animationMs);
    else window.requestAnimationFrame(scrollToCheckout);
  }

  /**
   * Обновляет итоговую стоимость в блоке "Оформление заявки", вызывая /api/bookings/calculate
   */
  async function updateCheckoutSummary() {
    var rentSum = 0;
    var cabin = state.cabins.find(function(c) { return c.id === state.selectedCabinId || c.c_id === state.selectedCabinId; });
    
    // Считаем аренду (сумма по всем выбранным датам) локально для быстрого отображения
    if (state.selectedDates.length > 0) {
      for (var i = 0; i < state.selectedDates.length; i++) {
        rentSum += state.selectedDates[i].price;
      }
    } else {
      // If no dates selected, price should be 0 or wait for dates
      rentSum = 0;
    }

    var extrasSum = 0;
    var extrasBreakdown = [];
    if (cabin) {
      var nights = state.selectedDates.length;
      var guests = parseInt(els.checkoutGuests.value) || 2;
      var baseGuests = cabin.base_guests || cabin.capacity || 1;
      var extraGuestPrice = cabin.extra_guest_price || 0;
      if (nights > 0 && guests > baseGuests && extraGuestPrice > 0) {
        var extraGuests = guests - baseGuests;
        var guestTotal = extraGuests * extraGuestPrice * nights;
        extrasSum += guestTotal;
        extrasBreakdown.push(`${extraGuests} доп. гостя/ей (${nights} ноч.): ${guestTotal} ₽`);
      }
      var withPets = document.getElementById('checkoutWithPets') ? document.getElementById('checkoutWithPets').checked : false;
      if (withPets) {
        var dogChecked = document.getElementById('checkoutPetDog') ? document.getElementById('checkoutPetDog').checked : false;
        var catChecked = document.getElementById('checkoutPetCat') ? document.getElementById('checkoutPetCat').checked : false;
        if (dogChecked || catChecked) {
          var petPrice = cabin.pet_price || 0;
          if (petPrice > 0 && nights > 0) {
            var totalPetPrice = (cabin.pet_price_type === 'per_stay') ? petPrice : (petPrice * nights);
            extrasSum += totalPetPrice;
            extrasBreakdown.push(`Питомцы: ${totalPetPrice} ₽`);
          }
        }
      }
      }
    var checkboxes = document.querySelectorAll('.extra-checkbox');
    var selectedExtras = [];
    checkboxes.forEach(function (cb) {
      if (cb.checked) {
        var price = Number(cb.value);
        extrasSum += price;
        selectedExtras.push(cb.dataset.id);
        var label = cb.closest('label').querySelector('.extra-title').textContent;
        extrasBreakdown.push(`${label}: ${price} ₽`);
      }
    });

    els.rentTotal.textContent = EcoApi.formatPrice(rentSum);
    els.extrasTotal.textContent = EcoApi.formatPrice(extrasSum);
    els.grandTotal.textContent = EcoApi.formatPrice(rentSum + extrasSum);
    
    var breakdownEl = document.getElementById('extras-breakdown');
    if (breakdownEl) {
      if (extrasBreakdown.length > 0) {
        breakdownEl.innerHTML = extrasBreakdown.join('<br>');
        breakdownEl.style.display = 'block';
      } else {
        breakdownEl.style.display = 'none';
        breakdownEl.innerHTML = '';
      }
    }

    // Обновляем текст заезда/выезда на странице
    if (els.checkoutDatesInfo) {
      els.checkoutDatesInfo.classList.toggle('has-dates', state.selectedDates.length > 0);
      if (state.selectedDates.length > 0) {
        var sortedForText = [...state.selectedDates].sort((a,b) => a.date.localeCompare(b.date));
        var inD = sortedForText[0].date;
        var outD = sortedForText[sortedForText.length - 1].date;
        var realOut = new Date(outD);
        realOut.setDate(realOut.getDate() + 1);
        outD = realOut.toISOString().split('T')[0];
        
        els.checkoutDatesInfo.textContent = EcoApi.formatDateShort(inD) + ' — ' + EcoApi.formatDateShort(outD) + ' (' + state.selectedDates.length + ' ноч' + (state.selectedDates.length === 1 ? 'ь' : (state.selectedDates.length >= 2 && state.selectedDates.length <= 4 ? 'и' : 'ей')) + ')';
      } else {
        els.checkoutDatesInfo.textContent = 'Не выбраны';
      }
    }

    // Если даты выбраны, запрашиваем точный расчет с сервера
    if (state.selectedDates.length > 0) {
      // Даты должны быть отсортированы
      var sortedDates = [...state.selectedDates].sort((a,b) => a.date.localeCompare(b.date));
      var check_out = sortedDates[sortedDates.length - 1].date; // Это последняя ночь. Выезд будет +1 день
      
      var outDate = new Date(check_out);
      outDate.setDate(outDate.getDate() + 1);
      check_out = outDate.toISOString().split('T')[0];

      try {
        state.currentCalc = {
          rent_price: rentSum,
          extras_price: extrasSum,
          total_price: rentSum + extrasSum
        };
      } catch (err) {
        console.error('Calculation error:', err);
      }
    } else {
      state.currentCalc = null;
    }
  }

  /**
   * Обновляет "Быстрый подбор"
   */
  
  if (els.quickGuests) els.quickGuests.addEventListener('change', updateQuickTotal);
  if (els.quickHouse) els.quickHouse.addEventListener('change', function() { selectCabin(this.value); });
  if (els.quickCheckIn) els.quickCheckIn.addEventListener('change', updateQuickTotal);
  if (els.quickCheckOut) els.quickCheckOut.addEventListener('change', updateQuickTotal);

  function updateQuickTotal() {
    var cabinId = els.quickHouse.value;
    var checkIn = els.quickCheckIn ? els.quickCheckIn.value : null;
    var checkOut = els.quickCheckOut ? els.quickCheckOut.value : null;
    
    if (!cabinId || !checkIn || !checkOut) {
      els.quickTotal.textContent = '—';
      return;
    }
    var cabin = state.cabins.find(function(c) { return c.c_id === cabinId || c.id === cabinId; });
    if (cabin) {
      // Calculate nights
      var d1 = new Date(checkIn);
      var d2 = new Date(checkOut);
      var nights = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
      if (nights <= 0 || isNaN(nights)) nights = 0;
      
      var rentSum = cabin.base_price * nights;
      // Add extra guests
      var guests = parseInt(els.quickGuests ? els.quickGuests.value : 2);
      var baseGuests = cabin.base_guests || cabin.capacity || 1;
      var extraGuestPrice = cabin.extra_guest_price || 0;
      if (guests > baseGuests && extraGuestPrice > 0 && nights > 0) {
        rentSum += (guests - baseGuests) * extraGuestPrice * nights;
      }
      
      els.quickTotal.textContent = nights > 0 ? EcoApi.formatPrice(rentSum) : '—';
    } else {
      els.quickTotal.textContent = '—';
    }
  }

  /**
   * Выбор домика
   */
  async function selectCabin(cabinId) {
    state.selectedCabinId = cabinId || "";
    els.quickHouse.value = cabinId || "";
    updateQuickTotal();
    setCheckoutGuests(els.checkoutGuests ? els.checkoutGuests.value : (els.quickGuests ? els.quickGuests.value : 2));
    
    var cabin = cabinId ? state.cabins.find(function(c) { return c.id === cabinId || c.c_id === cabinId; }) : null;
    if (calendar) {
      if (cabin) {
        await calendar.setCabin(cabin.id, cabin.name, cabin.base_price);
      } else {
        // If no cabin, just clear it
        await calendar.setCabin('', 'Домик не выбран', 0);
      }
    }
    
    var petsContainer = document.getElementById('checkoutPetsContainer');
    var petsCheckbox = document.getElementById('checkoutWithPets');
    if (petsContainer && petsCheckbox) {
      if (cabin && cabin.allow_pets) {
        petsContainer.style.display = 'flex';
        const petTypesContainer = document.getElementById('checkoutPetTypesContainer');
        const petDogLabel = document.getElementById('checkoutPetDogLabel');
        const petCatLabel = document.getElementById('checkoutPetCatLabel');
        if(petTypesContainer) {
          petTypesContainer.style.display = 'none';
          document.getElementById('checkoutPetDog').checked = false;
          document.getElementById('checkoutPetCat').checked = false;
          if(cabin.allowed_pet_types && cabin.allowed_pet_types.length > 0) {
            petDogLabel.style.display = cabin.allowed_pet_types.includes('dog') ? 'flex' : 'none';
            petCatLabel.style.display = cabin.allowed_pet_types.includes('cat') ? 'flex' : 'none';
          }
        }
        petsCheckbox.checked = false;
      } else {
        petsContainer.style.display = 'none';
        const petTypesContainer = document.getElementById('checkoutPetTypesContainer');
        if(petTypesContainer) petTypesContainer.style.display = 'none';
        petsCheckbox.checked = false;
      }
    }
    
    renderExtraServices();
    
    petsContainer = document.getElementById('checkoutPetsContainer');
    var withPetsCb = document.getElementById('checkoutWithPets');
    var dogLabel = document.getElementById('checkoutPetDogLabel');
    var catLabel = document.getElementById('checkoutPetCatLabel');
    var petTypesCont = document.getElementById('checkoutPetTypesContainer');
    if (petsContainer) {
      if (cabin && cabin.allow_pets) {
        petsContainer.style.display = 'flex';
        var allowed = cabin.allowed_pet_types || [];
        var allowDog = allowed.includes('dog');
        var allowCat = allowed.includes('cat');
        
        // If neither is explicitly allowed in JSON, maybe it's legacy where allow_pets=true meant both?
        // Let's assume if it's empty, we show both, OR if user selected them, we show what they selected.
        if (allowed.length === 0) { allowDog = true; allowCat = true; }
        
        if(dogLabel) dogLabel.style.display = allowDog ? 'flex' : 'none';
        if(catLabel) catLabel.style.display = allowCat ? 'flex' : 'none';
        
        if (withPetsCb && !withPetsCb.checked && petTypesCont) {
          petTypesCont.style.display = 'none';
        }
      } else {
        petsContainer.style.display = 'none';
        if(withPetsCb) withPetsCb.checked = false;
        if(petTypesCont) petTypesCont.style.display = 'none';
        var dCb = document.getElementById('checkoutPetDog');
        var cCb = document.getElementById('checkoutPetCat');
        if(dCb) dCb.checked = false;
        if(cCb) cCb.checked = false;
      }
    }

    updateCheckoutSummary();
  }

  /**
   * Отрисовка домиков
   */
  async function renderCabins() {
    if (!els.housesGrid) return;
    
    els.housesGrid.innerHTML = '';
    els.quickHouse.innerHTML = '<option value="">Любой домик</option>';

    let cabinsToRender = state.currentTagFilter === 'all'
      ? state.cabins
      : state.cabins.filter(c => (state.cabinTags[c.id] || []).includes(state.currentTagFilter));

    if (cabinsToRender.length === 0 && state.currentTagFilter !== 'all' && state.cabins.length > 0) {
      state.currentTagFilter = 'all';
      const filtersContainer = document.getElementById('cabins-filters');
      if (filtersContainer) {
        filtersContainer.querySelectorAll('.filter').forEach(function(filter) {
          filter.classList.toggle('active', filter.dataset.tag === 'all');
        });
      }
      cabinsToRender = state.cabins;
    }

    // Обновляем теги территории (названия домиков)
    const territoryTags = document.getElementById('territory-tags-container');
    if (territoryTags && state.cabins.length > 0) {
      territoryTags.innerHTML = state.cabins.map(c => `<span>${c.name}</span>`).join('');
    }

    if (cabinsToRender.length === 0) {
      els.housesGrid.innerHTML = '<p class="mobile-empty-state">Домики пока не загрузились. Обновите страницу или попробуйте чуть позже.</p>';
      if (els.calTitle) els.calTitle.textContent = 'Домики не загружены';
      if (els.calSubtitle) els.calSubtitle.textContent = 'Обновите страницу';
      return;
    }

    cabinsToRender.forEach(function (cabin, index) {
      // Получаем главное фото
      var mainImg = (cabin.images && cabin.images.length > 0) 
        ? cabin.images.find(img => img.category === 'main') || cabin.images[0] 
        : null;
      var mainImageUrl = mainImg && mainImg.url
        ? (window.EcoMedia ? window.EcoMedia.url(mainImg.url) : mainImg.url)
        : '';
      if (mainImageUrl) {
        var preloadImg = document.createElement('img');
        preloadImg.decoding = 'async';
        preloadImg.src = mainImageUrl;
        if (typeof preloadImg.decode === 'function') {
          preloadImg.decode().catch(function () {});
        }
      }
      var imageStyle = mainImageUrl ? '--img: url(' + encodeURI(String(mainImageUrl)).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29') + ');' : '';

      var article = document.createElement('article');
      article.className = 'house-card';
      article.innerHTML = `
        <div class="house-image" style="${imageStyle}"></div>
        <div class="house-content">
          <span class="house-num">${String(index + 1).padStart(2, '0')}</span>
          <h3>${cabin.name}</h3>
          <p>${cabin.description || ''}</p>
          <div class="house-meta">
            <span class="chip">до ${cabin.capacity} гостей</span>
            <span class="chip">от ${EcoApi.formatPrice(cabin.base_price)}</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="btn btn-primary select-cabin-btn" data-id="${cabin.id}" style="flex: 1;">Выбрать</button>
            <a href="/cabin.html?id=${cabin.id}" class="btn btn-ghost house-details-btn" style="flex: 1; min-height: 48px; border: 1px solid var(--line); border-radius: 6px; display: flex; align-items: center; justify-content: center; text-decoration: none;">Подробно</a>
          </div>
        </div>
      `;
      els.housesGrid.appendChild(article);
    });

    // Добавляем опции в селект только один раз при инициализации
    if (els.quickHouse.options.length <= 1) {
      state.cabins.forEach(function (cabin) {
        var option = document.createElement('option');
        option.value = cabin.id;
        option.textContent = cabin.name;
        els.quickHouse.appendChild(option);
      });
    }

      // Обработчики кнопок "Выбрать"
      document.querySelectorAll('.select-cabin-btn').forEach(function(btn) {
        btn.addEventListener('click', async function(e) {
          var cid = e.target.getAttribute('data-id');
          await selectCabin(cid);
          if (els.quickGuests) setCheckoutGuests(els.quickGuests.value);
          
          var quickIn = els.quickCheckIn ? els.quickCheckIn.value : null;
          var quickOut = els.quickCheckOut ? els.quickCheckOut.value : null;
          if (quickIn && quickOut && calendar) {
             if (typeof calendar.setSelection === 'function') {
             calendar.setSelection(quickIn, quickOut);
             }
          }
          
          // Force update summary just in case dates were populated
          updateCheckoutSummary();
          
          var calendarEl = document.querySelector('#calendar');
          if (calendarEl) {
            calendarEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });
    // Обработчик селекта быстрого выбора
    els.quickHouse.addEventListener('change', async function(e) {
      await selectCabin(e.target.value);
    });

    // Проверяем параметр в URL
    var urlParams = new URLSearchParams(window.location.search);
    var preselectId = urlParams.get('cabin');
    
    if (preselectId && state.cabins.find(c => c.id === preselectId)) {
      await selectCabin(preselectId);
      if (window.location.hash === '#calendar') {
        setTimeout(function() {
          document.querySelector('#calendar').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 300);
      }
    } else {
      // By default do NOT select any cabin!
      await selectCabin('');
    }
  }

  /**
   * Быстрый поиск свободных домиков
   */
  async function performQuickSearch() {
    var checkIn = els.quickCheckIn ? els.quickCheckIn.value : null;
    var checkOut = els.quickCheckOut ? els.quickCheckOut.value : null;
    var guests = els.quickGuests ? parseInt(els.quickGuests.value, 10) : 2;
    var houseId = els.quickHouse ? els.quickHouse.value : '';

    var filteredCabins = state.cabins;

    // Сначала фильтруем по вместимости и выбранному домику
    filteredCabins = filteredCabins.filter(function(c) {
      if (houseId && c.id !== houseId) return false;
      if (c.capacity < guests) return false;
      return true;
    });

    if (checkIn && checkOut) {
      if (els.btnQuickSearch) els.btnQuickSearch.textContent = 'Поиск...';
      try {
        var promises = filteredCabins.map(function(c) {
          return EcoApi.getAvailability(c.id, checkIn, checkOut);
        });
        var availabilities = await Promise.all(promises);
        
        filteredCabins = filteredCabins.filter(function(c, i) {
          var avail = availabilities[i];
          if (!avail || !avail.dates || avail.dates.length === 0) return false;
          // Проверяем, что все ночи с checkIn до checkOut (исключая checkOut саму ночь) доступны
          // Для простоты проверим, есть ли заблокированные даты (is_blocked = true) в диапазоне дат
          // Или просто доверимся getPrices/getAvailability (он не возвращает даты, которые заняты, но getAvailability возвращает status)
          // Подождите, getAvailability возвращает массив dates с available = true/false
          // Давайте проверим все dates (кроме выезда, так как он не ночует в день выезда)
          var checkOutDate = new Date(checkOut);
          var allAvailable = true;
          for (var d = 0; d < avail.dates.length; d++) {
             var dateObj = new Date(avail.dates[d].date);
             if (dateObj >= checkOutDate) continue;
             if (!avail.dates[d].available) {
               allAvailable = false;
               break;
             }
          }
          return allAvailable;
        });
      } catch (err) {
        console.error('Ошибка при поиске доступности', err);
      } finally {
        if (els.btnQuickSearch) els.btnQuickSearch.textContent = 'Найти свободные даты';
      }
    }

    if (els.housesSearchResult) {
      els.housesSearchResult.style.display = 'block';
      if (filteredCabins.length > 0) {
        var text = `Найдено ${filteredCabins.length} вариантов для ${guests} гостей` + (checkIn && checkOut ? ` с ${EcoApi.formatDateShort(checkIn)} по ${EcoApi.formatDateShort(checkOut)}.` : '.');
        text += ' Пролистайте ниже и выберите подходящий домик из предложенных вариантов.';
        els.housesSearchText.textContent = text;
      } else {
        els.housesSearchText.textContent = `К сожалению, по вашим параметрам не найдено свободных домиков. Попробуйте изменить даты поиска или количество гостей.`;
      }
    }

    // Перерисовываем сетку
    if (els.housesGrid) {
      els.housesGrid.innerHTML = '';
      if (filteredCabins.length === 0) {
        els.housesGrid.innerHTML = '<p style="grid-column: 1/-1; color: var(--muted);">Нет свободных вариантов.</p>';
      } else {
        filteredCabins.forEach(function (cabin, index) {
          var mainImg = (cabin.images && cabin.images.length > 0) 
            ? cabin.images.find(img => img.category === 'main') || cabin.images[0] 
            : null;
          var mainImageUrl = mainImg && mainImg.url
            ? (window.EcoMedia ? window.EcoMedia.url(mainImg.url) : mainImg.url)
            : '';
          var imageStyle = mainImageUrl ? '--img: url(' + encodeURI(String(mainImageUrl)).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29') + ');' : '';

          var article = document.createElement('article');
          article.className = 'house-card';
          article.innerHTML = `
            <div class="house-image" style="${imageStyle}"></div>
            <div class="house-content">
              <span class="house-num">${String(index + 1).padStart(2, '0')}</span>
              <h3>${cabin.name}</h3>
              <p>${cabin.description || ''}</p>
              <div class="house-meta">
                <span class="chip">до ${cabin.capacity} гостей</span>
                <span class="chip">от ${EcoApi.formatPrice(cabin.base_price)}</span>
              </div>
              <div style="display: flex; gap: 8px;">
                <button type="button" class="btn btn-primary select-cabin-btn" data-id="${cabin.id}" style="flex: 1;">Выбрать</button>
                <a href="/cabin.html?id=${cabin.id}" class="btn btn-ghost house-details-btn" style="flex: 1; min-height: 48px; border: 1px solid var(--line); border-radius: 6px; display: flex; align-items: center; justify-content: center; text-decoration: none;">Подробно</a>
              </div>
            </div>
          `;
          els.housesGrid.appendChild(article);
        });

        // Обработчики кнопок "Выбрать"
        document.querySelectorAll('.select-cabin-btn').forEach(function(btn) {
          btn.addEventListener('click', async function(e) {
            var cid = e.target.getAttribute('data-id');
            await selectCabin(cid);
            if (els.quickGuests) setCheckoutGuests(els.quickGuests.value);
            
            var quickIn = els.quickCheckIn ? els.quickCheckIn.value : null;
            var quickOut = els.quickCheckOut ? els.quickCheckOut.value : null;
            if (quickIn && quickOut && calendar) {
               if (typeof calendar.setSelection === 'function') {
                 calendar.setSelection(quickIn, quickOut);
               }
            }
            
            // Force update summary just in case dates were populated
            updateCheckoutSummary();
            
            var calendarEl = document.querySelector('#calendar');
            if (calendarEl) {
              calendarEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          });
        });
      }
    }

    // Скроллим к результатам
    var housesSection = document.querySelector('#houses');
    if (housesSection) {
      housesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function getGuestsLabel(count) {
    count = parseInt(count, 10) || 2;
    if (count === 1) return '1 гость';
    if (count >= 2 && count <= 4) return count + ' гостя';
    return count + ' гостей';
  }

  function getSelectedCabin() {
    return state.cabins.find(function(c) { return c.id === state.selectedCabinId; }) || null;
  }

  function getSelectedCabinCapacity() {
    var cabin = getSelectedCabin();
    return cabin ? Math.max(1, parseInt(cabin.capacity, 10) || 1) : 6;
  }

  function setCheckoutGuests(count) {
    var maxGuests = getSelectedCabinCapacity();
    count = Math.max(1, Math.min(maxGuests, parseInt(count, 10) || 2));
    if (els.checkoutGuests) els.checkoutGuests.value = String(count);
    var label = document.getElementById('checkoutGuestsLabel');
    if (label) label.textContent = getGuestsLabel(count);
    var guestsControl = document.getElementById('checkoutGuestsControl');
    if (guestsControl) {
      guestsControl.setAttribute('data-max-guests', String(maxGuests));
      guestsControl.setAttribute('title', 'Вместимость выбранного домика: ' + getGuestsLabel(maxGuests));
      var decreaseBtn = guestsControl.querySelector('[data-action="decrease"]');
      var increaseBtn = guestsControl.querySelector('[data-action="increase"]');
      if (decreaseBtn) decreaseBtn.disabled = count <= 1;
      if (increaseBtn) increaseBtn.disabled = count >= maxGuests;
    }
  }

  function resetQuickSearch() {
    if (els.quickCheckIn) els.quickCheckIn.value = '';
    if (els.quickCheckOut) els.quickCheckOut.value = '';
    if (els.quickHouse) els.quickHouse.value = '';
    if (els.quickGuests) els.quickGuests.value = '2';
    if (els.housesSearchResult) els.housesSearchResult.style.display = 'none';
    renderCabins();
  }

  /**
   * Отрисовка дополнительных услуг
   */
  function renderExtraServices() {
    if (!els.extrasContainer) return;

    els.extrasContainer.innerHTML = '';
    var disclosure = els.extrasContainer.closest('.booking-extras-disclosure');
    var cabinAmenities = Array.isArray(state.amenities[state.selectedCabinId])
      ? state.amenities[state.selectedCabinId]
      : [];
    var allowedServices = new Set(cabinAmenities.map(function(value) {
      return String(value || '').trim();
    }).filter(Boolean));

    var availableServices = state.extraServices.filter(function(service) {
      var isVisible = service.is_active !== false && service.status !== 'Скрыта' && service.status !== 'hidden';
      var isAssigned = allowedServices.has(String(service.id || '').trim()) ||
        allowedServices.has(String(service.name || '').trim());
      return isVisible && isAssigned;
    });

    if (disclosure) disclosure.hidden = availableServices.length === 0;
    if (availableServices.length === 0) {
      return;
    }

    availableServices.forEach(function (service) {
      var label = document.createElement('label');
      label.className = 'extra-chip';
      
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'extra-checkbox';
      input.value = service.price;
      input.dataset.id = service.id;
      
      input.addEventListener('change', updateCheckoutSummary);

      var text = document.createTextNode(' ' + service.name + ' · ' + EcoApi.formatPrice(service.price));
      
      label.appendChild(input);
      label.appendChild(text);
      
      els.extrasContainer.appendChild(label);
    });
  }

  /**
   * Инициализация
   */
  async function init() {
    try {
      setAppLoading('', '');
      if (els.calTitle) els.calTitle.textContent = 'Загрузка...';

    if (navigator.onLine === false) {
      throw new TypeError('OFFLINE');
    }

    // Страница откроется только после успешных обязательных ответов.
    var results = await Promise.all([
      fetchRequiredApiData('/api/cabins'),
      fetchRequiredApiData('/api/extra-services'),
      fetchRequiredApiData('/api/settings'),
      fetchRequiredApiData('/api/amenities'),
      fetchRequiredApiData('/api/mainpage'),
      fetchRequiredApiData('/api/tags'),
      fetchRequiredApiData('/api/cabin-tags', false)
    ]);

    updateSplashBrand(results[4]);

    if (results[2] && results[2].maintenanceMode) {
      document.getElementById('app-loading-title').textContent = 'Сайт находится на техническом обслуживании';
      document.body.classList.add('maintenance-mode');
      document.getElementById('app-loading-text').textContent = 'Пожалуйста, зайдите позже.';
      var retryBtn = document.getElementById('app-loading-retry');
      if (retryBtn) retryBtn.style.display = 'none';
      
      // Make sure chat is visible during maintenance mode
      var chatWidget = document.getElementById('chat-widget');
      if (chatWidget) {
        chatWidget.style.zIndex = '999999';
      }
      var chatToggle = document.getElementById('chat-toggle');
      if (chatToggle) {
        chatToggle.style.zIndex = '999999';
      }

      document.body.classList.add('app-loading-active');
      return;
    }

    state.cabins = Array.isArray(results[0]) ? results[0] : [];
    state.extraServices = Array.isArray(results[1]) ? results[1] : [];
    state.settings = results[2] || state.settings;
    state.amenities = results[3] || {};
    state.mainpage = results[4] || {};
    state.tags = Array.isArray(results[5]) ? results[5] : [];
    state.cabinTags = results[6] || {};

    // Восстанавливаем привязки из записи объекта, если историческое хранилище ещё не синхронизировано.
    state.cabins.forEach(function(cabin) {
      if ((!Array.isArray(state.amenities[cabin.id]) || state.amenities[cabin.id].length === 0)
          && Array.isArray(cabin.amenities)) {
        state.amenities[cabin.id] = cabin.amenities;
      }
      if ((!Array.isArray(state.cabinTags[cabin.id]) || state.cabinTags[cabin.id].length === 0)
          && Array.isArray(cabin.tags)) {
        state.cabinTags[cabin.id] = cabin.tags;
      }
    });

    if (state.settings.siteTheme) {
      document.body.classList.remove('theme-dark', 'theme-light', 'theme-light-green', 'theme-dark-grey', 'theme-luxury-glass');
      if (state.settings.siteTheme !== 'theme-dark') {
        document.body.classList.add(state.settings.siteTheme);
      }
      try { localStorage.setItem('siteTheme', state.settings.siteTheme); } catch(e) {}
    }

    if (window.EcoHolidayThemes) {
      window.EcoHolidayThemes.apply(state.settings.siteSubtheme, state.settings.siteSubthemeParticles);
    }

    const statCabinsCount = document.getElementById('stat-cabins-count');
    if (statCabinsCount) {
      statCabinsCount.textContent = state.cabins.length;
    }

    applyObjectTerminology(document.body);
    watchObjectTerminology();
    applyMainpageSettings();
    renderTagsFilter();

    // Обновляем текст заезда/выезда на странице
    var checkoutInfoEl = document.getElementById('checkout-time-info');
    if (checkoutInfoEl) {
      checkoutInfoEl.textContent = 'Заезд с ' + ((state.settings && state.settings.checkInTime) || '16:00') + ', выезд до ' + ((state.settings && state.settings.checkOutTime) || '14:00') + ' (МСК). Выберите услуги — сумма обновится автоматически.';
    }

    // Инициализация календаря
    if (window.EcoCalendar && els.calGrid) {
      calendar = new window.EcoCalendar({
        gridEl: els.calGrid,
        titleEl: els.calTitle,
        subtitleEl: els.calSubtitle,
        prevBtn: els.calPrev,
        nextBtn: els.calNext,
        onSelectionChange: function (checkIn, checkOut, selectedDates, animationMs) {
          state.selectedDates = selectedDates || [];
          updateCheckoutSummary();
          
          
          
          scrollToCheckoutAfterDateSelection(checkIn, checkOut, animationMs);
        }
      });
    }

    await renderCabins();
    renderExtraServices();

    if (els.btnQuickSearch) {
      els.btnQuickSearch.addEventListener('click', performQuickSearch);
    }
    if (els.btnResetSearch) {
      els.btnResetSearch.addEventListener('click', resetQuickSearch);
    }
    
    // Ограничение даты выезда
    if (els.quickCheckIn && els.quickCheckOut) {
      var todayStr = window.EcoApi ? window.EcoApi.toDateString(new Date()) : new Date().toISOString().split('T')[0];
      els.quickCheckIn.min = todayStr;
      
      els.quickCheckIn.addEventListener('change', function() {
        if (els.quickCheckIn.value) {
          var checkInDate = new Date(els.quickCheckIn.value + 'T00:00:00');
          checkInDate.setDate(checkInDate.getDate() + 1);
          var nextDayStr = checkInDate.toISOString().split('T')[0];
          els.quickCheckOut.min = nextDayStr;
          
          if (els.quickCheckOut.value && els.quickCheckOut.value < nextDayStr) {
            els.quickCheckOut.value = nextDayStr;
          }
        } else {
          els.quickCheckOut.min = todayStr;
        }
      });
    }

    if (els.checkoutGuests) {
      setCheckoutGuests(els.checkoutGuests.value || (els.quickGuests ? els.quickGuests.value : 2));
    }
    var guestsControl = document.getElementById('checkoutGuestsControl');
    if (guestsControl) {
      guestsControl.addEventListener('click', function(e) {
        var btn = e.target.closest('.guest-stepper-btn');
        if (!btn || !els.checkoutGuests) return;
        var next = parseInt(els.checkoutGuests.value, 10) || 2;
        next += btn.dataset.action === 'increase' ? 1 : -1;
        setCheckoutGuests(next);
        updateCheckoutSummary();
      });
    }

    const btnSubmit = document.getElementById('submitBookingBtn');
    const guestNameInput = document.getElementById('guestName');
    const guestPhoneInput = document.getElementById('guestPhone');

    function clearBookingFieldError(input) {
      if (input == null) return;
      input.classList.remove('input-invalid');
      input.removeAttribute('aria-invalid');
      var hintId = input.getAttribute('aria-describedby');
      if (hintId) {
        var hint = document.getElementById(hintId);
        if (hint) hint.remove();
        input.removeAttribute('aria-describedby');
      }
    }

    const petCheckbox = document.getElementById('checkoutWithPets');
    if (petCheckbox) {
      petCheckbox.addEventListener('change', function() {
        const typesContainer = document.getElementById('checkoutPetTypesContainer');
        if (typesContainer) {
          typesContainer.style.display = this.checked ? 'flex' : 'none';
        }
        if (!this.checked) {
          const dog = document.getElementById('checkoutPetDog');
          const cat = document.getElementById('checkoutPetCat');
          if(dog) dog.checked = false;
          if(cat) cat.checked = false;
        }
        updateCheckoutSummary();
      });
    }
    const dogCb = document.getElementById('checkoutPetDog');
    const catCb = document.getElementById('checkoutPetCat');
    if(dogCb) dogCb.addEventListener('change', updateCheckoutSummary);
    if(catCb) catCb.addEventListener('change', updateCheckoutSummary);


    function showBookingFieldError(input, message) {
      if (input == null) return;
      clearBookingFieldError(input);
      var hint = document.createElement('span');
      hint.id = input.id + '-required-hint';
      hint.className = 'booking-field-hint';
      hint.setAttribute('role', 'alert');
      hint.textContent = message;
      input.classList.add('input-invalid');
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', hint.id);
      input.insertAdjacentElement('afterend', hint);
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(function () {
        try {
          input.focus({ preventScroll: true });
        } catch (error) {
          input.focus();
        }
      }, 320);
    }

    if (guestNameInput) {
      guestNameInput.addEventListener('input', function () {
        clearBookingFieldError(guestNameInput);
      });
    }
    if (guestPhoneInput) {
      guestPhoneInput.addEventListener('input', function () {
        clearBookingFieldError(guestPhoneInput);
      });
    }
    if (btnSubmit) btnSubmit.disabled = false;

    // Обработка отправки формы бронирования
    const checkoutForm = document.getElementById('checkoutForm');
    if (checkoutForm) {
      checkoutForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        if (guestNameInput == null || guestNameInput.value.trim() === '') {
          showBookingFieldError(guestNameInput, 'Введите имя');
          return;
        }
        if (guestPhoneInput == null || guestPhoneInput.value.trim() === '') {
          showBookingFieldError(guestPhoneInput, 'Введите телефон');
          return;
        }


        if (!state.currentCalc) {
          window.showToast('Пожалуйста, выберите даты в календаре', 'error');
          return;
        }
        const withPetsCb = document.getElementById('checkoutWithPets');
        if (withPetsCb && withPetsCb.checked) {
          const dogCb = document.getElementById('checkoutPetDog');
          const catCb = document.getElementById('checkoutPetCat');
          const hasDog = dogCb && dogCb.checked;
          const hasCat = catCb && catCb.checked;
          
          if (!hasDog && !hasCat) {
            alert('Пожалуйста, выберите тип питомца (собаку или кошку). Это обязательно для бронирования.');
            const typesContainer = document.getElementById('checkoutPetTypesContainer');
            if (typesContainer) {
              typesContainer.style.border = '2px solid red';
              typesContainer.style.padding = '8px';
              typesContainer.style.backgroundColor = 'rgba(255, 0, 0, 0.05)';
              typesContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
              setTimeout(() => {
                typesContainer.style.border = '';
                typesContainer.style.padding = '';
                typesContainer.style.backgroundColor = '';
              }, 4000);
            }
            return;
          }
        }


        var selectedCabinForSubmit = getSelectedCabin();
        var guestsForSubmit = els.checkoutGuests ? (parseInt(els.checkoutGuests.value, 10) || 2) : 2;
        var maxGuestsForSubmit = selectedCabinForSubmit ? (parseInt(selectedCabinForSubmit.capacity, 10) || 1) : 6;
        if (selectedCabinForSubmit && guestsForSubmit > maxGuestsForSubmit) {
          setCheckoutGuests(maxGuestsForSubmit);
          window.showToast('В выбранном домике максимум ' + getGuestsLabel(maxGuestsForSubmit), 'error');
          return;
        }

        const btn = document.getElementById('submitBookingBtn');
        const originalText = btn.textContent;
        btn.textContent = 'Отправка...';
        btn.disabled = true;

        var checkboxes = document.querySelectorAll('.extra-checkbox');
        var selectedExtras = [];
        checkboxes.forEach(function (cb) {
          if (cb.checked) {
            selectedExtras.push(cb.dataset.id);
          }
        });

        // Даты
        var sortedDates = [...state.selectedDates].sort((a,b) => a.date.localeCompare(b.date));
        var check_in = sortedDates[0].date;
        var check_out = sortedDates[sortedDates.length - 1].date;
        var outDate = new Date(check_out);
        outDate.setDate(outDate.getDate() + 1);
        check_out = outDate.toISOString().split('T')[0];

        var commentField = document.getElementById('guestComment').value.trim();
        var guestCount = els.checkoutGuests ? els.checkoutGuests.value : 2;

        const payload = {
          cabin_id: state.selectedCabinId,
          check_in: check_in,
          check_out: check_out,
          guest_name: guestNameInput.value.trim(),
          guest_phone: guestPhoneInput.value.trim(),
          guest_telegram: document.getElementById('guestTelegram').value.trim(),
          guests_count: Number(guestCount) || 2,
          with_pets: document.getElementById('checkoutWithPets') ? document.getElementById('checkoutWithPets').checked : false,
          pet_types: [document.getElementById('checkoutPetDog')?.checked ? 'dog' : null, document.getElementById('checkoutPetCat')?.checked ? 'cat' : null].filter(Boolean),
          comment: commentField,
          total_price: state.currentCalc ? state.currentCalc.total_price : 0,
          extras: selectedExtras,
          chat_token: localStorage.getItem('eco_chat_token')
        };

        try {
          const res = await fetch('/api/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const data = await res.json();
          if (data.success) {
            if (typeof window.reachGoal === 'function') {
              window.reachGoal('booking_submit', { cabin_id: state.selectedCabinId, price: payload.total_price });
            }
            sessionStorage.setItem('lastBooking', JSON.stringify(data.data));
            sessionStorage.setItem('lastBookingPayload', JSON.stringify(payload));
            window.location.href = `/success.html`;
          } else {
            throw new Error(data.error);
          }
        } catch (err) {
          console.error(err);
          window.showToast(err.message || 'Произошла ошибка при отправке заявки', 'error');
        } finally {
          btn.textContent = originalText;
          btn.disabled = false;
        }
      });
    }

      await waitForSplashMinimum();
      hideAppLoading();
      var directParams = new URLSearchParams(window.location.search);
      var directCabin = directParams.get('cabin');
      if (window.location.hash === '#calendar' || directCabin) {
        requestAnimationFrame(function () {
          setTimeout(function () {
            var calEl = document.querySelector('#calendar');
            if (calEl) calEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        });
      }
      if (state.cabins.length === 0 && window.showToast) {
        window.showToast('В базе данных пока нет активных домиков. Добавьте их в админ-панели.', 'error');
      }
    } catch (err) {
      console.error('[main] Ошибка инициализации:', err);
      await waitForSplashMinimum();
      var offline = isConnectionError(err);
      showAppLoadingError(
        offline
          ? 'Проверьте подключение к интернету и повторите загрузку.'
          : 'Данные пока недоступны. Повторите попытку немного позже.',
        offline
      );
    }
  }


  function setOptionalText(id, value, fallback) {
    const el = document.getElementById(id);
    if (!el) return;
    const text = String(value || '').trim();
    el.textContent = text || fallback;
  }

  function getDefaultMainpageFeatures() {
    return [
      { title: 'Преимущество 1', subtitle: 'Здесь администратор заполняет название, описание и фото первого преимущества.', image_url: '', placeholder: true },
      { title: 'Преимущество 2', subtitle: 'Здесь выводится второй пункт из блока «Почему здесь хорошо».', image_url: '', placeholder: true },
      { title: 'Преимущество 3', subtitle: 'Здесь выводится третий пункт: текст и изображение из админки.', image_url: '', placeholder: true },
      { title: 'Преимущество 4', subtitle: 'Здесь выводится четвертый пункт преимуществ на главной странице.', image_url: '', placeholder: true }
    ];
  }

  function renderMainpageFeatures(features) {
    const fgrid = document.getElementById('features-grid');
    const container = document.getElementById('features-main-image');
    const realFeatures = Array.isArray(features)
      ? features.filter(function(f) { return f && (f.title || f.subtitle || f.image_url); })
      : [];
    const list = realFeatures.length ? realFeatures : getDefaultMainpageFeatures();

    if (fgrid) {
      fgrid.innerHTML = list.map(function(f, index) {
        const hasIcon = !!f.icon;
        const hasImage = !!f.image_url;
        let iconHtml = '';
        
        if (hasIcon) {
          iconHtml = '<div style="width: 48px; height: 48px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; margin-bottom: 16px; color: var(--gold); box-shadow: 0 4px 12px rgba(0,0,0,0.1);"><i data-lucide="' + mainpageEscapeHtml(f.icon) + '"></i></div>';
        } else if (hasImage) {
          iconHtml = '<div style="background-image:url(\'' + mainpageEscapeHtml(mainpageMediaUrl(f.image_url)) + '\');background-size:cover;background-position:center;border-radius:50%;width:48px;height:48px;margin-bottom:16px;"></div>';
        } else {
          iconHtml = '<div>' + (index + 1) + '</div>';
        }

        return '<div class="feature-item' + (f.placeholder ? ' review-placeholder' : '') + '">' +
          iconHtml +
          '<h3>' + mainpageEscapeHtml(f.title || ('Преимущество ' + (index + 1))) + '</h3>' +
          '<p>' + mainpageEscapeHtml(f.subtitle || 'Здесь администратор заполняет описание преимущества.') + '</p>' +
        '</div>';
      }).join('');
      
      if (window.lucide) {
        setTimeout(function() { window.lucide.createIcons({ root: fgrid }); }, 0);
      }
    }

    const featureImages = realFeatures.map(function(f) { return mainpageMediaUrl(f.image_url); }).filter(Boolean);
    if (container) {
      container.innerHTML = '';
      if (!featureImages.length) {
        container.style.backgroundImage = 'none';
        container.innerHTML = '<div style="height:100%;min-height:260px;display:grid;place-items:center;text-align:center;padding:24px;color:var(--muted);border:1px dashed var(--line);border-radius:12px;background:rgba(237,228,214,.025);">Здесь будет главное фото или слайдшоу из изображений преимуществ.</div>';
        return;
      }
      featureImages.forEach(function(img, i) {
        const div = document.createElement('div');
        div.style.position = 'absolute';
        div.style.top = '0';
        div.style.left = '0';
        div.style.width = '100%';
        div.style.height = '100%';
        div.style.backgroundImage = "url('" + img + "')";
        div.style.backgroundSize = 'cover';
        div.style.backgroundPosition = 'center';
        div.style.transition = 'opacity 1s ease-in-out';
        div.style.opacity = i === 0 ? '1' : '0';
        div.style.borderRadius = 'inherit';
        container.appendChild(div);
      });
      if (featureImages.length > 1) {
        if (window.featuresSlideInterval) clearInterval(window.featuresSlideInterval);
        let currentIdx = 0;
        let featuresVisible = true;
        if ('IntersectionObserver' in window) {
          const featuresObserver = new IntersectionObserver(function(entries) {
            featuresVisible = entries.some(function(entry) { return entry.isIntersecting; });
          }, { rootMargin: '160px 0px' });
          featuresObserver.observe(container);
        }

        window.featuresSlideInterval = setInterval(function() {
          if (featuresVisible === false || document.hidden) return;
          container.children[currentIdx].style.opacity = '0';
          currentIdx = (currentIdx + 1) % featureImages.length;
          container.children[currentIdx].style.opacity = '1';
        }, 4000);
      }
    }
  }

  function getDefaultTerritoryText() {
    return {
      title: 'Заголовок блока территории',
      desc: 'Здесь администратор описывает территорию: лес, озеро, приватность, расстояния между домиками и зоны отдыха.',
      side_title: 'Заголовок правого блока',
      items: [
        { title: 'Пункт правого блока 1', desc: 'Эти три пункта выводятся в блоке «Что рядом» на главной странице.' },
        { title: 'Пункт правого блока 2', desc: 'Здесь администратор заполняет название и описание второго пункта.' },
        { title: 'Пункт правого блока 3', desc: 'Здесь администратор заполняет название и описание третьего пункта.' }
      ]
    };
  }
  // --- Главная страница (CMS) ---
  function mountBrandLogo(target, url, label) {
    if (!target) return;
    target.replaceChildren();
    target.classList.remove('has-image', 'logo-fallback');

    if (!url) {
      target.style.display = 'none';
      return;
    }

    var fallbackText = String(label || 'Платформа для аренды')
      .split(/[\s-]+/)
      .filter(Boolean)
      .map(function (part) { return part.charAt(0); })
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'EG';
    var displayUrl = window.EcoMedia ? window.EcoMedia.url(url) : url;
    var image = document.createElement('img');
    image.src = displayUrl;
    image.alt = 'Логотип ' + (label || 'Название проекта');
    image.decoding = 'async';
    image.loading = target.id === 'main-logo-img' ? 'eager' : 'lazy';
    if (target.id === 'main-logo-img') image.fetchPriority = 'high';
    image.addEventListener('load', function () {
      target.classList.add('has-image');
    });
    image.addEventListener('error', function () {
      target.replaceChildren();
      target.textContent = fallbackText;
      target.classList.remove('has-image');
      target.classList.add('logo-fallback');
    });

    target.appendChild(image);
    target.style.display = 'flex';
    target.classList.add('has-image');
  }

  function normalizeGlobalBgDimming(value) {
    const parsed = Number(value);
    return Math.min(85, Math.max(0, Number.isFinite(parsed) ? Math.round(parsed) : 65));
  }

  var yandexMapsApiPromise = null;

  function loadYandexMapsApi() {
    if (window.ymaps) return Promise.resolve(window.ymaps);
    if (yandexMapsApiPromise) return yandexMapsApiPromise;

    yandexMapsApiPromise = new Promise(function(resolve, reject) {
      var existing = document.getElementById('yandex-maps-api');
      var script = existing || document.createElement('script');
      var handleLoad = function() {
        if (window.ymaps) resolve(window.ymaps);
        else reject(new Error('API Яндекс.Карт не инициализирован'));
      };
      var handleError = function() {
        reject(new Error('Не удалось загрузить API Яндекс.Карт'));
      };

      script.addEventListener('load', handleLoad, { once: true });
      script.addEventListener('error', handleError, { once: true });
      if (existing) return;

      script.id = 'yandex-maps-api';
      script.src = 'https://api-maps.yandex.ru/2.1/?lang=ru_RU';
      script.async = true;
      document.head.appendChild(script);
    });

    return yandexMapsApiPromise;
  }

  function renderContactMap(mapc, mapCode) {
    var coords = String(mapCode || '').split(',').map(function(value) {
      return Number(value.trim());
    });
    var validCoords = coords.length === 2 && coords.every(Number.isFinite);
    if (validCoords === false) {
      mapc.style.display = 'none';
      return;
    }

    mapc.style.display = 'block';
    mapc.replaceChildren();

    mapc.dataset.mapMode = 'interactive';
    mapc.textContent = 'Карта загружается…';

    var activateMap = function() {
      if (mapc.dataset.mapInitialized === 'true') return;
      mapc.dataset.mapInitialized = 'true';
      loadYandexMapsApi()
        .then(function(ymapsApi) {
          ymapsApi.ready(function() {
            mapc.replaceChildren();
            var map = new ymapsApi.Map(mapc, {
              center: coords,
              zoom: 14,
              controls: ['zoomControl', 'fullscreenControl']
            });
            var placemark = new ymapsApi.Placemark(coords, {
              balloonContent: 'Мы здесь!'
            }, {
              preset: 'islands#redIcon'
            });
            map.geoObjects.add(placemark);
            map.behaviors.disable('scrollZoom');
          });
        })
        .catch(function(error) {
          mapc.dataset.mapInitialized = 'false';
          mapc.textContent = 'Не удалось загрузить карту';
          console.error('[main] Карта не загрузилась:', error.message);
        });
    };

    if ('IntersectionObserver' in window) {
      var mapObserver = new IntersectionObserver(function(entries, observer) {
        if (entries.some(function(entry) { return entry.isIntersecting; })) {
          observer.disconnect();
          activateMap();
        }
      }, { rootMargin: '320px 0px' });
      mapObserver.observe(mapc);
    } else {
      activateMap();
    }
  }

  function applyMainpageSettings() {
    const data = state.mainpage;
    if (!data || Object.keys(data).length === 0) return;

    // Глобальный фон: натуральные цвета под нейтральным затемнением.
    const globalBg = document.getElementById('global-bg');
    const globalDimming = normalizeGlobalBgDimming(data.global_bg_dimming);
    document.body.style.setProperty('--global-bg-tint-center', (globalDimming / 100).toFixed(2));
    document.body.style.setProperty('--global-bg-tint-edge', (Math.min(96, globalDimming + 12) / 100).toFixed(2));
    if (globalBg && data.global_bg_url) {
      globalBg.style.backgroundImage = `url('${mainpageMediaUrl(data.global_bg_url)}')`;
      globalBg.style.backgroundSize = 'cover';
      globalBg.style.backgroundPosition = 'center center';
      globalBg.style.backgroundRepeat = 'no-repeat';
      globalBg.style.filter = 'none';
      globalBg.style.opacity = '1';
      document.body.classList.add('has-global-background');
    } else {
      document.body.classList.remove('has-global-background');
      if (globalBg) {
        globalBg.style.backgroundImage = 'none';
        globalBg.style.opacity = '0';
      }
    }

    // Логотип
    if (data.logo) {
      const logoEl = document.getElementById('main-logo-img');
      const footerLogoEl = document.getElementById('footer-brand-mark');
      mountBrandLogo(logoEl, data.logo.url, data.logo.text);
      mountBrandLogo(footerLogoEl, data.logo.url, data.logo.text);
      if (data.logo.url) {
        var displayLogoUrl = window.EcoMedia ? window.EcoMedia.url(data.logo.url) : data.logo.url;
        var favicon = document.querySelector('link[rel="icon"]');
        if (!favicon) {
          favicon = document.createElement('link');
          favicon.rel = 'icon';
          document.head.appendChild(favicon);
        }
        favicon.href = displayLogoUrl;

      }
      if (data.logo.text) {
        const textEl = document.getElementById('main-logo-text');
        const footerTextEl = document.getElementById('footer-brand-name');
        if (textEl) textEl.textContent = data.logo.text;
        if (footerTextEl) footerTextEl.textContent = data.logo.text;
        const topMetaEl = document.getElementById('top-meta-hostname');
        if (topMetaEl) topMetaEl.textContent = data.logo.text;
      }
    }

    // Hero
    if (data.hero) {
      setSplitLeadWords('hero-title', data.hero.title, 'Заголовок главного экрана', 2);
      if (data.hero.background_url) {
        const heroSection = document.getElementById('hero-section');
        heroSection.style.backgroundImage = `linear-gradient(rgba(var(--photo-scrim-rgb, var(--bg-rgb)), var(--hero-scrim-top-a, 0.45)), rgba(var(--photo-scrim-rgb, var(--bg-rgb)), var(--hero-scrim-bot-a, 0.75))), url('${mainpageMediaUrl(data.hero.background_url)}')`;
        heroSection.style.backgroundSize = 'cover';
        heroSection.style.backgroundPosition = 'center';
        heroSection.style.backgroundRepeat = 'no-repeat';
      }
      
      const heroDescEl = document.getElementById('hero-desc');
      if (heroDescEl) {
        let suffixText = data.hero.desc;
        if (!suffixText) {
          heroDescEl.textContent = 'Здесь администратор заполняет описание главного экрана: формат отдыха, главные преимущества и атмосферу места.';
        } else {
          let prefixText = (data.logo && data.logo.text) ? data.logo.text : 'Название из админки';
          suffixText = suffixText.replace(/^[—\-\s]+/, '');
          heroDescEl.textContent = `${prefixText} — ${suffixText}`;
        }
      }
    }
    if (data.marquee && data.marquee.text) {
      document.getElementById('hero-kicker').textContent = data.marquee.text;
      const marqStr = (data.marquee.text + ' · ').repeat(5);
      const marqueeContainer = document.getElementById('marquee-container');
      if (marqueeContainer) {
        const configuredDuration = Number(data.marquee.duration);
        const desktopDuration = Number.isFinite(configuredDuration)
          ? Math.min(120, Math.max(20, configuredDuration))
          : 55;
        const mobileDuration = Math.min(160, Math.round(desktopDuration * 1.36));
        marqueeContainer.style.setProperty('--marquee-duration', desktopDuration + 's');
        marqueeContainer.style.setProperty('--marquee-mobile-duration', mobileDuration + 's');
        marqueeContainer.replaceChildren();
        for (let index = 0; index < 3; index += 1) {
          const segment = document.createElement('span');
          segment.textContent = marqStr;
          marqueeContainer.appendChild(segment);
        }
      }
    }

    // О месте
    if (data.about) {
      setOptionalText('about-title', data.about.title, 'Заголовок блока «О месте»');
      
      const aboutDescEl = document.getElementById('about-desc');
      if (aboutDescEl) {
        let suffixText = data.about.desc;
        if (!suffixText) {
          aboutDescEl.textContent = 'Здесь администратор заполняет текст о месте: что находится рядом, какой формат отдыха, чем территория отличается от обычной базы.';
        } else {
          let prefixText = (data.logo && data.logo.text) ? data.logo.text : 'Название из админки';
          suffixText = suffixText.replace(/^[—\-\s]+/, '');
          aboutDescEl.textContent = `${prefixText} — ${suffixText}`;
        }
      }
      
      const videoSection = document.getElementById('about-video-section');
      const videoPanel = videoSection ? videoSection.querySelector('.video-panel') : null;
      if (videoPanel) {
        videoPanel.classList.remove('media-loaded', 'media-load-error');
        // Убираем старое видео
        const oldMedia = videoPanel.querySelector('iframe, video, div[style*="rgba(29, 23, 18"]');
        if (oldMedia) {
            videoPanel.querySelectorAll('iframe, video, div[style*="rgba(29, 23, 18"]').forEach(e => e.remove());
        }

        const playBtn = document.getElementById('playVideoBtn');

        if (!data.about.video_file_url && !data.about.video_url) {
          // Если видео вообще нет, не показываем старую демо-картинку из верстки.
          videoPanel.style.backgroundImage = 'none';
          videoPanel.style.backgroundSize = '';
          videoPanel.style.backgroundPosition = '';
          if (playBtn) playBtn.style.display = 'none';
        } else {
          videoPanel.style.backgroundImage = 'none';
          
          if (data.about.video_autoplay) {
            if (playBtn) playBtn.style.display = 'none';
            videoPanel.style.position = 'relative';
            videoPanel.style.overflow = 'hidden';

            if (data.about.video_file_url) {
              const vid = document.createElement('video');
              vid.src = window.EcoMedia ? window.EcoMedia.url(data.about.video_file_url) : data.about.video_file_url;
              vid.autoplay = true;
              vid.loop = true;
              vid.muted = true;
              vid.playsInline = true;
              vid.preload = 'auto';
              // Важно для iOS и многих браузеров:
              vid.setAttribute('muted', '');
              vid.setAttribute('playsinline', '');
              vid.setAttribute('autoplay', '');
              vid.style.width = '100%';
              vid.style.height = '100%';
              vid.style.objectFit = 'cover';
              vid.style.position = 'absolute';
              vid.style.top = '0';
              vid.style.left = '0';
              vid.style.display = 'block';
              vid.style.border = 'none';
              vid.style.zIndex = '0';
              vid.style.pointerEvents = 'none';
              vid.addEventListener('canplay', function () {
                videoPanel.classList.add('media-loaded');
                videoPanel.classList.remove('media-load-error');
              }, { once: true });
              vid.addEventListener('error', function () {
                videoPanel.classList.add('media-load-error');
                if (playBtn) playBtn.style.display = '';
              }, { once: true });
              
              // Темный фильтр поверх видео
              const overlay = document.createElement('div');
              overlay.style.position = 'absolute';
              overlay.style.inset = '0';
              overlay.style.background = 'rgba(29, 23, 18, 0.4)';
              overlay.style.zIndex = '1';
              
              // Логика обрезки по времени
              let vStart = parseFloat(data.about.video_start) || 0;
              let vEnd = parseFloat(data.about.video_end) || 0;
              if (vStart > 0 || vEnd > 0) {
                 vid.addEventListener('timeupdate', () => {
                   if (vEnd > 0 && vid.currentTime >= vEnd) {
                     vid.currentTime = vStart;
                   }
                 });
                 vid.addEventListener('loadedmetadata', () => {
                   if (vStart > 0) vid.currentTime = vStart;
                 });
              }
              videoPanel.appendChild(vid);
              videoPanel.appendChild(overlay);
              vid.load();
              vid.play().catch(function () {
                // На устройствах со строгой политикой autoplay оставляем кадр
                // видео и кнопку для ручного открытия ролика.
                if (playBtn) playBtn.style.display = '';
              });
            } else if (data.about.video_url) {
              let vUrl = data.about.video_url;
              const iframeMatch = vUrl.match(/src=["'](.*?)["']/);
              if (iframeMatch && iframeMatch[1]) vUrl = iframeMatch[1];

              const ytMatch = vUrl.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/);
              const ytId = (ytMatch && ytMatch[2].length === 11) ? ytMatch[2] : null;
              
              const vkMatch = vUrl.match(/(?:vkvideo\.ru|vk\.com)\/video([-0-9]+)_([0-9]+)/);
              
              let finalUrl = vUrl;
              if (ytId) {
                 finalUrl = `https://www.youtube.com/embed/${ytId}?autoplay=1&loop=1&mute=1&playlist=${ytId}&controls=0&disablekb=1&modestbranding=1`;
                 if (data.about.video_start) finalUrl += `&start=${data.about.video_start}`;
                 if (data.about.video_end) finalUrl += `&end=${data.about.video_end}`;
              } else if (vkMatch) {
                 finalUrl = `https://vk.com/video_ext.php?oid=${vkMatch[1]}&id=${vkMatch[2]}&autoplay=1&loop=1&muted=1`;
                 if (data.about.video_start) finalUrl += `&t=${data.about.video_start}`;
              } else {
                 finalUrl += (vUrl.includes('?') ? '&' : '?') + 'autoplay=1&loop=1&mute=1&muted=1';
                 if (data.about.video_start) finalUrl += `&t=${data.about.video_start}`;
              }

              const iframe = document.createElement('iframe');
              iframe.src = finalUrl;
              iframe.style.width = '100%';
              iframe.style.height = '100%';
              iframe.style.position = 'absolute';
              iframe.style.top = '0';
              iframe.style.left = '0';
              iframe.style.zIndex = '0';
              iframe.style.pointerEvents = 'none'; // Запрещаем клики
              iframe.frameBorder = '0';
              iframe.allow = 'autoplay; fullscreen; picture-in-picture';
              
              const overlay = document.createElement('div');
              overlay.style.position = 'absolute';
              overlay.style.inset = '0';
              overlay.style.background = 'rgba(29, 23, 18, 0.4)';
              overlay.style.zIndex = '1';

              videoPanel.appendChild(iframe);
              videoPanel.appendChild(overlay);
            }
          } else {
            if (playBtn) playBtn.style.display = '';
          }
        }
      }
    }

    // Почему здесь хорошо
    const featuresMeta = data.features_meta || {};
    setOptionalText('features-label', featuresMeta.label, 'Маленькая подпись блока преимуществ');
    setOptionalText('features-title', featuresMeta.title, 'Заголовок блока преимуществ');
    renderMainpageFeatures(data.features);

    // Территория
    applyTerritoryText(data.territory);
    const territoryBgUrl = (data.territory && data.territory.background_url) ? data.territory.background_url : '';
    const territoryStage = document.getElementById('territory-stage');
    if (territoryStage) {
      if (territoryBgUrl) {
        const stageEl = document.getElementById('territory-stage');
        const stageBg = `linear-gradient(180deg, rgba(var(--photo-scrim-rgb, var(--bg-rgb)), var(--stage-scrim-top-a, .44)) 0%, rgba(var(--photo-scrim-rgb, var(--bg-rgb)), var(--stage-scrim-mid-a, .76)) 55%, rgba(var(--photo-scrim-rgb, var(--bg-rgb)), var(--stage-scrim-bot-a, .95)) 100%), url('${mainpageMediaUrl(data.territory.background_url)}')`;
        stageEl.style.setProperty('--stage-bg', stageBg);
        stageEl.style.backgroundImage = stageBg;
        territoryStage.style.backgroundSize = 'cover';
        territoryStage.style.backgroundPosition = 'center';
      } else {
        territoryStage.style.backgroundImage = '';
      }
    }
    const territoryOpenMap = !data.territory || data.territory.open_map_modal !== false;
    const canOpenTerritoryMap = Boolean(territoryBgUrl && territoryOpenMap);
    const openTerritoryMapBtnEl = document.getElementById('openTerritoryMapBtn');
    const territoryLabelEl = document.getElementById('territory-label');
    if (openTerritoryMapBtnEl) {
      openTerritoryMapBtnEl.style.display = canOpenTerritoryMap ? 'inline-flex' : 'none';
    }
    if (territoryLabelEl) {
      if (canOpenTerritoryMap) {
        territoryLabelEl.style.cursor = 'pointer';
        territoryLabelEl.setAttribute('role', 'button');
        territoryLabelEl.setAttribute('tabindex', '0');
        territoryLabelEl.title = 'Нажмите, чтобы открыть карту территории в полном размере';
      } else {
        territoryLabelEl.style.cursor = '';
        territoryLabelEl.removeAttribute('role');
        territoryLabelEl.removeAttribute('tabindex');
        territoryLabelEl.removeAttribute('title');
      }
    }

    // Контакты
    const reviewsMeta = data.reviews_meta || {};
    setOptionalText('reviews-label', reviewsMeta.label, 'Маленькая подпись блока отзывов');
    setOptionalText('reviews-title', reviewsMeta.title, 'Заголовок блока отзывов');
    renderMainpageReviews(data.reviews);

    const contacts = data.contacts || {};
    setOptionalText('contact-section-label', contacts.label, 'Маленькая подпись контактного блока');
    setOptionalText('contact-title', contacts.title, 'Заголовок контактного блока');
    setOptionalText('contact-desc', contacts.desc, 'Здесь администратор заполняет короткое описание контактного блока.');
    setOptionalText('contact-cta-link', contacts.cta_text, 'Текст кнопки заявки из админки');

    const contactPhoneLink = document.getElementById('contact-phone-link');
    if (contactPhoneLink) {
      if (contacts.phone) {
        contactPhoneLink.href = 'tel:' + contacts.phone;
        contactPhoneLink.textContent = contacts.phone;
      } else {
        contactPhoneLink.removeAttribute('href');
        contactPhoneLink.textContent = 'Телефон из блока контактов';
      }
    }

    const contactEmailLink = document.getElementById('contact-email-link');
    if (contactEmailLink) {
      if (contacts.email) {
        contactEmailLink.href = 'mailto:' + contacts.email;
        contactEmailLink.textContent = contacts.email;
      } else {
        contactEmailLink.removeAttribute('href');
        contactEmailLink.textContent = 'Email из блока контактов';
      }
    }

    const footerContactLinks = document.getElementById('footer-contact-links');
    if (footerContactLinks) {
      const getHref = (type, val) => {
        if (!val) return '#';
        if (type === 'phone') return 'tel:' + val.replace(/[^\d+]/g, '');
        if (type === 'email') return 'mailto:' + val;
        if (type === 'whatsapp') {
          if (val.startsWith('http')) return val;
          return 'https://wa.me/' + val.replace(/[^\d]/g, '');
        }
        if (type === 'telegram') {
          if (val.startsWith('http')) return val;
          return 'https://t.me/' + val.replace('@', '');
        }
        if (type === 'max') {
          if (val.startsWith('http')) return val;
          // Если это номер телефона, попытаемся перевести на веб-версию (требует уточнения URL у пользователя)
          return 'https://' + val; // Временная заглушка, пока не узнаем точный URL
        }
        if (type === 'vk' || type === 'ok') return val.startsWith('http') ? val : 'https://' + val;
        return val.startsWith('http') ? val : 'https://' + val;
      };
      
      const links = [];
      const addLink = (icon, label, href) => {
        links.push({ icon, label, href });
      };

      if (contacts.phone) addLink('phone', contacts.phone, getHref('phone', contacts.phone));
      if (contacts.max) addLink('message-square', 'МАКС', getHref('max', contacts.max));
      if (contacts.telegram) addLink('send', 'Telegram', getHref('telegram', contacts.telegram));
      if (contacts.whatsapp) addLink('message-circle', 'WhatsApp', getHref('whatsapp', contacts.whatsapp));
      if (contacts.vk) addLink('hash', 'ВКонтакте', getHref('vk', contacts.vk));
      if (contacts.ok) addLink('smile', 'Одноклассники', getHref('ok', contacts.ok));
      if (contacts.email) addLink('mail', contacts.email, getHref('email', contacts.email));

      footerContactLinks.innerHTML = links.map(link => 
        `<a href="${link.href}" target="_blank" rel="noopener" style="display:inline-flex; align-items:center; gap:6px;"><i data-lucide="${link.icon}" style="width:16px; height:16px; stroke-width:2.5;"></i>${link.label}</a>`
      ).join('');
      if (window.lucide) window.lucide.createIcons();
    }

    const footerSlogan = document.getElementById('footer-slogan');
    if (footerSlogan) {
      let sloganText = 'Бронирование и аренда';
      if (typeof contacts.footer_slogan === 'string') {
        sloganText = contacts.footer_slogan;
      }
      
      if (!sloganText.trim()) {
        footerSlogan.innerHTML = '<span style="display:inline-block; border-bottom:1px solid var(--gold); min-width:200px; height:1em;"></span>';
      } else {
        footerSlogan.innerHTML = `<span style="display:inline-block; border-bottom:1px solid var(--gold); padding-bottom:4px;">${sloganText}</span>`;
      }
    }

    if (contacts.background_url) {
      const ctaCard = document.getElementById('contact-bg-card');
      if (ctaCard) {
        const ctaBg = "linear-gradient(180deg, rgba(var(--photo-scrim-rgb, var(--bg-rgb)), var(--cta-scrim-top-a, .18)), rgba(var(--photo-scrim-rgb, var(--bg-rgb)), var(--cta-scrim-bot-a, .86))), url('" + mainpageMediaUrl(contacts.background_url) + "')";
        ctaCard.style.setProperty('--cta-bg', ctaBg);
        ctaCard.style.backgroundImage = ctaBg;
      }
    }

    const mapc = document.getElementById('contact-map-container');
    if (mapc) {
      renderContactMap(mapc, contacts.map_code);
    }
  }

  function applyTerritoryText(territory) {
    const fallback = getDefaultTerritoryText();
    const source = territory || {};
    setSplitTerritoryTitle(source.title, fallback.title);
    setOptionalText('territory-desc', source.desc, fallback.desc);
    setOptionalText('territory-side-title', source.side_title, fallback.side_title);
    const items = Array.isArray(source.items) ? source.items : [];
    for (let i = 0; i < 3; i++) {
      const item = items[i] || {};
      const fallbackItem = fallback.items[i] || {};
      setOptionalText('territory-item-title-' + i, item.title, fallbackItem.title || ('Пункт правого блока ' + (i + 1)));
      setOptionalText('territory-item-desc-' + i, item.desc, fallbackItem.desc || 'Здесь администратор заполняет описание пункта.');
    }
  }

  function setSplitTerritoryTitle(value, fallbackValue) {
    const title = document.getElementById('territory-title');
    if (!title) return;
    const text = String(value || fallbackValue || '').trim();
    const commaIndex = text.indexOf(',');
    title.replaceChildren();
    if (commaIndex < 0) {
      title.textContent = text;
      return;
    }
    const accent = document.createElement('span');
    accent.className = 'territory-title-accent';
    accent.textContent = text.slice(0, commaIndex + 1);
    const rest = document.createElement('span');
    rest.className = 'territory-title-rest';
    rest.textContent = text.slice(commaIndex + 1).trim();
    title.append(accent, document.createTextNode(' '), rest);
  }

  function setSplitLeadWords(id, value, fallbackValue, leadCount) {
    const title = document.getElementById(id);
    if (!title) return;
    const words = String(value || fallbackValue || '').trim().split(/\s+/).filter(Boolean);
    title.replaceChildren();
    if (!words.length) return;
    const splitAt = Math.min(Math.max(Number(leadCount) || 1, 1), words.length);
    const accent = document.createElement('span');
    accent.className = id + '-accent';
    const leadText = words.slice(0, splitAt).join(' ').toLocaleLowerCase('ru-RU');
    accent.textContent = leadText.charAt(0).toLocaleUpperCase('ru-RU') + leadText.slice(1);
    title.appendChild(accent);
    if (splitAt < words.length) {
      const rest = document.createElement('span');
      rest.className = id + '-rest';
      rest.textContent = words.slice(splitAt).join(' ');
      title.append(document.createTextNode(' '), rest);
    }
  }


  function getDefaultMainpageReviews() {
    return [
      { rating: 0, text: 'Здесь администратор добавит текст отзыва гостя. Вставьте реальный отзыв из Яндекс Отзывов или другого источника в панели управления.', author: 'Имя', source: 'Источник отзыва', placeholder: true },
      { rating: 0, text: 'Добавьте второй отзыв в разделе «Главный экран». На сайте можно показать до трёх аккуратных карточек.', author: 'Имя', source: 'Источник отзыва', placeholder: true },
      { rating: 0, text: 'Добавьте третий отзыв, если нужно. Если отзывов меньше трёх, оставшиеся места будут подсказками для администратора.', author: 'Имя', source: 'Источник отзыва', placeholder: true }
    ];
  }

  function mainpageMediaUrl(value) {
    return window.EcoMedia ? window.EcoMedia.url(value || '') : String(value || '');
  }

  function mainpageEscapeHtml(value) {
    return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function renderMainpageReviews(reviews) {
    const grid = document.getElementById('reviews-grid') || document.querySelector('.reviews-grid');
    if (!grid) return;
    const realReviews = Array.isArray(reviews) ? reviews.filter(function(review) { return review && !review.placeholder && (review.text || review.author || review.source); }).slice(0, 3) : [];
    const list = realReviews.length ? realReviews : getDefaultMainpageReviews();
    grid.innerHTML = list.map(function(review) {
      const isPlaceholder = !!review.placeholder;
      const rating = Math.max(1, Math.min(5, parseInt(review.rating, 10) || 5));
      const author = mainpageEscapeHtml(review.author || 'Имя');
      const source = mainpageEscapeHtml(review.source || 'Источник отзыва');
      const text = mainpageEscapeHtml(review.text || '');
      const avatar = author ? author.slice(0, 1).toUpperCase() : 'И';
      const starsHtml = isPlaceholder
        ? '<div class="stars-outline" aria-label="Нет отзывов">★★★★★</div>'
        : '<div class="stars" aria-label="' + rating + ' из 5" style="--rating:' + rating + '"></div>';
      return '<article class="review' + (isPlaceholder ? ' review-placeholder' : '') + '">' +
        starsHtml +
        '<p>' + text + '</p>' +
        '<div class="person">' +
          '<div class="avatar">' + mainpageEscapeHtml(avatar) + '</div>' +
          '<div><b>' + author + '</b><span>' + source + '</span></div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  // --- Фильтры тегов ---
  function renderTagsFilter() {
    const filtersContainer = document.getElementById('cabins-filters');
    if (!filtersContainer) return;
    
    let html = `<span class="filter active" data-tag="all">Все</span>`;
    state.tags.forEach(t => {
      html += `<span class="filter" data-tag="${t}">${t}</span>`;
    });
    filtersContainer.innerHTML = html;

    filtersContainer.querySelectorAll('.filter').forEach(el => {
      el.addEventListener('click', (e) => {
        filtersContainer.querySelectorAll('.filter').forEach(f => f.classList.remove('active'));
        e.target.classList.add('active');
        state.currentTagFilter = e.target.dataset.tag;
        renderCabins(); // Перерендерим домики
      });
    });
  }

  // --- Видео Модалка ---
  const videoModal = document.getElementById('videoModal');
  const closeVideoBtn = document.getElementById('closeVideoBtn');
  const playVideoBtn = document.getElementById('playVideoBtn');
  const videoIframe = document.getElementById('videoIframe');
  const videoModalBody = document.getElementById('videoModalBody');

  function getYoutubeId(url) {
    var regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    var match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  }

  if (playVideoBtn && videoModal) {
    playVideoBtn.addEventListener('click', () => {
      let vUrl = state.mainpage?.about?.video_file_url || state.mainpage?.about?.video_url;
      if (!vUrl) {
        window.showToast('Видео не добавлено', 'info');
        return;
      }

      if (state.mainpage?.about?.video_file_url) {
        // Локальный файл в модалке
        videoIframe.style.display = 'none';
        let vid = document.getElementById('modalVideoFile');
        if (!vid && videoModalBody) {
          vid = document.createElement('video');
          vid.id = 'modalVideoFile';
          vid.controls = true;
          vid.style.width = '100%';
          vid.style.height = '100%';
          vid.style.borderRadius = '12px';
          videoModalBody.appendChild(vid);
        }
        if (!vid) return;
        vid.style.display = 'block';
          vid.src = window.EcoMedia ? window.EcoMedia.url(vUrl) : vUrl;
        
        if (state.mainpage?.about?.video_start > 0 || state.mainpage?.about?.video_end > 0) {
           const start = state.mainpage.about.video_start || 0;
           const end = state.mainpage.about.video_end || 0;
           vid.addEventListener('timeupdate', function timeHandler() {
             if (end > 0 && vid.currentTime >= end) {
               vid.currentTime = start;
             }
           });
           vid.currentTime = start;
        }
        
        vid.play();
        videoModal.classList.add('open');
      } else {
        // Ссылка в iframe
        const vid = document.getElementById('modalVideoFile');
        if (vid) { vid.pause(); vid.style.display = 'none'; }
        videoIframe.style.display = 'block';

        let vUrlLink = state.mainpage.about.video_url;
        const iframeMatch = vUrlLink.match(/src=["'](.*?)["']/);
        if (iframeMatch && iframeMatch[1]) {
          vUrlLink = iframeMatch[1];
        }

        let finalUrl = vUrlLink;
        const ytId = getYoutubeId(vUrlLink);
        if (ytId) {
          finalUrl = `https://www.youtube.com/embed/${ytId}?autoplay=1&loop=1&mute=1&playlist=${ytId}`;
          if (state.mainpage?.about?.video_start) finalUrl += `&start=${state.mainpage.about.video_start}`;
          if (state.mainpage?.about?.video_end) finalUrl += `&end=${state.mainpage.about.video_end}`;
        } else {
          finalUrl += (vUrlLink.includes('?') ? '&' : '?') + 'autoplay=1&loop=1&mute=1&muted=1';
          if (state.mainpage?.about?.video_start) finalUrl += `&t=${state.mainpage.about.video_start}`;
        }
        
        videoIframe.src = finalUrl;
        videoModal.classList.add('open');
      }
    });

    closeVideoBtn.addEventListener('click', () => {
      videoModal.classList.remove('open');
      videoIframe.src = '';
      const vid = document.getElementById('modalVideoFile');
      if (vid) { vid.pause(); vid.src = ''; }
    });
  }

  // --- Модалка карты территории ---
  const territoryMapModal = document.getElementById('territoryMapModal');
  const closeTerritoryModalBtn = document.getElementById('closeTerritoryModalBtn');
  const territoryModalBackdrop = document.getElementById('territoryModalBackdrop');
  const territoryModalImg = document.getElementById('territoryModalImg');
  const openTerritoryMapBtn = document.getElementById('openTerritoryMapBtn');
  const territoryLabel = document.getElementById('territory-label');

  function openTerritoryMap() {
    if (!territoryMapModal || !territoryModalImg) return;
    const tData = state.mainpage && state.mainpage.territory ? state.mainpage.territory : {};
    if (!tData.background_url) return;
    const imgUrl = mainpageMediaUrl(tData.background_url);
    territoryModalImg.src = imgUrl;
    territoryMapModal.setAttribute('aria-hidden', 'false');
    territoryMapModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  function closeTerritoryMap() {
    if (!territoryMapModal) return;
    territoryMapModal.setAttribute('aria-hidden', 'true');
    territoryMapModal.style.display = 'none';
    document.body.style.overflow = '';
  }

  window.openTerritoryMap = openTerritoryMap;
  window.closeTerritoryMap = closeTerritoryMap;

  if (openTerritoryMapBtn) {
    openTerritoryMapBtn.addEventListener('click', openTerritoryMap);
  }
  if (territoryLabel) {
    territoryLabel.addEventListener('click', function() {
      if (territoryLabel.getAttribute('role') === 'button') {
        openTerritoryMap();
      }
    });
    territoryLabel.addEventListener('keydown', function(e) {
      if ((e.key === 'Enter' || e.key === ' ') && territoryLabel.getAttribute('role') === 'button') {
        e.preventDefault();
        openTerritoryMap();
      }
    });
  }
  if (closeTerritoryModalBtn) {
    closeTerritoryModalBtn.addEventListener('click', closeTerritoryMap);
  }
  if (territoryModalBackdrop) {
    territoryModalBackdrop.addEventListener('click', closeTerritoryMap);
  }
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && territoryMapModal && territoryMapModal.getAttribute('aria-hidden') === 'false') {
      closeTerritoryMap();
    }
  });

  // --- Слушатель сообщений для живого образца (Admin Live Preview) ---
  function applyMainpageDraft(draftData) {
    if (!draftData) return;
    state.mainpage = Object.assign({}, state.mainpage, draftData);
    applyMainpageSettings();
  }
  window.applyMainpageDraft = applyMainpageDraft;

  window.addEventListener('message', function (e) {
    if (!e.data) return;
    if (e.data.type === 'APPLY_MAINPAGE_DRAFT' && e.data.data) {
      applyMainpageDraft(e.data.data);
    }
    if (e.data.type === 'SCROLL_TO_SECTION' && e.data.sectionId) {
      var target = document.getElementById(e.data.sectionId);
      if (!target && e.data.sectionId === 'about') target = document.querySelector('.mission') || document.querySelector('.intro');
      if (!target && e.data.sectionId === 'contacts') target = document.getElementById('contacts') || document.querySelector('.contact-section');
      if (!target && e.data.sectionId === 'reviews') target = document.querySelector('.reviews');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  });

  if (isPreviewParam && window.parent && window.parent !== window) {
    try {
      window.parent.postMessage({ type: 'PREVIEW_IFRAME_READY' }, '*');
    } catch (e) {}
  }

  // --- Галерея Модалка ---
  const galleryModal = document.getElementById('galleryModal');
  const galleryModalBody = document.getElementById('galleryModalBody');
  const galleryTabs = document.querySelectorAll('.gallery-tab');
  const closeGalleryBtn = document.getElementById('closeGalleryBtn');
  let currentGalleryImages = [];

  window.openGallery = function(cabinId) {
    const cabin = state.cabins.find(c => c.id == cabinId);
    if (!cabin) return;

    currentGalleryImages = cabin.images || [];
    if (currentGalleryImages.length === 0) {
      if (cabin.image_url) {
        currentGalleryImages = [{ url: cabin.image_url, category: 'main' }];
      } else {
        window.showToast('Фотографии отсутствуют', 'error');
        return;
      }
    }

    document.getElementById('galleryModalTitle').textContent = `Фотографии: ${cabin.name}`;
    
    // Сброс табов
    galleryTabs.forEach(t => t.classList.remove('active'));
    document.querySelector('.gallery-tab[data-tab="all"]').classList.add('active');

    renderGalleryImages('all');
    galleryModal.classList.add('open');
  };

  closeGalleryBtn.addEventListener('click', () => {
    galleryModal.classList.remove('open');
  });

  galleryTabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      galleryTabs.forEach(t => t.classList.remove('active'));
      e.target.classList.add('active');
      renderGalleryImages(e.target.getAttribute('data-tab'));
    });
  });

  function renderGalleryImages(filterCategory) {
    galleryModalBody.innerHTML = '';
    const imagesToRender = filterCategory === 'all' 
      ? currentGalleryImages 
      : currentGalleryImages.filter(img => img.category === filterCategory);

    if (imagesToRender.length === 0) {
      galleryModalBody.innerHTML = '<p style="grid-column: 1/-1; color: var(--muted); text-align: center;">В этой категории пока нет фото</p>';
      return;
    }

    imagesToRender.forEach(img => {
      const item = document.createElement('div');
      item.className = 'gallery-modal-item';
      item.innerHTML = `
        <div class="blur-bg" style="background-image: url('${img.url}')"></div>
        <img src="${img.url}" loading="lazy" alt="Фото домика">
      `;
      galleryModalBody.appendChild(item);
    });
  }

  function initQuickSelects() {
    var CUSTOM_THEMES = ['theme-light', 'theme-dark-grey', 'theme-luxury-glass'];
    var controls = [];

    function isCustomThemeActive() {
      if (!document.body) return false;
      return CUSTOM_THEMES.some(function(cls) {
        return document.body.classList.contains(cls);
      });
    }

    function updateOpenContainers(hasOpen) {
      var heroBooking = document.getElementById('booking');
      var heroStage = heroBooking ? heroBooking.closest('.hero-stage') : null;
      if (heroBooking) heroBooking.classList.toggle('has-open-select', hasOpen);
      if (heroStage) heroStage.classList.toggle('has-open-select', hasOpen);
    }

    function closeAll(exceptWrap) {
      var hasOpen = false;
      controls.forEach(function(ctrl) {
        if (exceptWrap && ctrl.wrap === exceptWrap) {
          if (ctrl.wrap.classList.contains('is-open')) hasOpen = true;
          return;
        }
        ctrl.wrap.classList.remove('is-open');
        ctrl.field.classList.remove('is-open');
        ctrl.menu.hidden = true;
        ctrl.menu.classList.remove('open-up');
        ctrl.trigger.setAttribute('aria-expanded', 'false');
      });
      updateOpenContainers(hasOpen);
    }

    function setupSelect(select) {
      if (!select) return;
      var field = select.closest('.quick-field');
      if (!field || field.querySelector('.quick-select-wrap')) return;

      field.classList.add('has-custom-select');

      var wrap = document.createElement('div');
      wrap.className = 'quick-select-wrap';
      wrap.setAttribute('data-for', select.id || '');

      var trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'quick-select-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');

      var valueSpan = document.createElement('span');
      valueSpan.className = 'quick-select-value';

      var arrowSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrowSvg.setAttribute('class', 'quick-select-arrow');
      arrowSvg.setAttribute('viewBox', '0 0 12 12');
      arrowSvg.setAttribute('fill', 'none');
      arrowSvg.setAttribute('aria-hidden', 'true');
      var arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      arrowPath.setAttribute('d', 'M3 4.5L6 7.5L9 4.5');
      arrowPath.setAttribute('stroke', 'currentColor');
      arrowPath.setAttribute('stroke-width', '1.5');
      arrowPath.setAttribute('stroke-linecap', 'round');
      arrowPath.setAttribute('stroke-linejoin', 'round');
      arrowSvg.appendChild(arrowPath);

      trigger.appendChild(valueSpan);
      trigger.appendChild(arrowSvg);

      var menu = document.createElement('div');
      menu.className = 'quick-select-menu';
      menu.setAttribute('role', 'listbox');
      menu.hidden = true;

      wrap.appendChild(trigger);
      wrap.appendChild(menu);
      field.appendChild(wrap);

      controls.push({ select: select, field: field, wrap: wrap, trigger: trigger, valueSpan: valueSpan, menu: menu });

      function syncSelection() {
        var options = Array.from(select.options || []);
        var selectedOpt = options.find(function(o) { return o.selected; }) || options[select.selectedIndex] || options[0];
        var currentVal = selectedOpt ? selectedOpt.value : '';
        valueSpan.textContent = selectedOpt ? selectedOpt.textContent.trim() : 'Выбрать';

        Array.from(menu.querySelectorAll('.quick-select-option')).forEach(function(btn) {
          var isSelected = btn.getAttribute('data-value') === currentVal;
          btn.classList.toggle('is-selected', isSelected);
          btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        });
      }

      function rebuildOptions() {
        menu.innerHTML = '';
        var options = Array.from(select.options || []);
        options.forEach(function(opt) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'quick-select-option';
          btn.setAttribute('role', 'option');
          btn.setAttribute('data-value', opt.value);
          btn.textContent = opt.textContent.trim();
          if (opt.disabled) btn.disabled = true;

          btn.addEventListener('click', function(e) {
            e.stopPropagation();
            if (opt.disabled) return;
            var prevValue = select.value;
            closeAll();
            trigger.focus();
            if (prevValue !== opt.value) {
              select.value = opt.value;
              select.dispatchEvent(new window.Event('change', { bubbles: true }));
            } else {
              syncSelection();
            }
          });

          menu.appendChild(btn);
        });
        syncSelection();
      }

      function openMenu() {
        closeAll(wrap);
        rebuildOptions();
        menu.hidden = false;
        menu.classList.remove('open-up');
        wrap.classList.add('is-open');
        field.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        updateOpenContainers(true);

        if (document.activeElement !== trigger) {
          try { trigger.focus({ preventScroll: true }); } catch (err) { trigger.focus(); }
        }

        var rect = wrap.getBoundingClientRect();
        var bottomOffset = window.innerWidth <= 900 ? 74 : 10;
        var spaceBelow = window.innerHeight - rect.bottom - bottomOffset;
        var spaceAbove = rect.top - 74;
        var neededHeight = Math.min(menu.scrollHeight, 220);
        if (spaceBelow < neededHeight && spaceAbove > spaceBelow) {
          menu.classList.add('open-up');
        }

        var selectedBtn = menu.querySelector('.quick-select-option.is-selected');
        if (selectedBtn && typeof selectedBtn.scrollIntoView === 'function') {
          selectedBtn.scrollIntoView({ block: 'nearest' });
        }
      }

      function toggleMenu() {
        if (wrap.classList.contains('is-open')) {
          closeAll();
        } else {
          openMenu();
        }
      }

      trigger.addEventListener('click', function(e) {
        e.stopPropagation();
        toggleMenu();
      });

      field.addEventListener('click', function(e) {
        if (!isCustomThemeActive()) return;
        if (e.target.closest('.quick-select-menu') || e.target.closest('.quick-select-trigger')) return;
        e.stopPropagation();
        toggleMenu();
      });

      menu.addEventListener('click', function(e) {
        e.stopPropagation();
      });

      trigger.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
          if (!wrap.classList.contains('is-open')) {
            e.preventDefault();
            openMenu();
            var targetBtn = menu.querySelector('.quick-select-option.is-selected') || menu.querySelector('.quick-select-option:not(:disabled)');
            if (targetBtn) targetBtn.focus();
          }
        } else if (e.key === 'Escape') {
          closeAll();
        }
      });

      menu.addEventListener('keydown', function(e) {
        var opts = Array.from(menu.querySelectorAll('.quick-select-option:not(:disabled)'));
        var idx = opts.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (opts.length) opts[(idx + 1 + opts.length) % opts.length].focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (opts.length) opts[(idx - 1 + opts.length) % opts.length].focus();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          closeAll();
          trigger.focus();
        }
      });

      var nativeDesc = window.HTMLSelectElement && Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value');
      if (nativeDesc && nativeDesc.get && nativeDesc.set) {
        Object.defineProperty(select, 'value', {
          configurable: true,
          get: function() { return nativeDesc.get.call(this); },
          set: function(nextVal) {
            nativeDesc.set.call(this, nextVal);
            syncSelection();
          },
        });
      }

      select.addEventListener('change', syncSelection);

      var optObserver = new MutationObserver(function() {
        rebuildOptions();
      });
      optObserver.observe(select, { childList: true, subtree: true, characterData: true, attributeFilter: ['disabled', 'selected'] });

      rebuildOptions();
    }

    function syncThemeAccessibility() {
      var active = isCustomThemeActive();
      if (!active) closeAll();
      controls.forEach(function(ctrl) {
        if (active) {
          ctrl.select.tabIndex = -1;
          ctrl.select.setAttribute('aria-hidden', 'true');
        } else {
          ctrl.select.removeAttribute('tabindex');
          ctrl.select.removeAttribute('aria-hidden');
        }
      });
    }

    setupSelect(els.quickHouse);
    setupSelect(els.quickGuests);
    syncThemeAccessibility();

    if (document.body) {
      var themeObserver = new MutationObserver(syncThemeAccessibility);
      themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    document.addEventListener('click', function(e) {
      if (!e.target.closest('.quick-field.has-custom-select')) closeAll();
    });
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') closeAll();
    });
  }

  // Запуск
  initQuickSelects();
  init();

  // Подсказка горизонтального скролла на мобильных устройствах
  if ('IntersectionObserver' in window && window.innerWidth <= 768) {
    const scrollHintObserver = new IntersectionObserver(function(entries, observer) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          const grid = entry.target;
          observer.unobserve(grid);
          
          if (grid.scrollLeft > 10) return;

          setTimeout(function() {
            if (grid.scrollLeft > 10) return;
            
            const originalSnap = grid.style.scrollSnapType;
            grid.style.scrollSnapType = 'none';
            
            grid.scrollBy({ left: 60, behavior: 'smooth' });
            
            setTimeout(function() {
              grid.scrollBy({ left: -60, behavior: 'smooth' });
              
              setTimeout(function() {
                grid.style.scrollSnapType = originalSnap;
              }, 400);
            }, 400);
          }, 800);
        }
      });
    }, { threshold: 0.5 });

    const housesGrid = document.getElementById('houses-grid');
    if (housesGrid) scrollHintObserver.observe(housesGrid);
    
    const reviewsGrid = document.getElementById('reviews-grid');
    if (reviewsGrid) scrollHintObserver.observe(reviewsGrid);
  }

})();
