import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export function equal(a, b) {
  const digest = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function sign(expiry, password) {
  return createHmac('sha256', password).update('blackmedia-session:' + expiry).digest('hex');
}

export function sessionCookie(password) {
  const ttl = 60 * 60 * 12;
  const expiry = String(Math.floor(Date.now() / 1000) + ttl);
  return '__Host-bm=' + expiry + '.' + sign(expiry, password) + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + ttl;
}

export function authorized(req) {
  const password = process.env.ACADEMY_PASSWORD;
  const match = /(?:^|;\s*)__Host-bm=(\d{10})\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie || '');
  return password && match && Number(match[1]) > Date.now() / 1000 && equal(match[2], sign(match[1], password));
}

export function sameOrigin(req) {
  return req.headers.origin === 'https://' + req.headers.host;
}
