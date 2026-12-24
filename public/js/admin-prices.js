/**
 * Логика управления ценами и календарем (Admin Prices)
 */

document.addEventListener('DOMContentLoaded', () => {
  const RU_HOLIDAYS = [
    '01-01','01-02','01-03','01-04','01-05','01-06','01-07','01-08',
    '02-23', '03-08', '05-01','05-09', '06-12', '11-04'
  ];

  const cabinSelector = document.getElementById('cabinSelector');
  const pricesLayout = document.getElementById('pricesLayout');
  const calendarDays = document.getElementById('calendarDays');
  const currentMonthYear = document.getElementById('currentMonthYear');
  const prevMonthBtn = document.getElementById('prevMonth');
  const nextMonthBtn = document.getElementById('nextMonth');
  
  const selectedCountEl = document.getElementById('selectedCount');
  const controlsContainer = document.getElementById('controlsContainer');
  const customPriceInput = document.getElementById('customPriceInput');
  const promoCheckbox = document.getElementById('promoCheckbox');
  const closeDatesCheckbox = document.getElementById('closeDatesCheckbox');
  const savePricesBtn = document.getElementById('savePricesBtn');
  const clearPricesBtn = document.getElementById('clearPricesBtn');

  function escapeHtml(value) {
    return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function getMoscowDate() {
    const d = new Date();
    const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    return new Date(utc + (3600000 * 3));
  }

  let currentDate = getMoscowDate(); // Текущий отображаемый месяц в МСК
  let selectedDates = new Set(); // Выбранные даты (YYYY-MM-DD)
  let customPricesData = []; // Данные о ценах для текущего объекта
  let externalDatesData = []; // Даты, занятые внешними iCal-календарями

  let cabinsList = [];
  let pricesRequest = 0;

  function showCalendarStatus(message) {
    const status = document.createElement('div');
    status.setAttribute('role', 'status');
    status.style.gridColumn = '1 / -1';
    status.textContent = message;
    calendarDays.replaceChildren(status);
  }

  // Загрузка списка объектов
  async function loadCabins() {
    try {
      const res = await fetch('/api/admin/cabins');
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      
      cabinsList = data.data;

      if (data.data.length === 0) {
        cabinSelector.innerHTML = '<option value="">Нет объектов</option>';
        return;
      }
      
      cabinSelector.innerHTML = '<option value="">-- Выберите объект --</option>' + 
        data.data.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');

      if (data.data.length > 0) {
        cabinSelector.value = data.data[0].id;
        pricesLayout.style.display = 'grid';
        selectedDates.clear();
        updateSelectionUI();
        loadPrices(data.data[0].id);
      }
    } catch (e) {
      console.error(e);
      cabinSelector.innerHTML = '<option value="">Не удалось загрузить объекты</option>';
      window.showToast('Ошибка загрузки объектов', 'error');
    }
  }

  // Загрузка кастомных цен для выбранного объекта
  async function loadPrices(cabinId) {
    if (!cabinId) return;
    const request = ++pricesRequest;
    showCalendarStatus('Загрузка цен…');
    try {
      const res = await fetch(`/api/admin/prices/${cabinId}?t=${Date.now()}`);
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      if (request !== pricesRequest) return;
      
      customPricesData = data.data || [];
      externalDatesData = data.external_dates || [];
      renderCalendar(); // Перерисовываем календарь, чтобы отобразить цены
    } catch (e) {
      if (request !== pricesRequest) return;
      console.error(e);
      showCalendarStatus('Не удалось загрузить цены. Выберите объект повторно.');
      window.showToast('Ошибка загрузки цен', 'error');
    }
  }

  // Смена объекта
  cabinSelector.addEventListener('change', (e) => {
    const cabinId = e.target.value;
    pricesRequest++;
    customPricesData = [];
    externalDatesData = [];
    if (cabinId) {
      pricesLayout.style.display = 'grid';
      selectedDates.clear();
      updateSelectionUI();
      loadPrices(cabinId);
    } else {
      pricesLayout.style.display = 'none';
    }
  });

  // Отрисовка календаря
  function renderCalendar() {
    calendarDays.innerHTML = '';
    
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    // Форматируем заголовок (например, "Июль 2026")
    currentMonthYear.textContent = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(currentDate);
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    let startingDay = firstDay.getDay() - 1;
    if (startingDay < 0) startingDay = 6; // В JS воскресенье = 0, делаем понедельник = 0
    
    const totalDays = lastDay.getDate();
    
    const today = getMoscowDate();
    today.setHours(0,0,0,0);

    // Пустые ячейки до начала месяца
    for (let i = 0; i < startingDay; i++) {
      const empty = document.createElement('div');
      calendarDays.appendChild(empty);
    }

    // Дни месяца
    for (let i = 1; i <= totalDays; i++) {
      const cellDate = new Date(year, month, i);
      const dateStr = [
        year,
        String(month + 1).padStart(2, '0'),
        String(i).padStart(2, '0')
      ].join('-');

      const monthDayStr = dateStr.substring(5); // MM-DD
      const dayOfWeek = cellDate.getDay();
      
      const isSunday = dayOfWeek === 0;
      const isFriday = dayOfWeek === 5;
      const isSaturday = dayOfWeek === 6;
      const isHoliday = RU_HOLIDAYS.includes(monthDayStr);
      const isPast = cellDate < today;

      const cell = document.createElement('div');
      cell.className = 'day-cell';
      cell.dataset.date = dateStr;
      
      if (isPast) cell.classList.add('past');
      if (isSunday) cell.classList.add('sunday');
      if (isFriday) cell.classList.add('friday');
      if (isSaturday) cell.classList.add('saturday');
      if (isHoliday) cell.classList.add('holiday');
      if (selectedDates.has(dateStr)) cell.classList.add('selected');

      cell.innerHTML = `<strong>${i}</strong>`;

      // Ищем кастомные данные
      const priceData = customPricesData.find(p => p.date === dateStr);
      const externalData = externalDatesData.find(p => p.date === dateStr);
      if (externalData) {
        if (externalData.is_internal) {
          cell.classList.add('internal-booking');
        } else {
          cell.classList.add('external');
        }
        cell.title = 'Занято: ' + (externalData.source_name || 'Внешний календарь');
      }
      
      let priceHtml = '';
      const cabinIdStr = cabinSelector.value;
      const cabinObj = cabinsList.find(c => String(c.id) === cabinIdStr);
      const basePrice = cabinObj ? cabinObj.base_price : null;
      
      let displayPrice = basePrice;
      let isClosed = false;
      let isPromo = false;

      if (priceData) {
        if (priceData.promo_description === 'CLOSED') {
          isClosed = true;
        } else if (priceData.custom_price && Number(priceData.custom_price) > 0) {
          displayPrice = priceData.custom_price;
        }
        isPromo = Boolean(
          priceData.is_promo === true ||
          priceData.is_promo === 1 ||
          priceData.is_promo === 'true' ||
          (priceData.promo_description && priceData.promo_description !== 'CLOSED')
        );
      }

      if (isClosed) {
        priceHtml = `<div class="day-price" style="color:#d46b6b; font-size:10px;">Закрыто</div>`;
      } else if (displayPrice) {
        const priceStyle = externalData ? 'text-decoration: line-through; opacity: 0.6;' : '';
        priceHtml = `<div class="day-price" style="${priceStyle}">${displayPrice}</div>`;
      }

      if (isPromo) {
        priceHtml += `<div class="day-promo">★</div>`;
      }

      // Если есть бронь, выводим имя / источник НАД ценой
      if (externalData) {
         cell.innerHTML += `<div class="external-source">${escapeHtml(externalData.source_name || 'Внешний')}</div>` + priceHtml;
      } else {
         cell.innerHTML += priceHtml;
      }

      // Обработчик клика (только для будущих дат)
      if (!isPast && !externalData) {
        cell.addEventListener('click', () => {
          if (selectedDates.has(dateStr)) {
            selectedDates.delete(dateStr);
            cell.classList.remove('selected');
          } else {
            selectedDates.add(dateStr);
            cell.classList.add('selected');
          }
          updateSelectionUI();
        });
      }

      calendarDays.appendChild(cell);
    }
  }

  // Навигация по месяцам
  prevMonthBtn.addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    selectedDates.clear();
    updateSelectionUI();
    renderCalendar();
  });
  
  nextMonthBtn.addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    selectedDates.clear();
    updateSelectionUI();
    renderCalendar();
  });

  // Быстрый выбор дат
  document.getElementById('selAllMonth').addEventListener('click', () => {
    selectedDates.clear();
    document.querySelectorAll('.day-cell:not(.past):not(.external)').forEach(cell => {
      selectedDates.add(cell.dataset.date);
    });
    renderCalendar();
    updateSelectionUI();
  });

  document.getElementById('selWeekdays').addEventListener('click', () => {
    selectedDates.clear();
    document.querySelectorAll('.day-cell:not(.friday):not(.saturday):not(.holiday):not(.past):not(.external)').forEach(cell => {
      selectedDates.add(cell.dataset.date);
    });
    renderCalendar();
    updateSelectionUI();
  });

  document.getElementById('selWeekends').addEventListener('click', () => {
    selectedDates.clear();
    document.querySelectorAll('.day-cell.friday:not(.past):not(.external), .day-cell.saturday:not(.past):not(.external)').forEach(cell => {
      selectedDates.add(cell.dataset.date);
    });
    renderCalendar();
    updateSelectionUI();
  });

  document.getElementById('selHolidays').addEventListener('click', () => {
    selectedDates.clear();
    document.querySelectorAll('.day-cell.holiday:not(.past):not(.external)').forEach(cell => {
      selectedDates.add(cell.dataset.date);
    });
    renderCalendar();
    updateSelectionUI();
  });

  document.getElementById('selClear').addEventListener('click', () => {
    selectedDates.clear();
    renderCalendar();
    updateSelectionUI();
  });

  // Обновление UI при выборе дат
  function updateSelectionUI() {
    selectedCountEl.textContent = selectedDates.size;
    
    if (selectedDates.size > 0) {
      controlsContainer.style.opacity = '1';
      controlsContainer.style.pointerEvents = 'auto';
      
      // Если выбран 1 день и у него есть цена, подставим её в форму
      if (selectedDates.size === 1) {
        const dateStr = Array.from(selectedDates)[0];
        const priceData = customPricesData.find(p => p.date === dateStr);
        if (priceData) {
          const cabinIdStr = cabinSelector.value;
          const cabinObj = cabinsList.find(c => String(c.id) === String(cabinIdStr));
          const basePrice = cabinObj ? cabinObj.base_price : null;

          if (priceData.custom_price && Number(priceData.custom_price) !== Number(basePrice)) {
            customPriceInput.value = priceData.custom_price;
          } else {
            customPriceInput.value = '';
          }

          const hasPromoText = Boolean(priceData.promo_description && priceData.promo_description !== 'CLOSED');
          const isPromoActive = Boolean(
            priceData.is_promo === true ||
            priceData.is_promo === 1 ||
            priceData.is_promo === 'true' ||
            hasPromoText
          );

          promoCheckbox.checked = isPromoActive;
          closeDatesCheckbox.checked = (priceData.promo_description === 'CLOSED');
          document.getElementById('promoDescInput').value = hasPromoText ? priceData.promo_description : '';
          document.getElementById('promoDescContainer').style.display = isPromoActive ? 'block' : 'none';
        } else {
          customPriceInput.value = '';
          promoCheckbox.checked = false;
          closeDatesCheckbox.checked = false;
          document.getElementById('promoDescInput').value = '';
          document.getElementById('promoDescContainer').style.display = 'none';
        }
      } else {
        customPriceInput.value = '';
        promoCheckbox.checked = false;
        closeDatesCheckbox.checked = false;
        document.getElementById('promoDescInput').value = '';
        document.getElementById('promoDescContainer').style.display = 'none';
      }
    } else {
      controlsContainer.style.opacity = '0.4';
      controlsContainer.style.pointerEvents = 'none';
      customPriceInput.value = '';
      promoCheckbox.checked = false;
      closeDatesCheckbox.checked = false;
      document.getElementById('promoDescInput').value = '';
      document.getElementById('promoDescContainer').style.display = 'none';
    }
  }

  // Toggle promo desc input
  function markUnsaved() {
    if (selectedDates.size > 0) window.hasUnsavedChanges = true;
  }
  
  // Вспомогательная функция для обновления цен "на лету"
  function liveUpdatePrices(callback) {
    if (selectedDates.size === 0) return;
    markUnsaved();
    selectedDates.forEach(dateStr => {
      let data = customPricesData.find(p => p.date === dateStr);
      if (!data) {
        data = { date: dateStr, custom_price: null, is_promo: false, promo_description: null };
        customPricesData.push(data);
      }
      callback(data);
    });
    renderCalendar();
  }

  customPriceInput.addEventListener('input', (e) => {
    const val = e.target.value;
    liveUpdatePrices(data => {
      data.custom_price = val ? parseInt(val) : null;
    });
  });
  
  closeDatesCheckbox.addEventListener('change', (e) => {
    const isClosed = e.target.checked;
    liveUpdatePrices(data => {
      if (isClosed) data.promo_description = 'CLOSED';
      else if (data.promo_description === 'CLOSED') data.promo_description = null;
    });
  });
  
  promoCheckbox.addEventListener('change', (e) => {
    const isChecked = e.target.checked;
    document.getElementById('promoDescContainer').style.display = isChecked ? 'block' : 'none';
    liveUpdatePrices(data => {
      data.is_promo = isChecked;
      if (!isChecked && data.promo_description !== 'CLOSED') {
        data.promo_description = null;
      }
    });
  });

  document.getElementById('promoDescInput').addEventListener('input', (e) => {
    const val = e.target.value;
    liveUpdatePrices(data => {
      data.promo_description = val;
      if (val && val.trim() !== '' && val !== 'CLOSED') {
        data.is_promo = true;
      }
    });
  });

  // Сохранение настроек
  savePricesBtn.addEventListener('click', async () => {
    const cabin_id = cabinSelector.value;
    const dates = Array.from(selectedDates);
    if (!cabin_id || dates.length === 0) return;

    // Определяем какую цену отправлять
    let finalPrice = customPriceInput.value ? parseInt(customPriceInput.value, 10) : null;
    
    if (!finalPrice) {
      const cabin = cabinsList.find(c => String(c.id) === String(cabin_id));
      if (cabin && cabin.base_price) {
        finalPrice = cabin.base_price;
      }
    }

    const originalText = savePricesBtn.textContent;
    savePricesBtn.textContent = 'Сохранение...';
    savePricesBtn.disabled = true;

    try {
      const promoDescVal = (document.getElementById('promoDescInput').value || '').trim();
      const isPromoActive = !closeDatesCheckbox.checked && Boolean(promoCheckbox.checked || (promoDescVal && promoDescVal !== 'CLOSED'));

      const payload = {
        cabin_id,
        dates,
        custom_price: finalPrice,
        is_promo: isPromoActive,
        is_closed: closeDatesCheckbox.checked,
        promo_description: closeDatesCheckbox.checked ? 'CLOSED' : (promoDescVal || null)
      };

      const res = await fetch('/api/admin/prices/bulk-upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data && data.success) {
        window.hasUnsavedChanges = false;
        window.showToast('Цены успешно сохранены', 'success');
      } else {
        throw new Error(data.error || 'Ошибка при сохранении');
      }
      
      // Снимаем выделение и перезагружаем цены
      selectedDates.clear();
      updateSelectionUI();
      await loadPrices(cabin_id);
      
      // Визуальный отклик кнопки
      savePricesBtn.textContent = 'Сохранено!';
      setTimeout(() => {
        savePricesBtn.textContent = originalText;
        savePricesBtn.disabled = false;
      }, 2000);
      
    } catch (e) {
      console.error(e);
      window.showToast(e.message || 'Ошибка при сохранении', 'error');
      savePricesBtn.textContent = originalText;
      savePricesBtn.disabled = false;
    }
  });

  // Сброс настроек
  clearPricesBtn.addEventListener('click', async () => {
    const cabin_id = cabinSelector.value;
    const dates = Array.from(selectedDates);
    if (!cabin_id || dates.length === 0) return;

    if (!confirm(`Вы уверены, что хотите сбросить кастомные настройки для ${dates.length} дней?`)) return;

    const originalText = clearPricesBtn.textContent;
    clearPricesBtn.textContent = 'Удаление...';
    clearPricesBtn.disabled = true;

    try {
      const payload = { cabin_id, dates, remove: true };

      const res = await fetch('/api/admin/prices/bulk-upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      window.hasUnsavedChanges = false;
      window.showToast('Настройки сброшены', 'success');
      
      selectedDates.clear();
      updateSelectionUI();
      await loadPrices(cabin_id);
    } catch (e) {
      console.error(e);
      window.showToast('Ошибка при сбросе', 'error');
    } finally {
      clearPricesBtn.textContent = originalText;
      clearPricesBtn.disabled = false;
    }
  });

  // Логаут
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (!confirm('Выйти из панели управления?')) return;
      try {
        await fetch('/api/admin/logout', { method: 'POST' });
        window.location.href = '/admin/login';
      } catch (e) {
        console.error('Logout error:', e);
      }
    });
  }

  // Индикация открытия/закрытия выпадающего списка выбора объекта
  const cabinSelectWrap = document.getElementById('cabinSelectWrap');
  if (cabinSelector && cabinSelectWrap) {
    cabinSelector.addEventListener('mousedown', () => {
      cabinSelectWrap.classList.toggle('is-open');
    });
    cabinSelector.addEventListener('focus', () => {
      cabinSelectWrap.classList.add('is-open');
    });
    cabinSelector.addEventListener('change', () => {
      cabinSelectWrap.classList.remove('is-open');
    });
    cabinSelector.addEventListener('blur', () => {
      cabinSelectWrap.classList.remove('is-open');
    });
  }

  // Управление временем заезда и выезда
  const checkInTimeInput = document.getElementById('checkInTimeInput');
  const checkOutTimeInput = document.getElementById('checkOutTimeInput');
  const saveStayTimesBtn = document.getElementById('saveStayTimesBtn');
  const stayTimesPanel = document.getElementById('stayTimesPanel');
  let savedCheckInTime = checkInTimeInput ? checkInTimeInput.value : '16:00';
  let savedCheckOutTime = checkOutTimeInput ? checkOutTimeInput.value : '14:00';

  function syncStayTimesDirtyState() {
    const currentIn = (checkInTimeInput ? checkInTimeInput.value : '').trim() || '16:00';
    const currentOut = (checkOutTimeInput ? checkOutTimeInput.value : '').trim() || '14:00';
    const isChanged = currentIn !== savedCheckInTime || currentOut !== savedCheckOutTime;
    if (saveStayTimesBtn) {
      saveStayTimesBtn.disabled = !isChanged;
    }
    if (stayTimesPanel) {
      stayTimesPanel.classList.toggle('is-pristine', !isChanged);
    }
  }

  if (checkInTimeInput) {
    checkInTimeInput.addEventListener('input', syncStayTimesDirtyState);
    checkInTimeInput.addEventListener('change', syncStayTimesDirtyState);
  }
  if (checkOutTimeInput) {
    checkOutTimeInput.addEventListener('input', syncStayTimesDirtyState);
    checkOutTimeInput.addEventListener('change', syncStayTimesDirtyState);
  }

  if (!window.showToast) {
    window.showToast = function (msg, type) {
      const container = document.getElementById('toast-container');
      if (!container) return alert(msg);
      const toast = document.createElement('div');
      toast.className = 'toast toast-' + (type || 'info');
      toast.textContent = msg;
      container.appendChild(toast);
      setTimeout(() => toast.remove(), 3500);
    };
  }

  async function loadStayTimes() {
    try {
      const res = await fetch('/api/admin/settings');
      const data = await res.json();
      if (data && data.success && data.data) {
        if (checkInTimeInput && data.data.checkInTime) {
          checkInTimeInput.value = data.data.checkInTime;
        }
        if (checkOutTimeInput && data.data.checkOutTime) {
          checkOutTimeInput.value = data.data.checkOutTime;
        }
      }
      savedCheckInTime = (checkInTimeInput ? checkInTimeInput.value : '').trim() || '16:00';
      savedCheckOutTime = (checkOutTimeInput ? checkOutTimeInput.value : '').trim() || '14:00';
      syncStayTimesDirtyState();
    } catch (e) {
      console.error('Ошибка загрузки времени заезда/выезда:', e);
      syncStayTimesDirtyState();
    }
  }

  if (saveStayTimesBtn) {
    saveStayTimesBtn.addEventListener('click', async () => {
      const checkInTime = (checkInTimeInput ? checkInTimeInput.value : '').trim() || '16:00';
      const checkOutTime = (checkOutTimeInput ? checkOutTimeInput.value : '').trim() || '14:00';

      const originalText = saveStayTimesBtn.textContent;
      saveStayTimesBtn.textContent = 'Сохранение...';
      saveStayTimesBtn.disabled = true;

      try {
        const res = await fetch('/api/admin/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ checkInTime, checkOutTime })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Ошибка при сохранении');

        savedCheckInTime = checkInTime;
        savedCheckOutTime = checkOutTime;
        if (typeof window.clearDirty === 'function') window.clearDirty();
        window.showToast('Время заезда и выезда сохранено', 'success');
      } catch (err) {
        console.error(err);
        window.showToast(err.message || 'Ошибка сохранения времени', 'error');
      } finally {
        saveStayTimesBtn.textContent = originalText;
        syncStayTimesDirtyState();
      }
    });
  }

  // Инициализация
  loadCabins();
  loadStayTimes();
  
  // Рисуем первоначальный пустой календарь
  renderCalendar();
});
