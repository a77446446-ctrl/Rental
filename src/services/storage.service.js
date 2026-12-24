const { pbAdmin, pb } = require('../config/pocketbase');
const crypto = require('crypto');
const sharp = require('sharp');

const CHAT_IMAGE_MAX_EDGE = 1920;
const CHAT_IMAGE_QUALITY = 78;
const CHAT_IMAGE_MAX_PIXELS = 60_000_000;

const IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
};

function assertImageMime(mimeType) {
  const extension = IMAGE_EXTENSIONS[mimeType];
  if (!extension) throw new Error('Допустимы только JPG, PNG, WEBP, AVIF, GIF, SVG, MP4 или WEBM');
  return extension;
}

function mediaValidationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function safeAttachmentName(originalName, fallback) {
  const basename = Array.from(String(originalName || '').split(/[\\/]/).pop())
    .filter((character) => character.codePointAt(0) >= 32 && !'<>:"|?*'.includes(character))
    .join('')
    .trim();
  return basename || fallback;
}

async function optimizeChatImage(fileBuffer, originalName, detected) {
  if (detected.mediaType !== 'image' || detected.mimeType === 'image/gif') {
    return {
      buffer: fileBuffer,
      mimeType: detected.mimeType,
      extension: detected.extension,
      name: safeAttachmentName(originalName, 'attachment.' + detected.extension),
    };
  }

  try {
    const buffer = await sharp(fileBuffer, { limitInputPixels: CHAT_IMAGE_MAX_PIXELS })
      .rotate()
      .resize({
        width: CHAT_IMAGE_MAX_EDGE,
        height: CHAT_IMAGE_MAX_EDGE,
        fit: 'inside',
        withoutEnlargement: true,
      })
      // Sharp удаляет EXIF и GPS, если явно не вызывать withMetadata().
      .webp({ quality: CHAT_IMAGE_QUALITY, effort: 4, smartSubsample: true })
      .toBuffer();

    const sourceName = safeAttachmentName(originalName, 'photo');
    const baseName = sourceName.replace(/\.[^.]+$/, '').trim() || 'photo';
    return {
      buffer,
      mimeType: 'image/webp',
      extension: 'webp',
      name: baseName + '.webp',
    };
  } catch (err) {
    // Например, HEIC/HEIF с iPhone без системного декодера libheif — сохраняем исходный валидный файл
    if (detected.mimeType === 'image/heic' || detected.mimeType === 'image/heif') {
      return {
        buffer: fileBuffer,
        mimeType: detected.mimeType,
        extension: detected.extension,
        name: safeAttachmentName(originalName, 'photo.' + detected.extension),
      };
    }
    console.warn('[storage] optimizeChatImage fallback error:', err.message);
    throw mediaValidationError('Не удалось обработать изображение: файл повреждён или имеет слишком большое разрешение');
  }
}

function detectMediaFile(fileBuffer, declaredMime = '') {
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length < 12) {
    throw mediaValidationError('Файл повреждён или имеет неизвестный формат');
  }
  const hex = fileBuffer.subarray(0, 16).toString('hex');
  const ascii = fileBuffer.subarray(0, 16).toString('ascii');
  if (hex.startsWith('ffd8ff')) return { mimeType: 'image/jpeg', extension: 'jpg', mediaType: 'image' };
  if (hex.startsWith('89504e470d0a1a0a')) return { mimeType: 'image/png', extension: 'png', mediaType: 'image' };
  if (ascii.startsWith('GIF87a') || ascii.startsWith('GIF89a')) return { mimeType: 'image/gif', extension: 'gif', mediaType: 'image' };
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return { mimeType: 'image/webp', extension: 'webp', mediaType: 'image' };
  if (ascii.slice(4, 8) === 'ftyp') {
    const brand = ascii.slice(8, 12).replace(/\0/g, '').trim().toLowerCase();
    // AVIF
    if (/^(avif|avis|mif1|msf1)$/.test(brand)) {
      return { mimeType: 'image/avif', extension: 'avif', mediaType: 'image' };
    }
    // HEIC / HEIF (iPhone photos)
    if (/^(heic|heix|heim|heis|hevc|hevx|hevm|hevs|mif1|msf1)$/.test(brand)) {
      return { mimeType: 'image/heic', extension: 'heic', mediaType: 'image' };
    }
    // If browser/phone declared this as an image, trust it (handles edge-case ftyp brands)
    if (String(declaredMime).startsWith('image/')) {
      const ext = String(declaredMime).split('/')[1] || 'heic';
      return { mimeType: declaredMime, extension: ext.replace('+', ''), mediaType: 'image' };
    }
    // Audio in MP4/M4A container
    const mediaType = String(declaredMime).startsWith('audio/') ? 'audio' : 'video';
    return {
      mimeType: mediaType === 'audio' ? 'audio/mp4' : 'video/mp4',
      extension: mediaType === 'audio' ? 'm4a' : 'mp4',
      mediaType,
    };
  }
  if (hex.startsWith('1a45dfa3')) {
    const mediaType = String(declaredMime).startsWith('audio/') ? 'audio' : 'video';
    return { mimeType: `${mediaType}/webm`, extension: 'webm', mediaType };
  }
  if (ascii.startsWith('OggS')) {
    const mediaType = String(declaredMime).startsWith('video/') ? 'video' : 'audio';
    return { mimeType: `${mediaType}/ogg`, extension: 'ogg', mediaType };
  }
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WAVE') {
    return { mimeType: 'audio/wav', extension: 'wav', mediaType: 'audio' };
  }
  if (ascii.startsWith('ID3') || (fileBuffer[0] === 0xff && (fileBuffer[1] & 0xe0) === 0xe0)) {
    return { mimeType: 'audio/mpeg', extension: 'mp3', mediaType: 'audio' };
  }
  const head = fileBuffer.subarray(0, 512).toString('utf8').trim();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) {
    return { mimeType: 'image/svg+xml', extension: 'svg', mediaType: 'image' };
  }
  throw mediaValidationError('Фактический формат файла не поддерживается');
}

