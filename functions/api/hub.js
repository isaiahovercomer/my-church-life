import { platforms, normalizeItems, summarize } from '../_lib/platforms.js';
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const response = (data, status=200) => new Response(JSON.stringify(data), {status, headers});
function allowedOrigin(origin) {
  try {
    const u = new URL(origin);
    if (u.origin !== origin || u.username || u.password) return false;
    return u.protocol === 'https:' && (u.hostname === 'my-church-life.pages.dev' || u.hostname.endsWith('.my-church-life.pages.dev')) && !u.port || u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
  } catch { return false; }
}
export async function onRequestPost({request}) {
  const origin=request.headers.get('Origin');
  if (origin && !allowedOrigin(origin)) return response({error:'來源不允許'},403);
  let body;
  try { body=await request.json(); } catch { return response({error:'請求格式不正確'},400); }
  if (!body || typeof body.idToken !== 'string' || body.idToken.length > 8192 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(body.idToken)) return response({error:'登入憑證格式不正確'},400);
  if (Object.hasOwn(body,'platform') && !platforms.some(p=>p.key===body.platform)) return response({error:'平台不正確'},400);
  const selected=platforms.filter(p=>!Object.hasOwn(body,'platform') || p.key===body.platform);
  const entries=await Promise.all(selected.map(async p=>{
    const start=Date.now();
    try {
      const res=await fetch(p.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:p.action,idToken:body.idToken}),redirect:'follow',signal:AbortSignal.timeout(20000)});
      if (!res.ok) throw new Error('upstream');
      const data=await res.json();
      if (!data || !data.ok) throw new Error('upstream');
      const items=normalizeItems(p,data);
      const displayName=typeof data.me?.displayName==='string' ? data.me.displayName : '';
      return [p.key,{ok:true,items,count:items.length,ms:Date.now()-start,...(displayName?{displayName}:{})}];
    } catch { return [p.key,{ok:false,items:[],count:0,ms:Date.now()-start,error:'讀取未成功，請稍後重試。'}]; }
  }));
  const results=Object.fromEntries(entries);
  return response({ok:true,platforms:results,summary:summarize(results)});
}
