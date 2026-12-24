const { config } = require('../config/env');
const crypto = require('crypto');
const sharp = require('sharp');
const { formatDateRu } = require('../utils/dateFormat');

const MAX_TIMEOUT_MS = 12000;
const RETRY_DELAYS_MS = [0, 1000, 2000, 3000, 4000];
const processedMaxUpdateIds = new Set();
const MAX_API_URLS = ['https://platform-api2.max.ru', 'https://platform-api.max.ru'];

function maxApiBaseCandidates() {
  const configured = String(config.maxApiUrl || MAX_API_URLS[0]).replace(/\/+$/, '');
  return [...new Set([configured, ...MAX_API_URLS])];
}

function isTlsCertificateError(error) {
  const code = error?.cause?.code || error?.code || '';
  return [
    'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
    'SELF_SIGNED_CERT_IN_CHAIN',
    'DEPTH_ZERO_SELF_SIGNED_CERT',
    'CERT_HAS_EXPIRED',
  ].includes(code);
}

function wait(delayMs) {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

function getAbortSignal() {
  return typeof globalThis.AbortSignal?.timeout === 'function'
    ? globalThis.AbortSignal.timeout(MAX_TIMEOUT_MS)
    : undefined;
}

function sanitizeMessageText(text) {
  return String(text || '').replace(/</g, '&lt;').replace(/>/g, '&gt;').trim();
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function attachmentLabel(attachment) {
  if (attachment.mediaType === 'image') return 'Фото';
  if (attachment.mediaType === 'video') return 'Видео';
  if (attachment.mediaType === 'audio') return 'Аудио';
  return 'Файл';
}

/**
 * Выполняет сетевой запрос к MAX Bot API
 */
async function callMaxApi(method, payload = {}) {
  if (!config.maxBotToken) {
    console.warn('[MAX] Токен бота МАКС (MAX_BOT_TOKEN) не задан.');
    return false;
  }

  const targetId = payload.user_id || payload.chat_id || config.maxChatId;

  if (!targetId) {
    console.warn('[MAX] Target ID (MAX_CHAT_ID) не задан.');
    return false;
  }

  const isMessage = method === 'sendMessage' || method === 'messages';
  const bodyContent = isMessage
    ? {
        text: payload.text,
        ...(payload.attachments ? { attachments: payload.attachments } : {}),
        ...(payload.photo ? { photo: payload.photo } : {})
      }
    : payload;

  const paramCandidates = isMessage
    ? (payload.user_id ? ['user_id', 'chat_id'] : ['chat_id', 'user_id'])
    : [null];

  let lastError = null;

  for (const baseUrl of maxApiBaseCandidates()) {
    let skipBase = false;

    for (const param of paramCandidates) {
      const url = isMessage
        ? `${baseUrl}/messages?${param}=${encodeURIComponent(targetId)}`
        : `${baseUrl}/${method.replace(/^\/+/, '')}`;
      let receivedResponse = false;

      for (const delayMs of RETRY_DELAYS_MS) {
        if (delayMs) await wait(delayMs);

        try {
          const response = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': config.maxBotToken
            },
            body: JSON.stringify(bodyContent),
            signal: getAbortSignal(),
          });

          receivedResponse = true;
          if (response.ok) return true;

          const details = await response.text();
          lastError = new Error(`HTTP ${response.status}: ${details.slice(0, 300)}`);

          if (details.includes('attachment.not.ready')) {
            lastError = new Error(`Вложение MAX ещё обрабатывается: ${details.slice(0, 200)}`);
            continue;
          }

          if (param) {
            console.warn(`[MAX] Вызов с ?${param}=${targetId} вернул HTTP ${response.status}: ${details.slice(0, 150)}. Пробуем альтернативный параметр...`);
            break;
          }
        } catch (error) {
          lastError = error;
          if (isTlsCertificateError(error)) {
            skipBase = true;
            break;
          }
        }
      }

      if (skipBase || !receivedResponse) break;
    }

    if (skipBase) continue;
  }

  console.error('[MAX] Ошибка отправки запроса к API МАКС:', lastError?.message);
  return false;
}

