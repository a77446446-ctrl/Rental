/**
 * Модуль календаря eco-gorniy.ru
 * Интерактивный календарь с выбором диапазона дат,
 * отображением цен, промо-акций и занятых дат.
 * Данные загружаются из GET /api/availability.
 */

(function () {
  'use strict';

  var MONTH_NAMES = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];

  var WEEKDAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  function escapeHtml(value) {
    return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function getMoscowNow() {
    var d = new Date();
    var utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    return new Date(utc + (3600000 * 3));
  }

  /**
   * Создаёт экземпляр календаря.
   * @param {Object} options
   * @param {HTMLElement} options.gridEl — контейнер для ячеек дат
   * @param {HTMLElement} options.titleEl — элемент заголовка (месяц/год)
   * @param {HTMLElement} options.subtitleEl — подзаголовок (название домика)
   * @param {HTMLElement} options.prevBtn — кнопка «назад»
   * @param {HTMLElement} options.nextBtn — кнопка «вперёд»
   * @param {Function} options.onSelectionChange — колбэк при изменении выделения
   */
  function EcoCalendar(options) {
    this.gridEl = options.gridEl;
    this.titleEl = options.titleEl;
    this.subtitleEl = options.subtitleEl;
    this.prevBtn = options.prevBtn;
    this.nextBtn = options.nextBtn;
    this.onSelectionChange = options.onSelectionChange || function () {};

    /* Текущий отображаемый месяц в МСК */
    var now = getMoscowNow();
    this.currentYear = now.getFullYear();
    this.currentMonth = now.getMonth();

    /* Выбранный домик */
    this.cabinId = null;
    this.cabinName = '';
    this.basePrice = 0;

    /* Данные доступности: карта дат */
    this.availabilityMap = {};
    this.availabilityLoading = false;
    this.availabilityError = false;

    /* Выделенный диапазон: checkIn и checkOut */
    this.checkIn = null;
    this.checkOut = null;

    /* Привязка обработчиков */
    var self = this;

    this.prevBtn.addEventListener('click', function () {
      self.prevMonth();
    });

    this.nextBtn.addEventListener('click', function () {
      self.nextMonth();
    });
  }

  var hintModalTimer = null;

  function hideSelectHouseHintModal() {
    if (hintModalTimer) {
      clearTimeout(hintModalTimer);
      hintModalTimer = null;
    }
    if (typeof document === 'undefined') return;
    var existing = document.getElementById('select-house-hint-modal');
    if (existing) {
      existing.style.opacity = '0';
      existing.style.transform = 'translate(-50%, -8px)';
      setTimeout(function () {
        if (existing.parentNode) existing.parentNode.removeChild(existing);
      }, 200);
    }
  }

  function showSelectHouseHintModal() {
    if (typeof document === 'undefined' || !document.body) return;
    var old = document.getElementById('select-house-hint-modal');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (hintModalTimer) {
      clearTimeout(hintModalTimer);
      hintModalTimer = null;
    }

    var header = document.querySelector('.header, .cabin-header');
    var headerBottom = header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom)) : 0;
    var topOffset = headerBottom + (window.innerWidth <= 760 ? 10 : 14);
    var isLight = document.body.classList.contains('theme-light');

    var modal = document.createElement('div');
    modal.id = 'select-house-hint-modal';
    modal.setAttribute('role', 'status');
    modal.setAttribute('aria-live', 'polite');
    modal.style.cssText =
      'position:fixed;left:50%;top:' + topOffset + 'px;transform:translate(-50%,-8px);z-index:9999;' +
      'display:flex;align-items:center;gap:10px;padding:11px 16px;border-radius:14px;max-width:calc(100vw - 32px);' +
      'background:' + (isLight ? 'rgba(255,252,245,0.96)' : 'rgba(24,20,17,0.95)') + ';' +
      'color:' + (isLight ? '#231f1a' : '#f4ece1') + ';' +
      'border:1px solid rgba(201,173,115,0.55);' +
      'box-shadow:0 12px 32px rgba(0,0,0,0.38);backdrop-filter:blur(12px);' +
      'font-size:14px;font-weight:600;line-height:1.3;opacity:0;transition:opacity .22s ease,transform .22s ease;';

    modal.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#c9ad73" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex:0 0 auto;" aria-hidden="true">' +
        '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' +
        '<polyline points="9 22 9 12 15 12 15 22"/>' +
      '</svg>' +
      '<span>Выберите сначала дом</span>' +
      '<button type="button" aria-label="Закрыть подсказку" style="background:none;border:0;color:inherit;opacity:.65;cursor:pointer;padding:2px 4px;margin-left:4px;font-size:18px;line-height:1;">×</button>';

    var closeBtn = modal.querySelector('button');
    if (closeBtn) {
      closeBtn.addEventListener('click', hideSelectHouseHintModal);
    }

    document.body.appendChild(modal);
    requestAnimationFrame(function () {
      modal.style.opacity = '1';
      modal.style.transform = 'translate(-50%,0)';
    });

    hintModalTimer = setTimeout(hideSelectHouseHintModal, 4200);
  }

  function scrollToHousesSection() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    var housesSection = document.getElementById('houses') || document.getElementById('cabins');
    if (!housesSection) return;

    var heading = housesSection.querySelector('.section-heading') || housesSection;
    var header = document.querySelector('.header, .cabin-header');
    var headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
    var extraGap = window.innerWidth <= 760 ? 12 : 18;
    var targetTop = (window.scrollY || window.pageYOffset || 0) + heading.getBoundingClientRect().top - headerBottom - extraGap;

    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: Math.max(0, Math.round(targetTop)), behavior: 'smooth' });
    } else if (typeof housesSection.scrollIntoView === 'function') {
      housesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /**
   * Устанавливает домик и загружает данные доступности.
   */
  EcoCalendar.prototype.setCabin = async function (cabinId, cabinName, basePrice) {
    if (cabinId) hideSelectHouseHintModal();
    this.cabinId = cabinId;
    this.cabinName = cabinName || '';
    this.basePrice = basePrice || 0;
    this.checkIn = null;
    this.checkOut = null;
    this.availabilityMap = {};
    this.availabilityLoading = true;
    this.availabilityError = false;

    this.render();

    try {
      await this.loadAvailability();
    } catch (error) {
      this.availabilityError = true;
      console.error('[calendar] Availability loading failed:', error);
    } finally {
      this.availabilityLoading = false;
    }
    this.render();
    this.notifySelectionChange();
  };

  /**
   * Загружает данные доступности с сервера.
   */
  EcoCalendar.prototype.loadAvailability = async function () {
    if (!this.cabinId) {
      return;
    }

    var today = new Date();
    var fromDate = window.EcoApi ? EcoApi.toDateString(today) : today.toISOString().split('T')[0];
    var futureDate = new Date();
    futureDate.setMonth(futureDate.getMonth() + 7, 1);
    var toDate = window.EcoApi ? EcoApi.toDateString(futureDate) : futureDate.toISOString().split('T')[0];

    var result = await EcoApi.getAvailability(this.cabinId, fromDate, toDate);

    if (!result || !Array.isArray(result.dates)) {
      throw new Error('API доступности не вернул даты');
    }

    this.availabilityMap = {};

    if (result && result.dates) {
      for (var i = 0; i < result.dates.length; i++) {
        this.availabilityMap[result.dates[i].date] = result.dates[i];
      }
    }
  };

  /**
   * Переход к предыдущему месяцу.
   */
  EcoCalendar.prototype.prevMonth = function () {
    var now = getMoscowNow();
    var currentYear = now.getFullYear();
    var currentMonth = now.getMonth();

    /* Не позволяем переходить раньше текущего месяца */
    if (this.currentYear === currentYear && this.currentMonth === currentMonth) {
      return;
    }

    this.currentMonth--;
    if (this.currentMonth < 0) {
      this.currentMonth = 11;
      this.currentYear--;
    }
    this.render();
  };

  /**
   * Переход к следующему месяцу.
   */
  EcoCalendar.prototype.nextMonth = function () {
    /* Ограничиваем +6 месяцев вперёд */
    var now = getMoscowNow();
    var maxDate = new Date(now.getFullYear(), now.getMonth() + 6, 1);
    var nextDate = new Date(this.currentYear, this.currentMonth + 1, 1);

    if (nextDate > maxDate) {
      return;
    }

    this.currentMonth++;
    if (this.currentMonth > 11) {
      this.currentMonth = 0;
      this.currentYear++;
    }
    this.render();
  };

  /**
   * Обрабатывает клик по дате. Реализует выбор диапазона:
   * первый клик — checkIn, второй — checkOut.
   */
  EcoCalendar.prototype.isRangeAvailable = function (checkIn, checkOut) {
    if (!checkIn || !checkOut || checkOut <= checkIn) return false;

    var current = new Date(checkIn + 'T00:00:00');
    var end = new Date(checkOut + 'T00:00:00');

    /* Проверяем ночи [заезд, выезд), не включая дату выезда. */
    while (current < end) {
      var dateStr = EcoApi.toDateString(current);
      var dayData = this.availabilityMap[dateStr];
      if (!dayData || !dayData.available) return false;
      current.setDate(current.getDate() + 1);
    }

    return true;
  };

  EcoCalendar.prototype.handleDayClick = function (dateStr, animateSelection) {
    if (this.availabilityLoading || this.availabilityError) return;

    if (!this.cabinId && typeof document !== 'undefined') {
      scrollToHousesSection();
      showSelectHouseHintModal();
      return;
    }

    var dayData = this.availabilityMap[dateStr];
    var canUseAsCheckout = Boolean(
      this.checkIn &&
      !this.checkOut &&
      dateStr > this.checkIn &&
      this.isRangeAvailable(this.checkIn, dateStr)
    );

    /* Занятую ночь можно нажать только как дату выезда. */
    if (!dayData || (!dayData.available && !canUseAsCheckout)) {
      return;
    }

    var moscowNow = getMoscowNow();
    var today = EcoApi.toDateString(moscowNow);
    var isPastDate = dateStr < today || (dateStr === today && moscowNow.getHours() >= 21);
    if (isPastDate) {
      return;
    }

    var previousCheckIn = this.checkIn;
    var previousCheckOut = this.checkOut;
    if (!this.checkIn || (this.checkIn && this.checkOut)) {
      /* Начинаем новый выбор */
      this.checkIn = dateStr;
      this.checkOut = null;
    } else {
      /* Устанавливаем checkOut */
      if (dateStr <= this.checkIn) {
        /* Если выбрали дату раньше checkIn — начинаем заново */
        this.checkIn = dateStr;
        this.checkOut = null;
      } else {
        var hasBlockedDate = !this.isRangeAvailable(this.checkIn, dateStr);

        if (hasBlockedDate) {
          /* Свободную дату можно использовать как начало нового выбора. */
          if (dayData.available) {
            this.checkIn = dateStr;
            this.checkOut = null;
          }
        } else {
          this.checkOut = dateStr;
        }
      }
    }

    this.render();
    var animationMs = 0;
    if (animateSelection && (this.checkIn !== previousCheckIn || this.checkOut !== previousCheckOut)) {
      animationMs = window.EcoHolidayThemes?.playCalendarSnowball?.(
        this.gridEl.querySelector('[data-date="' + dateStr + '"]')
      ) || 0;
    }
    this.notifySelectionChange(animationMs);
  };

  /**
   * Собирает выделенные даты и вызывает колбэк.
   */
  EcoCalendar.prototype.notifySelectionChange = function (animationMs = 0) {
    var selectedDates = [];

    if (this.checkIn && this.checkOut) {
      var current = new Date(this.checkIn + 'T00:00:00');
      var end = new Date(this.checkOut + 'T00:00:00');

      /* Собираем даты от checkIn до checkOut (исключительно) */
      while (current < end) {
        var dateStr = EcoApi.toDateString(current);
        var dayData = this.availabilityMap[dateStr];
        selectedDates.push({
          date: dateStr,
          price: dayData ? dayData.price : this.basePrice,
        });
        current.setDate(current.getDate() + 1);
      }
    }

    this.onSelectionChange(this.checkIn, this.checkOut, selectedDates, animationMs);
  };

  /**
   * Отрисовывает календарь: заголовок, сетку дат.
   */
  EcoCalendar.prototype.render = function () {
    /* Заголовок */
    this.titleEl.textContent = MONTH_NAMES[this.currentMonth] + ' ' + this.currentYear;

    if (this.subtitleEl) {
      if (this.cabinName) {
        this.subtitleEl.innerHTML = '<div style="display: flex; align-items: center; gap: 6px; line-height: 1;"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display: block;"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg><span style="color: var(--gold); font-weight: 600; font-size: 15px; letter-spacing: 0.02em; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; display: block; line-height: 1;">' + escapeHtml(this.cabinName) + '</span><span style="color: var(--muted); font-size: 13px; display: block; line-height: 1;">· цена за ночь</span></div>';
      } else {
        this.subtitleEl.textContent = 'Выберите домик';
      }
    }

    /* Очищаем сетку */
    this.gridEl.innerHTML = '';

    if (this.availabilityLoading) {
      this.gridEl.innerHTML = '<div class="calendar-status" role="status">Загружаем свободные даты…</div>';
      return;
    }

    if (this.availabilityError) {
      this.gridEl.innerHTML = '<button type="button" class="calendar-status calendar-retry">Не удалось загрузить даты. Нажмите, чтобы повторить.</button>';
      var retryButton = this.gridEl.querySelector('.calendar-retry');
      var retrySelf = this;
      retryButton.addEventListener('click', function () {
        retrySelf.setCabin(retrySelf.cabinId, retrySelf.cabinName, retrySelf.basePrice);
      });
      return;
    }

    /* Первый день месяца */
    var firstDay = new Date(this.currentYear, this.currentMonth, 1);
    /* День недели первого числа (0=Вс, 1=Пн...) → переводим в (0=Пн..6=Вс) */
    var startDay = (firstDay.getDay() + 6) % 7;
    /* Количество дней в месяце */
    var daysInMonth = new Date(this.currentYear, this.currentMonth + 1, 0).getDate();

    var moscowNow = getMoscowNow();
    var todayStr = EcoApi.toDateString(moscowNow);
    var currentHour = moscowNow.getHours();
    var self = this;

    /* Пустые ячейки до начала месяца */
    for (var e = 0; e < startDay; e++) {
      var emptyBtn = document.createElement('button');
      emptyBtn.type = 'button';
      emptyBtn.className = 'calendar-day empty';
      emptyBtn.innerHTML = '&nbsp;';
      this.gridEl.appendChild(emptyBtn);
    }

    /* Ячейки дней */
    for (var day = 1; day <= daysInMonth; day++) {
      var dateStr = this.currentYear + '-' +
        String(this.currentMonth + 1).padStart(2, '0') + '-' +
        String(day).padStart(2, '0');

      var dayData = this.availabilityMap[dateStr];
      var isPast = dateStr < todayStr || (dateStr === todayStr && currentHour >= 21);
      var isBusy = dayData ? !dayData.available : false;
      var canBeCheckout = Boolean(
        !isPast &&
        isBusy &&
        this.checkIn &&
        !this.checkOut &&
        dateStr > this.checkIn &&
        this.isRangeAvailable(this.checkIn, dateStr)
      );
      var isCheckoutBoundary = canBeCheckout || Boolean(
        isBusy && this.checkOut && dateStr === this.checkOut
      );
      var hasPromoDesc = Boolean(dayData && dayData.promo_description && dayData.promo_description !== 'CLOSED');
      var isPromo = dayData ? Boolean(
        dayData.is_promo === true ||
        dayData.is_promo === 1 ||
        dayData.is_promo === 'true' ||
        hasPromoDesc
      ) : false;
      var price = (dayData && Number(dayData.price) > 0) ? dayData.price : this.basePrice;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'calendar-day';

      var currentDayOfWeek = (startDay + day - 1) % 7; // 0=Пн, 4=Пт, 5=Сб, 6=Вс

      if (currentDayOfWeek === 4) {
        btn.className += ' friday';
      } else if (currentDayOfWeek === 5) {
        btn.className += ' saturday';
      } else if (currentDayOfWeek === 6) {
        btn.className += ' sunday';
      }

      if (isPast) {
        btn.className += ' past';
      } else if (isBusy) {
        btn.className += ' busy';
      }
      if (isCheckoutBoundary) btn.className += ' checkout-option';

      if (isPromo && !isPast) {
        btn.className += ' promo';
      }

      /* Подсветка выделения */
      if (this.checkIn && dateStr === this.checkIn) {
        btn.className += ' selected';
      } else if (this.checkOut && dateStr === this.checkOut) {
        btn.className += ' selected';
      } else if (this.checkIn && this.checkOut && dateStr > this.checkIn && dateStr < this.checkOut) {
        btn.className += ' range-between';
      }

      var priceStr = (price && !isPast) ? String(price) + ' ₽' : '';
      var priceHtml = priceStr ? priceStr.replace(' ₽', '<span class="price-currency"> ₽</span>') : '';

      btn.innerHTML =
        '<span>' + day + '</span>' +
        (isBusy && !isPast
          ? '<small>' + (isCheckoutBoundary ? 'Выезд' : 'Занято') + '</small>'
          : (priceHtml ? '<small>' + priceHtml + '</small>' : ''));

      if (isBusy && !isPast) {
        btn.title = isCheckoutBoundary ? 'Дата выезда' : 'Занято';
      } else if (isPromo && !isPast) {
        btn.title = (dayData && dayData.promo_description && dayData.promo_description !== 'CLOSED')
          ? ('Акция: ' + dayData.promo_description)
          : 'Акция';
      }

      /* Занятая дата кликабельна только как граница выезда. */
      if (!isPast && (!isBusy || canBeCheckout)) {
        btn.setAttribute('data-date', dateStr);
        btn.addEventListener('click', (function (ds) {
          return function () {
            self.handleDayClick(ds, true);
          };
        })(dateStr));
      }

      this.gridEl.appendChild(btn);
    }

    /* Обновляем инфо об акции */
    var promoInfoContainer = document.getElementById('promo-info-container');
    var promoInfoText = document.getElementById('promo-info-text');
    if (promoInfoContainer && promoInfoText) {
      var foundPromoDesc = null;
      if (this.checkIn) {
        var endStr = this.checkOut || this.checkIn;
        var curr = new Date(this.checkIn + 'T00:00:00');
        var end = new Date(endStr + 'T00:00:00');
        while (curr <= end) {
          var ds = EcoApi.toDateString(curr);
          var dd = this.availabilityMap[ds];
          var isItemPromo = Boolean(
            dd && (
              dd.is_promo === true ||
              dd.is_promo === 1 ||
              dd.is_promo === 'true' ||
              (dd.promo_description && dd.promo_description !== 'CLOSED')
            )
          );
          if (dd && isItemPromo && dd.promo_description && dd.promo_description !== 'CLOSED') {
            foundPromoDesc = dd.promo_description;
            break;
          }
          curr.setDate(curr.getDate() + 1);
        }
      }
      
      if (foundPromoDesc) {
        promoInfoText.textContent = foundPromoDesc;
        promoInfoContainer.style.display = 'block';
      } else {
        promoInfoContainer.style.display = 'none';
        promoInfoText.textContent = '';
      }
    }
  };

  /**
   * Возвращает текущий выбранный диапазон.
   */
  EcoCalendar.prototype.getSelection = function () {
    return {
      checkIn: this.checkIn,
      checkOut: this.checkOut,
    };
  };

  /**
   * Сбрасывает выбор дат.
   */
  EcoCalendar.prototype.clearSelection = function () {
    this.checkIn = null;
    this.checkOut = null;
    this.render();
    this.onSelectionChange(null, null, []);
  };

  /**
   * Устанавливает выбор дат программно.
   */
  EcoCalendar.prototype.setSelection = function (checkIn, checkOut) {
    this.checkIn = checkIn;
    this.checkOut = checkOut;
    
    // Если нужно обновить видимый месяц
    if (this.checkIn) {
      var d = new Date(this.checkIn);
      this.currentYear = d.getFullYear();
      this.currentMonth = d.getMonth();
    }
    
    this.render();
    this.notifySelectionChange();
  };

  window.EcoCalendar = EcoCalendar;
})();
