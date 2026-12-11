import { get, put, BlobNotFoundError, BlobPreconditionFailedError } from '@vercel/blob';
import { authorized, sameOrigin } from '../lib/auth.js';

const pathname='academy/articles.json';

async function readCatalog() {
  let result;
  try { result=await get(pathname,{access:'private',useCache:false}); }
  catch(error) { if (!(error instanceof BlobNotFoundError)) throw error; }
  if (!result) return {rows:[],etag:null};
  return {rows:await new Response(result.stream).json(),etag:result.blob.etag};
}

const same=(a,b)=>a && b && a.section===b.section && a.title===b.title && a.body===b.body;

export default async function articles(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  if (!authorized(req)) return res.status(401).end();
  if (!['GET','POST','PUT'].includes(req.method)) return res.status(405).end();
  let article;
  if (req.method!=='GET') {
    if (!sameOrigin(req)) return res.status(403).end();
    const {id,section,title,body}=req.body || {};
    if (typeof id!=='string' || !/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(section) || section<0 || section>7 ||
        typeof title!=='string' || !title.trim() || title.length>180 || typeof body!=='string' || !body.trim() || body.length>50000) return res.status(400).end();
    article={id,section,title:title.trim(),body:body.trim()};
  }
  try {
    for(let attempt=0;attempt<4;attempt++) {
      const {rows,etag}=await readCatalog();
      if(req.method==='GET') return res.json(rows);
      const current=rows.find(row=>row.id===article.id);
      if(same(current,article)) return res.json(current);
      if(req.method==='PUT' && !current) return res.status(404).end();
      if(req.method==='POST' ? current : !same(current,req.body.previous)) return res.status(409).end();
      const next=current ? rows.map(row=>row.id===article.id?article:row) : [article,...rows];
      try {
        await put(pathname,JSON.stringify(next),{access:'private',contentType:'application/json',addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{})});
        return res.status(current?200:201).json(article);
      } catch(error) {
        if(error instanceof BlobPreconditionFailedError || (!etag && (await readCatalog()).etag)) continue;
        throw error;
      }
    }
  } catch { return res.status(503).json({error:'Хранилище статей недоступно.'}); }
  return res.status(409).end();
}
