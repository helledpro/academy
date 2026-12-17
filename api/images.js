import { randomUUID } from 'node:crypto';
import { get, put, BlobNotFoundError } from '@vercel/blob';
import { authorized, sameOrigin } from '../lib/auth.js';

function imageType(data) {
  if (data.subarray(0,8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (data.subarray(0,3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (data.subarray(0,4).toString()==='RIFF' && data.subarray(8,12).toString()==='WEBP') return 'image/webp';
}

export default async function images(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  if (!authorized(req)) return res.status(401).end();
  try {
    if (req.method==='POST') {
      if (!sameOrigin(req)) return res.status(403).end();
      const {data}=req.body || {};
      if(typeof data!=='string' || data.length>4194304) return res.status(413).end();
      const bytes=Buffer.from(data,'base64');
      const contentType=imageType(bytes);
      if(!contentType) return res.status(415).end();
      const id=randomUUID();
      await put('academy/images/'+id, bytes, {access:'private',contentType,addRandomSuffix:false});
      return res.status(201).json({url:'/api/images?id='+id});
    }
    if(req.method!=='GET') return res.status(405).end();
    const id=req.query.id;
    if(typeof id!=='string'|| !/^[a-f0-9-]{36}$/.test(id)) return res.status(400).end();
    const result=await get('academy/images/'+id,{access:'private'});
    if(!result) return res.status(404).end();
    const bytes=Buffer.from(await new Response(result.stream).arrayBuffer());
    const type=imageType(bytes);
    if(!type) return res.status(415).end();
    res.setHeader('Content-Type',type);
    return res.status(200).end(bytes);
  }catch(e){
    return res.status(e instanceof BlobNotFoundError?404:503).end();
  }
}