function getMaxWebhookSecret() {
  const explicit = String(config.maxWebhookSecret || '').trim();
  if (explicit) return explicit;
  if (!config.maxBotToken || !config.cookieSecret) return '';
  return crypto
    .createHmac('sha256', config.cookieSecret)
    .update(`max-webhook:${config.maxBotToken}`)
    .digest('hex');
}

function isValidMaxWebhook(providedSecret) {
  const expected = getMaxWebhookSecret();
  const actual = String(providedSecret || '');
  if (!expected || actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

function isTrustedMaxMediaUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const apiHost = new URL(config.maxApiUrl).hostname.toLowerCase();
    const hostname = url.hostname.toLowerCase();
    const trustedCdnSuffixes = [
      '.max.ru', '.oneme.ru', '.okcdn.ru', '.mycdn.me',
      '.userapi.com', '.vkuserphoto.ru', '.vkuservideo.net', '.vk.me'
    ];
    return ['http:', 'https:'].includes(url.protocol)
      && (
        hostname === apiHost
        || hostname === 'max.ru'
        || trustedCdnSuffixes.some((suffix) => hostname.endsWith(suffix))
      );
  } catch (_error) {
    return false;
  }
}

const HEX_MAP = {
  '0': '\u200B\u200B', '1': '\u200B\u200C', '2': '\u200B\u200D', '3': '\u200C\u200B',
  '4': '\u200C\u200C', '5': '\u200C\u200D', '6': '\u200D\u200B', '7': '\u200D\u200C',
  '8': '\u200D\u200D', '9': '\uFEFF\u200B', 'a': '\uFEFF\u200C', 'b': '\uFEFF\u200D',
  'c': '\u200B\uFEFF', 'd': '\u200C\uFEFF', 'e': '\u200D\uFEFF', 'f': '\uFEFF\uFEFF',
  '-': '\u200E'
};

const REVERSE_HEX_MAP = {};
for (const [k, v] of Object.entries(HEX_MAP)) REVERSE_HEX_MAP[v] = k;

const INVISIBLE_PREFIX = '\u200B\u200D\uFEFF';
const INVISIBLE_SUFFIX = '\uFEFF\u200D\u200B';

function encodeInvisibleToken(token) {
  if (!token) return '';
  let res = INVISIBLE_PREFIX;
  for (const ch of String(token).toLowerCase()) {
    res += HEX_MAP[ch] || '';
  }
  return res + INVISIBLE_SUFFIX;
}

