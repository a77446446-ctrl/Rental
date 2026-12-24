/**
 * Same-origin proxy for public PocketBase Storage media.
 *
 * The browser requests /media/pocketbase/... from eco-gorniy.ru, while
 * the VPS fetches the file from the configured PocketBase server.
 */

const express = require('express');
const { Readable, pipeline } = require('stream');
const { config } = require('../config/env');
const { pbAdmin, ensureAdminAuth } = require('../config/pocketbase');

const router = express.Router();
const PB_STORAGE_PREFIX = '/api/files/';

function buildPocketbaseMediaUrl(relativePath) {
  if (!config.pocketbaseUrl) return null;

  const normalized = String(relativePath || '').replace(/^\/+/, '');
  const segments = normalized.split('/');
  
  if (
    segments.length === 0 ||
    segments.some((segment) => !segment || segment === '.' || segment === '..' || segment.includes('\\') || segment.includes('\0'))
  ) {
    return null;
  }

  const upstream = new URL(config.pocketbaseUrl);
  upstream.pathname = PB_STORAGE_PREFIX + segments
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  upstream.search = '';
  upstream.hash = '';
  return upstream;
}

function toSameOriginMediaPath(value) {
  const raw = String(value || '').trim();
  if (!raw) return raw;
  if (raw.startsWith('/media/pocketbase/')) return raw;

  try {
    let source;
    if (raw.startsWith(PB_STORAGE_PREFIX)) {
      if (!config.pocketbaseUrl) return raw;
      source = new URL(raw, config.pocketbaseUrl);
    } else {
      source = new URL(raw);
    }
    const configuredPb = config.pocketbaseUrl ? new URL(config.pocketbaseUrl) : null;
    if (!configuredPb || source.origin !== configuredPb.origin || !source.pathname.startsWith(PB_STORAGE_PREFIX)) {
      return raw;
    }

    const relativePath = source.pathname.slice(PB_STORAGE_PREFIX.length);
    if (!buildPocketbaseMediaUrl(relativePath)) return raw;
    return '/media/pocketbase/' + relativePath.split('/').map((segment) => encodeURIComponent(decodeURIComponent(segment))).join('/');
  } catch {
    return raw;
  }
}

async function handlePocketbaseProxy(relativePath, req, res) {
  const upstreamUrl = buildPocketbaseMediaUrl(relativePath);
  if (!upstreamUrl) {
    return res.status(400).json({ success: false, error: 'Некорректный адрес медиафайла' });
  }

  const requestHeaders = {};
  ['range', 'if-none-match', 'if-modified-since'].forEach((name) => {
    if (req.headers[name]) requestHeaders[name] = req.headers[name];
  });

  try {
    let upstream = await fetch(upstreamUrl, {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: requestHeaders,
      redirect: 'follow',
    });

    // Если в PocketBase коллекция media закрыта для анонимов (403/404), повторяем запрос с токеном админа
    if ((upstream.status === 403 || upstream.status === 404) && pbAdmin) {
      try {
        await ensureAdminAuth();
        if (pbAdmin.authStore && pbAdmin.authStore.token) {
          upstream = await fetch(upstreamUrl, {
            method: req.method === 'HEAD' ? 'HEAD' : 'GET',
            headers: { ...requestHeaders, Authorization: pbAdmin.authStore.token },
            redirect: 'follow',
          });
        }
      } catch (_authErr) {}
    }

    res.status(upstream.status);
    [
      'content-type',
      'content-length',
      'content-range',
      'accept-ranges',
      'etag',
      'last-modified',
    ].forEach((name) => {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    });
    if ([200, 206, 304].includes(upstream.status)) {
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    } else {
      res.setHeader('Cache-Control', 'no-store');
    }

    if (req.method === 'HEAD' || !upstream.body) {
      return res.end();
    }

    pipeline(Readable.fromWeb(upstream.body), res, (err) => {
      if (!err) return;
      console.error('[media-proxy] Ошибка передачи файла:', err.message);
      if (!res.headersSent) {
        res.status(502).json({ success: false, error: 'Не удалось загрузить медиафайл' });
      }
    });
  } catch (err) {
    console.error('[media-proxy] Ошибка PocketBase Storage:', err.message);
    if (!res.headersSent) {
      return res.status(502).json({ success: false, error: 'Медиафайл временно недоступен' });
    }
    return res.end();
  }
}

router.get('/pocketbase/*', async (req, res) => {
  return handlePocketbaseProxy(req.params[0], req, res);
});

module.exports = { router, buildPocketbaseMediaUrl, toSameOriginMediaPath, handlePocketbaseProxy };
