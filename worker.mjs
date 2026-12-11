function json(value, status = 200) {
  return Response.json(value, {status, headers: {'cache-control':'no-store'}});
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/articles') return serveAsset(url.pathname, request.method);
    try {
      if (request.method === 'GET') {
        const {results} = await env.DB.prepare('SELECT id, section, title, body FROM articles ORDER BY created_at DESC, rowid DESC').all();
        return json(results);
      }
      const editing = request.method === 'PUT';
      if (!editing && request.method !== 'POST') return json({}, 405);
      if (request.headers.get('origin') !== url.origin) return json({}, 403);
      if (!request.headers.get('content-type')?.startsWith('application/json')) return json({}, 415);
      const data = await request.json().catch(() => null);
      const {id, section, title, body} = data || {};
      if (!/^[a-f0-9-]{36}$/.test(id) || !Number.isInteger(section) || section < 0 || section > 7 ||
          typeof title !== 'string' || !title.trim() || title.length > 180 ||
          typeof body !== 'string' || !body.trim() || body.length > 50000) return json({}, 400);
      if (editing) {
        const previous = data.previous;
        if (!previous || !Number.isInteger(previous.section) || typeof previous.title !== 'string' || typeof previous.body !== 'string') return json({}, 400);
        const updated = await env.DB.prepare(
          'UPDATE articles SET section=?,title=?,body=? WHERE id=? AND section=? AND title=? AND body=? RETURNING id,section,title,body'
        ).bind(section,title.trim(),body.trim(),id,previous.section,previous.title,previous.body).first();
        if (updated) return json(updated);
        const current = await env.DB.prepare('SELECT id,section,title,body FROM articles WHERE id=?').bind(id).first();
        if (!current) return json({},404);
        if (current.section === section && current.title === title.trim() && current.body === body.trim()) return json(current);
        return json({},409);
      }
      await env.DB.prepare('INSERT INTO articles(id,section,title,body) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING')
        .bind(id, section, title.trim(), body.trim()).run();
      const saved = await env.DB.prepare('SELECT id,section,title,body FROM articles WHERE id=?').bind(id).first();
      if (!saved || saved.section !== section || saved.title !== title.trim() || saved.body !== body.trim()) return json({}, 409);
      return json(saved, 201);
    } catch { return json({error:'Не удалось обратиться к базе статей.'}, 503); }
  }
};
