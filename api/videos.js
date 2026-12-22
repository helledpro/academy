import { randomUUID } from 'node:crypto';
import { get, put, BlobNotFoundError } from '@vercel/blob';
import { authorized, sameOrigin } from '../lib/auth.js';

function videoType(data) {
  if(data.length>=24 && data.toString('latin1',4,8)==='ftyp' &&
     /^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(data.toString('latin1',8,12)) &&
     data.includes(Buffer.from('moov')) && data.includes(Buffer.from('mdat'))) return 'video/mp4';
}

export default async function videos(req,res) {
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
      const contentType=videoType(bytes);
      if(!contentType) return res.status(415).end();
      const id=randomUUID();
      await put('academy/videos/'+id, bytes, {access:'private',contentType,addRandomSuffix:false});
      return res.status(201).json({url:'/api/videos?id='+id});
    }
    if(req.method!=='GET') return res.status(405).end();
    const id=req.query.id;
    if(typeof id!=='string'|| !/^[a-f0-9-]{36}$/.test(id)) return res.status(400).end();
    const result=await get('academy/videos/'+id,{access:'private'});
    if(!result) return res.status(404).end();
    const bytes=Buffer.from(await new Response(result.stream).arrayBuffer());
    const type=videoType(bytes);
    if(!type) return res.status(415).end();
    res.setHeader('Content-Type',type);
    res.setHeader('Accept-Ranges','bytes');
    const range=req.headers.range;
    if(range){
      const m=/^bytes=(\d*)-(\d*)$/.exec(range);
      const start=m && m[1]?Number(m[1]):Math.max(0,bytes.length-Number(m?.[2]));
      const end=m && m[1] && m[2]?Math.min(bytes.length-1,Number(m[2])):bytes.length-1;
      if(!m || !(start<=end)){
        res.setHeader('Content-Range','bytes */'+bytes.length);
        return res.status(416).end();
      }
      res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+bytes.length);
      res.setHeader('Content-Length',end-start+1);
      return res.status(206).end(bytes.subarray(start,end+1));
    }
    res.setHeader('Content-Length',bytes.length);
    return res.status(200).end(bytes);
  }catch(e){
    return res.status(e instanceof BlobNotFoundError?404:503).end();
  }
}