// Автоматическое создание коллекции media при первом запуске и проверка публичных прав просмотра
async function ensureMediaCollection() {
  if (!pbAdmin) return;
  try {
    const existing = await pbAdmin.collections.getOne('media');
    if (existing && existing.viewRule !== '') {
      try {
        await pbAdmin.collections.update('media', { viewRule: '', listRule: '' });
      } catch (_updateErr) {}
    }
  } catch (err) {
    if (err.status === 404) {
      const fileField = {
        name: 'file',
        type: 'file',
        maxSelect: 1,
        maxSize: 524288000,
      };
      await pbAdmin.collections.create({
        name: 'media',
        type: 'base',
        schema: [fileField],
        fields: [fileField],
        viewRule: '',
        listRule: '',
      });
      console.log('[storage] Коллекция media успешно создана в PocketBase');
    }
  }
}

let mediaCollectionEnsured = false;

async function uploadFileToPB(fileBuffer, mimeType, extension) {
  if (!mediaCollectionEnsured) {
    await ensureMediaCollection();
    mediaCollectionEnsured = true;
  }
  
  const formData = new FormData();
  // В Node.js 18+ FormData и Blob встроены.
  const blob = new Blob([fileBuffer], { type: mimeType });
  const filename = `${crypto.randomUUID()}.${extension}`;
  formData.append('file', blob, filename);

  const record = await pbAdmin.collection('media').create(formData);
  const rawFile = Array.isArray(record.file) ? record.file[0] : record.file;
  if (!rawFile) {
    throw new Error('Хранилище не вернуло имя сохранённого файла');
  }
  const collection = encodeURIComponent(record.collectionName || 'media');
  const recordId = encodeURIComponent(record.id);
  const fileField = encodeURIComponent(rawFile);
  const proxiedUrl = `/media/pocketbase/${collection}/${recordId}/${fileField}`;

  return {
    url: proxiedUrl,
    path: record.id // В PocketBase храним ID записи как путь
  };
}

async function uploadImage(fileBuffer, _originalName, mimeType) {
  if (!pbAdmin) throw new Error('Хранилище временно недоступно');
  assertImageMime(mimeType);
  const detected = detectMediaFile(fileBuffer, mimeType);
  if (detected.mediaType !== 'image' && detected.mediaType !== 'video') throw mediaValidationError('Файл не является изображением или видео');
  
  const result = await uploadFileToPB(fileBuffer, detected.mimeType, detected.extension);
  return result;
}

function extractStoragePath(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  
  // Для PocketBase ссылки могут быть /api/files/media/{record_id}/{filename} или /media/pocketbase/media/{record_id}/{filename}
  const match = raw.match(/\/(?:api\/files|media\/pocketbase)\/media\/([^\/?#]+)/);
  if (match && match[1]) {
    return match[1]; // Возвращаем ID записи
  }
  
  // Легаси Supabase
  const marker = '/storage/v1/object/public/';
  const index = raw.indexOf(marker);
  if (index !== -1) return null; // Старые пути не поддерживаются для удаления
  
  return null;
}

function isCabinPath(value) {
  return extractStoragePath(value) !== null;
}

async function deleteImages(values) {
  if (!pbAdmin) throw new Error('Хранилище временно недоступно');
  const paths = [...new Set((Array.isArray(values) ? values : [values])
    .map(extractStoragePath)
    .filter((id) => id !== null))];
    
  if (!paths.length) return 0;
  
  let deletedCount = 0;
  for (const id of paths) {
    try {
      await pbAdmin.collection('media').delete(id);
      deletedCount++;
    } catch (e) {
      console.warn(`[storage] Не удалось удалить запись ${id}:`, e.message);
    }
  }
  return deletedCount;
}

async function uploadChatAttachment(fileBuffer, originalName, mimeType) {
  // Определяем реальный формат файла по сигнатуре (байтам), даже если CDN отдал application/octet-stream
  const detected = detectMediaFile(fileBuffer, mimeType);
  if (!['image', 'video', 'audio'].includes(detected.mediaType)) {
    throw mediaValidationError('Можно загрузить только изображение, видео или аудио');
  }
  const prepared = await optimizeChatImage(fileBuffer, originalName, detected);

  const result = await uploadFileToPB(prepared.buffer, prepared.mimeType, prepared.extension);
  return {
    url: result.url,
    mimeType: prepared.mimeType,
    mediaType: detected.mediaType,
    name: prepared.name,
  };
}

module.exports = {
  uploadImage,
  uploadChatAttachment,
  deleteImages,
  extractStoragePath,
  isCabinPath,
  assertImageMime,
  detectMediaFile,
  optimizeChatImage,
};