function extractToken(payloadOrText) {
  const rawStr = typeof payloadOrText === 'string' ? payloadOrText : JSON.stringify(payloadOrText || '');

  // 1. Проверяем невидимый токен
  const start = rawStr.indexOf(INVISIBLE_PREFIX);
  const end = rawStr.indexOf(INVISIBLE_SUFFIX);
  if (start !== -1 && end > start) {
    const hidden = rawStr.slice(start + INVISIBLE_PREFIX.length, end);
    let token = '';
    let i = 0;
    while (i < hidden.length) {
      if (hidden[i] === '\u200E') {
        token += '-';
        i += 1;
      } else {
        const pair = hidden.slice(i, i + 2);
        token += REVERSE_HEX_MAP[pair] || '';
        i += 2;
      }
    }
    if (/^[a-f0-9-]+$/i.test(token)) return token;
  }

  // 2. Фоллбэк на видимый #token:UUID
  const visibleMatch = rawStr.match(/#token:([a-f0-9-]+)/i);
  if (visibleMatch && visibleMatch[1]) return visibleMatch[1];

  return null;
}

/**
 * Отправляет уведомление о новом бронировании в МАКС
 * @param {Object} bookingData - данные о бронировании
 */
async function sendBookingNotification(bookingData) {
  if (!config.maxBotToken || !config.maxChatId) {
    console.warn('[MAX] Токен или Chat ID не заданы. Уведомление в МАКС пропущено.');
    return false;
  }

  const {
    cabinName,
    checkIn,
    checkOut,
    nightsCount,
    totalPrice,
    guestName,
    guestPhone,
    guestTelegram,
    guestsCount,
    withPets,
    petTypes,
    extrasSnapshot,
    comment,
    chatToken
  } = bookingData;

  const tokenTag = chatToken
    ? `\n\n💬 Чтобы ответить гостю на сайт, зажмите это сообщение и нажмите «Ответить».\n#token:${chatToken}`
    : '';
  let commentLine = '';
  if (comment) {
    commentLine = '📝 Комментарий: ' + comment;
  }
  
  let petText = '';
    if (withPets) {
      if (Array.isArray(petTypes) && petTypes.length > 0) {
        const typeNames = petTypes.map(t => t === 'dog' ? 'собака' : (t === 'cat' ? 'кошка' : t));
        petText = ' (+ питомцы: ' + typeNames.join(', ') + ')';
      } else {
        petText = ' (+ питомец)';
      }
    }
    let extrasText = '';
    if (Array.isArray(extrasSnapshot) && extrasSnapshot.length > 0) {
      extrasText = '\nДоплаты:\n' + extrasSnapshot.map(e => `- ${e.name}: ${e.price} ₽`).join('\n');
    }

  const text = `
🌲 Новое бронирование!

🏡 Домик: ${cabinName}
📅 Даты: ${formatDateRu(checkIn)} — ${formatDateRu(checkOut)}
👥 Гостей: ${guestsCount}${petText}
🌙 Ночей: ${nightsCount}
💰 Сумма: ${totalPrice} ₽${extrasText}

👤 Гость: ${guestName}
📞 Телефон: ${guestPhone}
💬 Контакт MAX: ${guestTelegram ? guestTelegram : 'не указан'}${tokenTag}
${commentLine}
  `.trim();

  let baseUrlStr = config.baseUrl || 'http://localhost:3000';
  if (!/^https?:\/\//i.test(baseUrlStr)) {
    baseUrlStr = 'https://' + baseUrlStr;
  }
  const adminUrl = new URL('/admin/bookings.html', baseUrlStr).toString();

  const messagePayload = {
    chat_id: config.maxChatId,
    text: text + '\n\n🔗 Открыть заявку в админке: ' + adminUrl,
  };

  return await callMaxApi('sendMessage', messagePayload);
}

/**
 * Отправляет текстовое сообщение от гостя в МАКС администраторам
 */
async function notifyAdmin(token, text, guestName = null) {
  if (!config.maxBotToken || !config.maxChatId) {
    return false;
  }

  const alias = guestName ? `от: ${guestName}` : `(Гость ${token.split('-')[0]})`;

  const messageText = `
💬 Новое сообщение из чата ${alias}

${text}

💬 Чтобы ответить гостю, зажмите это сообщение и нажмите «Ответить».
#token:${token}
  `.trim();

  return await callMaxApi('sendMessage', {
    chat_id: config.maxChatId,
    text: messageText,
  });
}

/**
 * Извлекает вложение (фото/видео/аудио/файл), переданное администратором в МАКС
 */
function findMediaUrl(value, depth = 0) {
  if (depth > 6 || value === null || value === undefined) return null;
  if (typeof value === 'string') {
    return /^https?:\/\//i.test(value) ? value : null;
  }
  if (Array.isArray(value)) {
    for (let index = value.length - 1; index >= 0; index -= 1) {
      const found = findMediaUrl(value[index], depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof value !== 'object') return null;

  const preferredKeys = ['url', 'download_url', 'downloadUrl', 'file_url', 'video_url', 'photo_url', 'src'];
  for (const key of preferredKeys) {
    const found = findMediaUrl(value[key], depth + 1);
    if (found) return found;
  }

  const entries = Object.values(value);
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const found = findMediaUrl(entries[index], depth + 1);
    if (found) return found;
  }
  return null;
}

async function requestMaxUploadEndpoint(mediaType) {
  for (const baseUrl of maxApiBaseCandidates()) {
    try {
      const response = await fetch(`${baseUrl}/uploads?type=${encodeURIComponent(mediaType)}`, {
        method: 'POST',
        headers: { 'Authorization': config.maxBotToken },
        signal: getAbortSignal(),
      });
      if (!response.ok) continue;
      const result = await response.json();
      if (result?.url) return result;
    } catch (_error) {
      // Резервный домен MAX будет проверен следующим.
    }
  }
  throw new Error('MAX не вернул URL для загрузки вложения');
}

function findMaxUploadToken(value, depth = 0) {
  if (!value || depth > 5 || typeof value !== 'object') return null;
  if (typeof value.token === 'string' && value.token.trim()) return value.token.trim();

  for (const nested of Object.values(value)) {
    const token = findMaxUploadToken(nested, depth + 1);
    if (token) return token;
  }
  return null;
}

function tokenFromUploadUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    for (const [key, value] of url.searchParams.entries()) {
      if (key.toLowerCase().includes('token') && value) return value;
    }
  } catch (_error) {}
  return null;
}

