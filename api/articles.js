import {
  get,
  head,
  put,
  BlobNotFoundError,
  BlobPreconditionFailedError,
} from '@vercel/blob';
import { isDeepStrictEqual } from 'node:util';
import { authorized, sameOrigin } from '../lib/auth.js';

const pathname = 'academy/articles.json';

async function readCatalog(attempt = 0) {
  let result;
  let metadata;
  // On retry obtain the storage token before reading, so a concurrent
  // write after this point will fail the conditional put.
  if (attempt > 0) {
    try {
      metadata = await head(pathname);
    } catch (error) {
      if (!(error instanceof BlobNotFoundError)) throw error;
    }
  }
  try {
    result = await get(pathname, { access: 'private', useCache: false, headers: { 'Accept-Encoding': 'identity' } });
  } catch (error) {
    if (!(error instanceof BlobNotFoundError)) throw error;
  }
  if (!result) return { rows: [], etag: null };
  const rows = await new Response(result.stream).json();
  const raw = result.blob.etag;
  const token = value => value?.replace(/^W\//, '').replace(/^"(.*)"$/, '$1');
  if (metadata?.etag && raw && token(metadata.etag) !== token(raw)) {
    return { retry: true };
  }
  const version = metadata?.etag || raw;
  const etag = attempt >= 2 ? token(version) : version;
  if (!etag) throw new Error('Missing catalog version');
  return { rows, etag };
}

const allowedFormats = {
  bold: [true],
  italic: [true],
  underline: [true],
  strike: [true],
  size: ['small', 'large', 'huge'],
  header: [2, 3],
  list: ['bullet', 'ordered'],
};

function validFormatting(ops, body) {
  if (
    !Array.isArray(ops) ||
    ops.length > 50000 ||
    JSON.stringify(ops).length > 500000
  )
    return false;
  for (const op of ops) {
    if (typeof op?.insert?.clip === 'string' &&
        /^\/api\/videos\?id=[a-f0-9-]{36}$/.test(op.insert.clip) &&
        Object.keys(op.insert).length === 1 && Object.keys(op).length === 1) continue;
    if (typeof op?.insert?.image === 'string' &&
        /^\/api\/images\?id=[a-f0-9-]{36}$/.test(op.insert.image) &&
        Object.keys(op.insert).length === 1 && Object.keys(op).length === 1) continue;
    if (
      typeof op?.insert !== 'string' ||
      Object.keys(op).some((key) => !['attributes', 'insert'].includes(key))
    )
      return false;
    if (op.attributes === undefined) continue;
    if (
      !op.attributes ||
      typeof op.attributes !== 'object' ||
      Array.isArray(op.attributes)
    )
      return false;
    for (const [key, value] of Object.entries(op.attributes)) {
      if (
        !Object.hasOwn(allowedFormats, key) ||
        !allowedFormats[key].includes(value)
      )
        return false;
    }
  }
  return (
    ops
      .map((op) => typeof op.insert === 'string' ? op.insert : '')
      .join('')
      .trim() === body
  );
}

const same = (a, b) =>
  a &&
  b &&
  a.section === b.section &&
  a.secondary === b.secondary &&
  a.title === b.title &&
  a.body === b.body &&
  isDeepStrictEqual(a.ops, b.ops);

export default async function articles(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!authorized(req)) return res.status(401).end();
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method))
    return res.status(405).end();
  const deleting = req.method === 'DELETE';
  let article;
  if (req.method !== 'GET') {
    if (!sameOrigin(req)) return res.status(403).end();
    const { id, section, title, body } = req.body || {};
    if (
      typeof id !== 'string' ||
      !/^[0-9a-f-]{36}$/.test(id) ||
      !Number.isInteger(section) ||
      section < 0 ||
      section > 8 ||
      typeof title !== 'string' ||
      !title.trim() ||
      title.length > 180 ||
      typeof body !== 'string' ||
      !body.trim() ||
      body.length > 50000
    )
      return res.status(400).end();
    article = {
      id,
      section,
      title: deleting ? title : title.trim(),
      body: deleting ? body : body.trim(),
    };
    const {secondary} = req.body;
    if (secondary !== undefined) {
      if (!Number.isInteger(secondary) || secondary < 0 || secondary > 8 || secondary === section)
        return res.status(400).end();
      article.secondary = secondary;
    }
    if (req.body.ops !== undefined) {
      if (!validFormatting(req.body.ops, article.body.trim()))
        return res.status(400).end();
      article.ops = req.body.ops;
    }
  }
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const { rows, etag, retry } = await readCatalog(attempt);
      if (retry) continue;
      if (req.method === 'GET') return res.json(rows);
      const current = rows.find((row) => row.id === article.id);
      let next;
      if (deleting) {
        if (!current) return res.status(204).end();
        if (!same(current, article)) return res.status(409).end();
        next = rows.filter((row) => row.id !== article.id);
      } else {
        if (same(current, article)) return res.json(current);
        if (req.method === 'PUT' && !current) return res.status(404).end();
        if (req.method === 'POST' ? current : !same(current, req.body.previous))
          return res.status(409).end();
        next = current
          ? rows.map((row) => (row.id === article.id ? article : row))
          : [article, ...rows];
      }
      try {
        await put(pathname, JSON.stringify(next), {
          access: 'private',
          contentType: 'application/json',
          addRandomSuffix: false,
          allowOverwrite: !!etag,
          ...(etag ? { ifMatch: etag } : {}),
        });
        if (deleting) return res.status(204).end();
        return res.status(current ? 200 : 201).json(article);
      } catch (error) {
        if (
          error instanceof BlobPreconditionFailedError ||
          (!etag && (await readCatalog()).etag)
        )
          continue;
        throw error;
      }
    }
  } catch {
    return res.status(503).json({ error: 'Хранилище статей недоступно.' });
  }
  return res.status(503).json({ error: 'Не удалось записать изменения. Повторите попытку.' });
}
