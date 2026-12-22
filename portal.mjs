import {parse} from 'basic-auth';
import bcrypt from 'bcryptjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
const root = path.join(process.cwd(), 'site');
const originals = fs.readFile(path.join(root,'catalog.js'),'utf8')
  .then(src => JSON.parse(src.slice(src.indexOf('['),src.lastIndexOf(']')+1)));
const categories = ['Getting started','Master data','Sales orders','Dispatch & billing','Returns & reversals','Tax & compliance'];
const formats = {
  pdf:['manual','application/pdf'], docx:['manual','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xlsx:['excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  mp4:['video','video/mp4'], m4v:['video','video/mp4']
};
const limit = 10*1024*1024;
const reply = (status,body,headers={}) => new Response(body,{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN',...headers
}});
const json = data => reply(200,JSON.stringify(data),{'Content-Type':'application/json'});
const missing = () => reply(404,'Resource unavailable.');
const conflict = () => reply(409,'Library changed. Refresh and try again.');

const adminId = 'harsh.dubey@expoundtechnivo.com';

async function handle(req, adminHash, openStore, publicAdmin = false) {
  const url = new URL(req.url);
  const route = url.pathname === '/admin/' ? '/admin' : url.pathname;
  const read = ['GET','HEAD'].includes(req.method);
  if (!publicAdmin && (route.startsWith('/admin') || !read)) {
    const login = parse(req.headers.get('authorization') || '');
    if (!adminHash || login?.name !== adminId || bcrypt.truncates(login.pass) ||
        !await bcrypt.compare(login.pass, adminHash)) {
      return reply(401,'Administrator login required.',{
        'WWW-Authenticate':'Basic realm="ZEEL Administration", charset="UTF-8"'
      });
    }
  }
  if (read && ['/', '/index.html','/styles.css','/app.js','/robots.txt','/favicon.svg','/admin','/admin.js','/admin.css'].includes(route)) {
    const file = route==='/'?'index.html':route==='/admin'?'admin.html':route.slice(1);
    const mime = {html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',txt:'text/plain'};
    return reply(200,await fs.readFile(path.join(root,file)),{'Content-Type':mime[file.split('.').pop()]+'; charset=utf-8'});
  }
  const store = openStore();
  const snapshot = await store.getWithMetadata('library',{type:'json'});
  const state = snapshot?.data || {added:[],removed:[]};
  const save = async () => (await store.setJSON('library',state,snapshot ? {onlyIfMatch:snapshot.etag}:{onlyIfNew:true})).modified;
  const resources = [...state.added,...(await originals).filter(r=>!state.removed.includes(r.id))];
  if (read) {
    const asset = route === '/asset-access' ? url.searchParams.get('asset') : route.startsWith('/assets/') ? route : null;
    if (asset) {
      if (!asset.startsWith('/assets/') || !resources.some(r=>[r.path,r.preview,r.thumb].includes(asset.slice(1)))) return missing();
      return reply(204);
    }
    if (route==='/catalog.js') return reply(200,'window.RESOURCES='+JSON.stringify(resources)+';',{'Content-Type':'text/javascript; charset=utf-8'});
    if (route==='/admin/resources') return json({categories,resources});
    const preview=/^\/preview\/([\w-]+)\/([1-9]\d{0,4})$/.exec(route);
    if (preview) {
      const pdf=resources.find(r=>r.id===preview[1] && r.preview?.endsWith('.pdf'));
      if (!pdf) return missing();
      try {
        const {pageImage}=await import('./preview.mjs');
        const page=await pageImage(pdf.id,Number(preview[2]),()=>state.added.includes(pdf)
          ? store.get(pdf.id,{type:'arrayBuffer'})
          : fs.readFile(path.join(root,pdf.preview)));
        if (!page) return missing();
        return reply(200,page.bytes,{'Content-Type':'image/jpeg','X-Page-Count':String(page.count)});
      } catch {
        return reply(422,'Use the full PDF to view this document.');
      }
    }
    const item = state.added.find(r=>r.path===route);
    if (!item) return missing();
    const headers = {'Content-Type':formats[item.format.toLowerCase()][1],'Accept-Ranges':'bytes'};
    const range = req.headers.get('range');
    if (!range) return reply(200,await store.get(item.id,{type:'stream'}),headers);
    const bytes = Buffer.from(await store.get(item.id,{type:'arrayBuffer'}));
    const match = /^bytes=(\d+)-(\d*)$/.exec(range);
    const start = Number(match?.[1]), end = Math.min(Number(match?.[2] || bytes.length-1),bytes.length-1);
    if (!match || start>end) return reply(416,null,{'Content-Range':'bytes */'+bytes.length});
    return reply(206,new Blob([bytes.subarray(start,end+1)]).stream(),{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+bytes.length});
  }
  if (req.headers.get('x-zeel-admin')!=='1' || req.headers.get('sec-fetch-site')==='cross-site') return reply(403,'Invalid request.');
  if (req.method==='DELETE') {
    const item = resources.find(r=>route==='/admin/resources/'+r.id);
    if (!item) return missing();
    const uploaded = state.added.includes(item);
    if (uploaded) state.added=state.added.filter(r=>r!==item);
    else state.removed.push(item.id);
    if (!await save()) return conflict();
    if (uploaded) await store.delete(item.id);
    return reply(204);
  }
  if (req.method!=='POST' || route!=='/admin/resources') return missing();
  let data;
  try { data=await req.formData(); } catch { return reply(400,'Invalid upload.'); }
  const title=String(data.get('title')||'').trim(), description=String(data.get('description')||'').trim();
  const category=data.get('category'), file=data.get('file');
  if (!title || title.length>120 || description.length>500 || !categories.includes(category) || !file?.size || !file.name)
    return reply(400,'Check title, category and file.');
  if (file.size>limit) return reply(413,'Maximum upload size is 10 MiB.');
  const ext=path.extname(file.name).slice(1).toLowerCase();
  const upload=data.get('upload'), more=data.get('more')==='1';
  const chunk=4*1024*1024;
  if (more && file.size!==chunk) return reply(400,'Invalid part size.');
  let bytes=await file.arrayBuffer();
  let key;
  if (upload!==null) {
    if (!/^\d{13}-[0-9a-f-]{36}$/.test(upload)) return reply(400,'Invalid upload.');
    key='partial-'+upload;
    const previous=await store.get(key,{type:'arrayBuffer'}).catch(error=>{
      if (error.code!=='ENOENT') throw error;
    });
    if (!previous) return reply(400,'Upload expired. Try again.');
    if (previous.byteLength+file.size>limit) return reply(413,'Maximum upload size is 10 MiB.');
    bytes=Buffer.concat([Buffer.from(previous),Buffer.from(bytes)]);
  }
  const head=Buffer.from(bytes).subarray(0,12).toString('latin1');
  if (!Object.hasOwn(formats,ext) || !(ext==='pdf'?head.startsWith('%PDF-'):formats[ext][0]==='video'?head.slice(4,8)==='ftyp':head.startsWith('PK\x03\x04')))
    return reply(400,'Choose a valid PDF, DOCX, XLSX, MP4 or M4V file.');
  if (more) {
    if (!upload) {
      // Clear abandoned uploads on the next large upload.
      const {blobs}=await store.list({prefix:'partial-'});
      const stale=blobs.filter(b=>Number(b.key.split('-')[1])<Date.now()-86400000);
      await Promise.allSettled(stale.slice(0,20).map(b=>store.delete(b.key)));
    }
    const token=upload || Date.now()+'-'+randomUUID();
    await store.set('partial-'+token,bytes);
    return json({upload:token});
  }
  const id=randomUUID(), href='/files/'+id+'.'+ext;
  const item={id,title,category,description,type:formats[ext][0],format:ext.toUpperCase(),filename:file.name,path:href,bytes:bytes.byteLength};
  if (ext==='pdf'||item.type==='video') item.preview=href;
  await store.set(id,bytes);
  state.added.unshift(item);
  if (key) await store.delete(key);
  if (!await save()) { await store.delete(id); return conflict(); }
  return json(item);
}
export {handle,limit};