async function prepareMaxUpload(fileBuffer, attachment, sourceMimeType) {
  let buffer = Buffer.from(fileBuffer);
  let mimeType = attachment.mimeType || sourceMimeType || 'application/octet-stream';
  let name = attachment.name || ('attachment.' + (attachment.mediaType || 'file'));
  const normalizedMimeType = mimeType.split(';', 1)[0].trim().toLowerCase();

  // MAX не принимает WebP/AVIF: чат хранит их компактно, а для MAX создаём совместимую JPEG-копию.
  if (attachment.mediaType === 'image' && ['image/webp', 'image/avif'].includes(normalizedMimeType)) {
    buffer = await sharp(buffer)
      .flatten({ background: '#f2ede3' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    mimeType = 'image/jpeg';
    name = String(name).replace(/\.[^.]+$/, '') + '.jpg';
  }

  return { buffer, mimeType, name };
}

async function uploadAttachmentToMax(attachment) {
  const mediaType = ['image', 'video', 'audio'].includes(attachment.mediaType)
    ? attachment.mediaType
    : 'file';
  let rawUrl = String(attachment.url || '');
  let sourceUrl;
  let isPocketbaseLocal = false;
  if (rawUrl.startsWith('/media/pocketbase/')) {
    const rest = rawUrl.slice('/media/pocketbase/'.length);
    sourceUrl = new URL('/api/files/' + rest, config.pocketbaseUrl || 'http://127.0.0.1:8090');
    isPocketbaseLocal = true;
  } else if (rawUrl.startsWith('/api/files/')) {
    sourceUrl = new URL(rawUrl, config.pocketbaseUrl || 'http://127.0.0.1:8090');
    isPocketbaseLocal = true;
  } else {
    sourceUrl = new URL(rawUrl, config.baseUrl || 'http://127.0.0.1:3000');
  }
  let sourceResponse = await fetch(sourceUrl, { signal: getAbortSignal() });
  if (!sourceResponse.ok && isPocketbaseLocal) {
    try {
      const { pbAdmin, ensureAdminAuth } = require('../config/pocketbase');
      await ensureAdminAuth();
      if (pbAdmin && pbAdmin.authStore && pbAdmin.authStore.token) {
        sourceResponse = await fetch(sourceUrl, {
          headers: { Authorization: pbAdmin.authStore.token },
          signal: getAbortSignal(),
        });
      }
    } catch (_authErr) {}
  }
  if (!sourceResponse.ok) {
    throw new Error(`Не удалось получить вложение для MAX: HTTP ${sourceResponse.status}`);
  }

  const declaredSize = Number(sourceResponse.headers.get('content-length') || 0);
  if (declaredSize > 50 * 1024 * 1024) throw new Error('Вложение для MAX превышает 50 МБ');

  const sourceBuffer = await sourceResponse.arrayBuffer();
  if (sourceBuffer.byteLength > 50 * 1024 * 1024) throw new Error('Вложение для MAX превышает 50 МБ');

  const prepared = await prepareMaxUpload(
    sourceBuffer,
    attachment,
    sourceResponse.headers.get('content-type')
  );
  const endpoint = await requestMaxUploadEndpoint(mediaType);
  const uploadForm = new FormData();
  uploadForm.append('data', new Blob([prepared.buffer], { type: prepared.mimeType }), prepared.name);

  const uploadResponse = await fetch(endpoint.url, {
    method: 'POST',
    body: uploadForm,
    signal: getAbortSignal(),
  });
  if (!uploadResponse.ok) {
    throw new Error(`MAX отклонил загрузку вложения: HTTP ${uploadResponse.status}`);
  }

  const responseText = await uploadResponse.text();
  let uploaded = {};
  if (responseText.trim().startsWith('{')) {
    try { uploaded = JSON.parse(responseText); } catch (_error) {}
  }

  const token = findMaxUploadToken(uploaded)
    || findMaxUploadToken(endpoint)
    || tokenFromUploadUrl(endpoint.url);
  const payload = token ? { token } : null;
  if (!payload) throw new Error('MAX не вернул токен загруженного вложения');

  return { type: mediaType, payload };
}

function extractMaxAttachment(msg) {
  if (!msg || typeof msg !== 'object') return null;

  const attachments = msg.attachments || msg.body?.attachments || msg.link?.message?.attachments || [];
  if (Array.isArray(attachments) && attachments.length > 0) {
    for (const att of attachments) {
      const type = String(att.type || att.media_type || '').toLowerCase();
      const mediaType = type.includes('video') ? 'video' : (type.includes('audio') ? 'audio' : (type.includes('file') ? 'file' : 'image'));
      const url = findMediaUrl(att);
      const attachmentToken = att.payload?.token || att.token || null;
      if (url || attachmentToken) {
        return {
          kind: 'attachment', mediaType, url, token: attachmentToken,
          name: att.name || att.payload?.name || (type.includes('video') ? 'video.mp4' : 'file.jpg')
        };
      }
    }
  }

  const video = msg.video || msg.body?.video;
  if (video) {
    const target = Array.isArray(video) ? video[video.length - 1] : video;
    const url = findMediaUrl(target);
    if (url) {
      return {
        kind: 'attachment',
        mediaType: 'video',
        url: url,
        name: target.name || 'video.mp4'
      };
    }
  }

  const photo = msg.photo || msg.image || msg.file || msg.body?.photo || msg.body?.image;
  if (photo) {
    const target = Array.isArray(photo) ? photo[photo.length - 1] : photo;
    const url = findMediaUrl(target);
    if (url) {
      return {
        kind: 'attachment',
        mediaType: 'image',
        url: url,
        name: target.name || 'photo.jpg'
      };
    }
  }

  return null;
}

async function resolveMaxAttachmentUrl(maxAttachment) {
  if (maxAttachment?.url) return maxAttachment.url;
  if (maxAttachment?.mediaType !== 'video' || !maxAttachment.token) return null;
  for (const baseUrl of maxApiBaseCandidates()) {
    try {
      const response = await fetch(`${baseUrl}/videos/${encodeURIComponent(maxAttachment.token)}`, {
        headers: { 'Authorization': config.maxBotToken }, signal: getAbortSignal(),
      });
      if (!response.ok) continue;
      const details = await response.json();
      const url = findMediaUrl(details?.urls) || findMediaUrl(details?.thumbnail);
      if (url) return url;
    } catch (_error) { /* Проверяем резервный домен MAX. */ }
  }
  return null;
}

/** Загружает вложение из MAX в PocketBase и возвращает постоянный URL. */
async function uploadMaxAttachment(maxAttachment) {
  if (!maxAttachment) return null;
  const resolvedUrl = await resolveMaxAttachmentUrl(maxAttachment);
  if (!resolvedUrl) return null;
  const resolvedAttachment = { ...maxAttachment, url: resolvedUrl };
  if (resolvedUrl.includes('supabase.co') || resolvedUrl.includes('/storage/v1/') || resolvedUrl.includes('/api/files/')) {
    return resolvedAttachment;
  }

  try {
    const storageService = require('./storage.service');
    // Сначала пробуем скачать напрямую без Authorization (подписанные CDN-ссылки MAX часто отвергают лишний заголовок)
    let response = await fetch(resolvedUrl, { signal: getAbortSignal(), redirect: 'follow' });
    let contentType = String(response.headers.get('content-type') || '').toLowerCase();
    if ((!response.ok || contentType.includes('text/html')) && config.maxBotToken) {
      response = await fetch(resolvedUrl, {
        headers: { 'Authorization': config.maxBotToken },
        signal: getAbortSignal(),
        redirect: 'follow',
      });
      contentType = String(response.headers.get('content-type') || '').toLowerCase();
    }

    if (response.ok && !contentType.includes('text/html')) {
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length >= 12) {
        const mimeType = contentType || (resolvedAttachment.mediaType === 'video' ? 'video/mp4' : 'image/jpeg');
        const fallbackName = resolvedAttachment.mediaType === 'video'
          ? 'video.mp4'
          : (resolvedAttachment.mediaType === 'audio' ? 'audio.ogg' : 'photo.jpg');
        const uploaded = await storageService.uploadChatAttachment(buffer, resolvedAttachment.name || fallbackName, mimeType);
        return {
          kind: 'attachment',
          mediaType: uploaded.mediaType || resolvedAttachment.mediaType || 'image',
          url: uploaded.url,
          name: uploaded.name || resolvedAttachment.name || fallbackName
        };
      }
    }
  } catch (err) {
    console.warn('[MAX] Попытка скачивания напрямую сбоила, включается прокси:', err.message);
  }

  // Если прямая загрузка в Supabase сбоила, оборачиваем в наш роутер-прокси
  const proxyUrl = `/api/chat/max-media?url=${encodeURIComponent(resolvedUrl)}`;
  return {
    kind: 'attachment',
    mediaType: resolvedAttachment.mediaType || 'image',
    url: proxyUrl,
    name: resolvedAttachment.name || 'file'
  };
}

/**
 * Отправляет вложение от гостя в МАКС администраторам
 */
async function notifyAdminAttachment(token, attachment, guestName = null) {
  if (!config.maxBotToken || !config.maxChatId) {
    return false;
  }

  const alias = guestName ? `от: ${guestName}` : `(Гость ${token.split('-')[0]})`;
  const label = attachmentLabel(attachment);
  const caption = `
💬 Новое ${label.toLowerCase()} из чата ${alias}

💬 Чтобы ответить гостю, зажмите это сообщение и нажмите «Ответить».
#token:${token}
  `.trim();

  try {
    const maxAttachment = await uploadAttachmentToMax(attachment);
    await wait(attachment.mediaType === 'image' ? 800 : 1200);
    const delivered = await callMaxApi('sendMessage', {
      chat_id: config.maxChatId, text: caption, attachments: [maxAttachment],
    });
    if (delivered) return true;
  } catch (error) {
    console.error('[MAX] Не удалось передать вложение администратору:', error.message);
  }

  // Резервная отправка: если MAX не принял файл напрямую, отправляем публичную ссылку, чтобы админ увидел фото
  try {
    let baseOrigin = config.baseUrl || 'http://localhost:3000';
    if (!/^https?:\/\//i.test(baseOrigin)) baseOrigin = 'https://' + baseOrigin;
    const publicLink = new URL(String(attachment.url || ''), baseOrigin).href;
    return await callMaxApi('sendMessage', {
      chat_id: config.maxChatId,
      text: `${caption}\n\n🔗 Открыть ${label.toLowerCase()}: ${publicLink}`,
    });
  } catch (_fallbackErr) {
    return false;
  }
}

/**
 * Обрабатывает вебхук от МАКС при ответе администратора
 * @param {Object} payload - тело запроса от МАКС
 * @param {Function} saveMessageFn - функция сохранения сообщения в базу
 */
async function handleMaxWebhook(payload, saveMessageFn) {
  if (!payload || typeof payload !== 'object') return;

  const updateId = payload.update_id || payload.id || payload.message?.body?.mid || payload.data?.body?.mid;
  if (updateId) {
    if (processedMaxUpdateIds.has(updateId)) return;
    processedMaxUpdateIds.add(updateId);
    if (processedMaxUpdateIds.size > 200) {
      processedMaxUpdateIds.delete(processedMaxUpdateIds.values().next().value);
    }
  }

  const msg = payload.message || payload.data || payload;
  const textRaw = msg.text || msg.body?.text || msg.caption || '';
  const senderId = msg.sender?.user_id || msg.sender?.id || msg.user_id;
  const recipientChatId = msg.recipient?.chat_id || msg.recipient?.user_id || msg.chat_id;

  // Если кто-то пишет боту команду /id или "айди", бот автоматически сообщает его MAX ID
  if (/^\/?(id|айди|myid)$/i.test(textRaw.trim()) && (senderId || recipientChatId)) {
    await callMaxApi('sendMessage', {
      user_id: senderId || recipientChatId,
      text: `👤 Ваш MAX ID: ${senderId || recipientChatId}\n\nУкажите это значение в переменной MAX_CHAT_ID.`
    });
    return;
  }

  // Проверяем, что ответ пришёл из настроенного админского чата/аккаунта MAX
  const expectedChatId = String(config.maxChatId || '').trim();
  const observedIds = [senderId, recipientChatId].filter((id) => id !== undefined && id !== null && String(id).trim() !== '').map(String);
  if (expectedChatId && observedIds.length > 0 && !observedIds.includes(expectedChatId)) {
    return;
  }

  // Ищем токен чата во всех возможных местах цитируемого/прикрепеленного сообщения MAX
  const quotedContext = msg.reply_to_message ||
    msg.replyTo ||
    msg.link ||
    msg.quoted_message ||
    msg.body?.link;

  const chatToken = extractToken(quotedContext);
  if (!chatToken) {
    return;
  }

  // 1. Проверяем вложения (картинка/видео/файл), присланные администратором из МАКС
  const rawAttachment = extractMaxAttachment(msg);
  if (rawAttachment && typeof saveMessageFn === 'function') {
    const uploadedAttachment = await uploadMaxAttachment(rawAttachment);
    if (uploadedAttachment) {
      await saveMessageFn(chatToken, JSON.stringify(uploadedAttachment), 'admin');
    }
  }

  // 2. Сохраняем текстовый ответ (или подпись к фото)
  const replyText = textRaw;
  if (replyText && typeof saveMessageFn === 'function') {
    const sanitized = sanitizeMessageText(replyText);
    await saveMessageFn(chatToken, sanitized, 'admin');
  }
}

/**
 * Запускает Long Polling для МАКС бота (полезно для локальной разработки)
 */
async function fetchMaxUpdates(marker = null) {
  const query = marker !== null && marker !== undefined ? `?marker=${encodeURIComponent(marker)}` : '';
  for (const baseUrl of maxApiBaseCandidates()) {
    try {
      const response = await fetch(`${baseUrl}/updates${query}`, {
        headers: { 'Authorization': config.maxBotToken },
        signal: getAbortSignal(),
      });
      if (response.ok) return response;
    } catch (_error) {
      // Следующий API-домен используется как резервный.
    }
  }
  return null;
}

let maxPollingStarted = false;
let maxPollingMarker = null;
function startMaxPolling(saveMessageFn) {
  if (!config.maxBotToken) return;
  if (maxPollingStarted) return;
  maxPollingStarted = true;

  const pollingStartedAt = Date.now();
  console.log('🤖 Запущен локальный Polling МАКС бота...');

  async function poll() {
    try {
      const response = await fetchMaxUpdates(maxPollingMarker);
      if (!response) throw new Error('API MAX недоступен');
      const json = await response.json();

      if (json && json.marker !== undefined && json.marker !== null) {
        maxPollingMarker = json.marker;
      }

      if (json && Array.isArray(json.updates) && json.updates.length > 0) {
        for (const update of json.updates) {
          const ts = Number(update.timestamp || update.message?.timestamp || 0);
          const tsMs = ts > 0 && ts < 1e12 ? ts * 1000 : ts;
          if (tsMs > 0 && tsMs < pollingStartedAt - 5000) {
            continue;
          }
          await handleMaxWebhook(update, saveMessageFn);
        }
      }
    } catch (_err) {
      // Игнорируем сетевые ошибки при поллинге
    }

    setTimeout(poll, 2000);
  }

  poll();
}

module.exports = {
  callMaxApi,
  sendBookingNotification,
  notifyAdmin,
  notifyAdminAttachment,
  prepareMaxUpload,
  handleMaxWebhook,
  isValidMaxWebhook,
  isTrustedMaxMediaUrl,
  getMaxWebhookSecret,
  startMaxPolling,
};
