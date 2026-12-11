import { equal, sameOrigin, sessionCookie } from '../lib/auth.js';

export default function session(req, res) {
  res.setHeader('Cache-Control','private, no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameOrigin(req)) return res.status(403).end();
  const password = process.env.ACADEMY_PASSWORD;
  if (!password) return res.status(503).json({error:'Вход ещё не настроен владельцем сайта.'});
  if (typeof req.body?.password !== 'string' || !equal(req.body.password,password)) return res.status(401).json({error:'Неверный пароль.'});
  res.setHeader('Set-Cookie',sessionCookie(password));
  return res.status(204).end();
}
