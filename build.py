from pathlib import Path
from base64 import b64encode
import json,shutil
root=Path('dist/server');root.mkdir(exist_ok=True,parents=True)
assets={}
types={'.png':'image/png','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'}
for p in Path('web').iterdir():
 assets['/'+p.name]=[types[p.suffix],b64encode(p.read_bytes()).decode() if p.suffix in ('.ttf','.png') else p.read_text()]
code='const assets='+json.dumps(assets,ensure_ascii=False)+';\n'
code+="""
function serveAsset(path,method) {
  if (method !== 'GET' && method !== 'HEAD') return new Response(null,{status:405});
  const item=assets[path === '/' ? '/index.html' : path];
  if (!Array.isArray(item)) return new Response(null,{status:404});
  const [type,data]=item;
  const body=['font/ttf','image/png'].includes(type) ? Uint8Array.from(atob(data),c=>c.charCodeAt(0)) : data;
  return new Response(method === 'HEAD' ? null : body,{headers:{'content-type':type,'cache-control':'no-cache','x-content-type-options':'nosniff'}});
}
"""
(root/'index.js').write_text(code+Path('worker.mjs').read_text())
for folder in ['drizzle','.openai']:shutil.copytree(folder,'dist/'+folder,dirs_exist_ok=True)
