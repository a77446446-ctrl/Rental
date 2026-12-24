const dataStore = require('../../services/dataStore.service');

const STORES = {
  settings: ['settings', 'settings.json', { checkInTime: '16:00', checkOutTime: '14:00', siteSubtheme: 'none', siteSubthemeParticles: true }],
  amenities: ['amenities', 'amenities.json', {}],
  mainpage: ['mainpage', 'mainpage.json', {}],
  tags: ['tags', 'tags.json', []],
  cabinTags: ['cabin_tags', 'cabin_tags.json', {}],
};

const VALID_SUBTHEMES = new Set(['none', 'new-year', 'feb23', 'mar8', 'spring', 'may1', 'sep1', 'nov4']);

const DEFAULT_GLOBAL_BG_DIMMING = 65;
function normalizeGlobalBgDimming(value, fallback = DEFAULT_GLOBAL_BG_DIMMING) {
  const parsed = Number(value);
  const parsedFallback = Number(fallback);
  const safeValue = Number.isFinite(parsed)
    ? parsed
    : (Number.isFinite(parsedFallback) ? parsedFallback : DEFAULT_GLOBAL_BG_DIMMING);
  return Math.min(85, Math.max(0, Math.round(safeValue)));
}

async function read(store) {
  return dataStore.get(store[0], store[1], store[2]);
}

async function write(store, value) {
  return dataStore.set(store[0], store[1], value);
}

exports.getSettings = async (_req, res) => {
  try {
    res.json({ success: true, data: await read(STORES.settings) });
  } catch (err) {
    console.error('[settings.controller] GET /settings error:', err);
    res.status(500).json({ success: false, error: 'Ошибка загрузки настроек' });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const current = await read(STORES.settings);
    const next = { ...current, ...req.body };
    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'siteSubtheme')) {
      const requested = String(req.body.siteSubtheme || 'none').trim();
      next.siteSubtheme = VALID_SUBTHEMES.has(requested) ? requested : 'none';
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'siteSubthemeParticles')) {
      next.siteSubthemeParticles = req.body.siteSubthemeParticles !== false && req.body.siteSubthemeParticles !== 'false';
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'yandexMetrikaId')) {
      next.yandexMetrikaId = String(req.body.yandexMetrikaId || '').replace(/\D/g, '').slice(0, 20);
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'yandexVerification')) {
      const rawVer = String(req.body.yandexVerification || '').trim();
      const contentMatch = rawVer.match(/content=["']([^"']+)["']/i);
      const cleanedVer = (contentMatch ? contentMatch[1] : rawVer)
        .replace(/^yandex_/i, '')
        .replace(/\.html$/i, '')
        .trim()
        .slice(0, 128);
      next.yandexVerification = cleanedVer;
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'indexNowKey')) {
      next.indexNowKey = String(req.body.indexNowKey || '')
        .trim()
        .replace(/\.txt$/i, '')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 128);
    }
    await write(STORES.settings, next);
    res.json({ success: true, data: next });
  } catch (err) {
    console.error('[settings.controller] POST /settings error:', err);
    res.status(500).json({ success: false, error: 'Ошибка сохранения настроек' });
  }
};

exports.getAmenities = async (_req, res) => {
  try {
    res.json({ success: true, data: await read(STORES.amenities) });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Ошибка загрузки наполнения' });
  }
};

exports.updateAmenities = async (req, res) => {
  try {
    const { cabinId, selectedAmenities } = req.body;
    if (!cabinId || !Array.isArray(selectedAmenities)) {
      return res.status(400).json({ success: false, error: 'Некорректные данные наполнения' });
    }
    const next = await dataStore.update(...STORES.amenities, (current) => {
      current[cabinId] = selectedAmenities.map(String).slice(0, 100);
      return current;
    });
    res.json({ success: true, data: next[cabinId] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Ошибка сохранения наполнения' });
  }
};

exports.getMainpage = async (_req, res) => {
  try {
    res.json({ success: true, data: await read(STORES.mainpage) });
  } catch (err) {
    console.error('[settings.controller] GET /mainpage error:', err);
    res.status(500).json({ success: false, error: 'Ошибка загрузки главной страницы' });
  }
};

exports.updateMainpage = async (req, res) => {
  try {
    const previous = await read(STORES.mainpage);
    const next = {
      ...previous,
      ...req.body,
      global_bg_dimming: normalizeGlobalBgDimming(req.body.global_bg_dimming, previous.global_bg_dimming),
      contacts: { ...(previous.contacts || {}), ...(req.body.contacts || {}) },
      features_meta: req.body.features_meta || previous.features_meta || { label: '', title: '' },
      reviews_meta: req.body.reviews_meta || previous.reviews_meta || { label: '', title: '' },
    };
    if (next.logo && next.logo.url) {
      const { toSameOriginMediaPath } = require('../../routes/media.routes');
      next.logo.url = toSameOriginMediaPath(next.logo.url);
    }
    await write(STORES.mainpage, next);
    res.json({ success: true, data: next });
  } catch (err) {
    console.error('[settings.controller] POST /mainpage error:', err);
    res.status(500).json({ success: false, error: 'Ошибка сохранения главной страницы' });
  }
};

exports.getTags = async (_req, res) => {
  try {
    res.json({ success: true, data: await read(STORES.tags) });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Ошибка загрузки тегов' });
  }
};

exports.updateTags = async (req, res) => {
  try {
    if (!Array.isArray(req.body.tags)) {
      return res.status(400).json({ success: false, error: 'Ожидается массив тегов' });
    }
    const tags = req.body.tags.map(String).map((tag) => tag.trim()).filter(Boolean).slice(0, 100);
    await write(STORES.tags, tags);
    res.json({ success: true, data: tags });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Ошибка сохранения тегов' });
  }
};

exports.getCabinTags = async (_req, res) => {
  try {
    res.json({ success: true, data: await read(STORES.cabinTags) });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Ошибка загрузки тегов домиков' });
  }
};

exports.updateCabinTags = async (req, res) => {
  try {
    const { cabinId, selectedTags } = req.body;
    if (!cabinId || !Array.isArray(selectedTags)) {
      return res.status(400).json({ success: false, error: 'Некорректные данные тегов' });
    }
    const next = await dataStore.update(...STORES.cabinTags, (current) => {
      current[cabinId] = selectedTags.map(String).slice(0, 100);
      return current;
    });
    res.json({ success: true, data: next[cabinId] });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Ошибка сохранения тегов домика' });
  }
};
