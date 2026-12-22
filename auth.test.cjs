const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const portal = require('./server.cjs');

test('library opens publicly and admin fails closed without credentials', async t => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'zeel-'));
  const target = path.join(dir, 'users');
  const server = portal(target).listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  t.after(() => {
    server.close();
    if (fs.existsSync(target)) fs.unlinkSync(target);
    fs.rmdirSync(dir);
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  for (const route of ['/', '/catalog.js','/app.js','/styles.css']) {
    const response = await fetch(url+route);
    assert.equal(response.status,200);
    assert.equal(response.headers.has('www-authenticate'),false);
  }
  for (const route of ['/admin','/admin/resources','/admin.js','/admin.css']) {
    const response = await fetch(url+route);
    assert.equal(response.status,401);
    assert.match(response.headers.get('www-authenticate'),/^Basic/);
  }
  const pdf = url + '/assets/documents/sap-login.pdf';
  assert.equal((await fetch(pdf)).status, 200);
  assert.equal((await fetch(pdf, { headers: { Range: 'bytes=0-10' } })).status, 206);
});

test('admin manages persistent resources and staff can only read', async t => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'library-'));
  const target = path.join(dir,'users');
  const hash = require('bcryptjs').hashSync('test password',4);
  fs.writeFileSync(target,hash);
  let server;
  const start = async () => {
    server = portal(target).listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
  };
  await start();
  t.after(()=>{
    server.close();
    fs.rmSync(dir,{recursive:true,force:true});
  });
  const request = (route,user='owner',method='GET',body,extra={}) =>
    fetch('http://127.0.0.1:'+server.address().port+route,{
      method,body,headers:{Authorization:'Basic '+Buffer.from((user==='owner'?'harsh.dubey@expoundtechnivo.com':user)+':test password').toString('base64'),
        'X-Zeel-Admin':'1',...extra}
    });
  assert.equal((await request('/admin','staff')).status,401);
  assert.equal((await request('/admin')).status,200);
  assert.equal((await request('/admin','owner','GET',undefined,{
    Authorization:'Basic '+Buffer.from('harsh.dubey@expoundtechnivo.com:wrong').toString('base64')
  })).status,401);
  const check='/asset-access?asset=/assets/documents/sap-login.pdf';
  assert.equal((await request(check,'staff')).status,204);
  const api='/admin/resources';
  const data=new FormData();
  data.set('title','Test manual');
  data.set('category','Getting started');
  data.set('file',new Blob(['bad']),'sample.pdf');
  assert.equal((await request(api,'staff','POST',data)).status,401);
  assert.equal((await request(api,'owner','POST',data)).status,400);
  data.set('file',new Blob(['%PDF-1.4 test']),'sample.pdf');
  const item=await (await request(api,'owner','POST',data)).json();
  server.close();
  await start();
  assert.match(await (await request('/catalog.js','staff')).text(),/Test manual/);
  assert.equal(await (await request(item.path,'staff')).text(),'%PDF-1.4 test');
  assert.equal((await request(item.path,'staff','GET',undefined,{Range:'bytes=0-4'})).status,206);
  const route=api+'/'+item.id;
  assert.equal((await request(route,'staff','DELETE')).status,401);
  assert.equal((await request(route,'owner','DELETE',undefined,{'X-Zeel-Admin':''})).status,403);
  assert.equal((await request(route,'owner','DELETE')).status,204);
  assert.equal((await request(item.path,'staff')).status,404);
  assert.equal((await request(api+'/sap-login','owner','DELETE')).status,204);
  assert.equal((await request(check,'staff')).status,404);
  assert.equal((await request('/assets/documents/sap-login.pdf','staff')).status,404);
  assert.equal((await request('/assets/thumbnails/sap-login.png','staff')).status,404);
  assert.doesNotMatch(await (await request('/catalog.js','staff')).text(),/Test manual|sap-login/);
});

test('Netlify admin handles configuration errors and both URL forms before opening Blobs', async t => {
  const {default:handler,config} = await import('./netlify/functions/portal.mjs');
  const {default:edge} = await import('./netlify/edge-functions/protect.js');
  const original = process.env.PORTAL_ADMIN_HASH;
  t.after(() => {
    if (original === undefined) delete process.env.PORTAL_ADMIN_HASH;
    else process.env.PORTAL_ADMIN_HASH = original;
  });
  const run = (route, password) => {
    assert.ok(config.path.includes(route));
    const headers = password ? {Authorization:'Basic '+Buffer.from('harsh.dubey@expoundtechnivo.com:'+password).toString('base64')} : {};
    const req = new Request('https://example.org'+route,{headers});
    return edge(req,{next:()=>handler(req)});
  };
  delete process.env.PORTAL_ADMIN_HASH;
  assert.equal((await run('/')).status,200);
  assert.equal((await run('/admin')).status,503);
  process.env.PORTAL_ADMIN_HASH='invalid';
  assert.equal((await run('/admin/')).status,503);
  process.env.PORTAL_ADMIN_HASH=require('bcryptjs').hashSync('test password',4);
  for (const route of ['/admin','/admin/']) {
    assert.equal((await run(route)).status,401);
    assert.equal((await run(route,'wrong')).status,401);
    assert.equal((await run(route,'test password')).status,200);
  }
});
