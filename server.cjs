const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname,'deploy','admin.hash');
const {handle,limit} = require('./portal.mjs');

function diskStore(dir) {
  const manifest=path.join(dir,'library.json');
  const load=()=>fs.existsSync(manifest)?JSON.parse(fs.readFileSync(manifest,'utf8')):null;
  return {
    getWithMetadata:load,
    async list({prefix}) {
      const names=fs.existsSync(dir)?await fs.promises.readdir(dir):[];
      return {blobs:names.filter(key=>key.startsWith(prefix)).map(key=>({key}))};
    },
    setJSON(key,data,condition) {
      fs.mkdirSync(dir,{recursive:true});
      if (load()?.etag!==condition.onlyIfMatch) return {modified:false};
      fs.writeFileSync(manifest+'.tmp',JSON.stringify({data,etag:crypto.randomUUID()}));
      fs.renameSync(manifest+'.tmp',manifest);
      return {modified:true};
    },
    async set(key,bytes) {
      await fs.promises.mkdir(dir,{recursive:true});
      await fs.promises.writeFile(path.join(dir,key),Buffer.from(bytes));
    },
    get:key=>fs.promises.readFile(path.join(dir,key)),
    delete:key=>fs.promises.unlink(path.join(dir,key))
  };
}

function portal(target=file) {
  const app=express();
  const store=diskStore(path.join(path.dirname(target),'library'));
  app.disable('x-powered-by');
  app.use(express.raw({type:()=>true,limit:limit+16384}));
  app.use(async (req,res)=>{
    const credentials=await fs.promises.readFile(target,'utf8').catch(()=>'');
    const request=new Request('http://localhost'+req.originalUrl,{
      method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:req.body
    });
    const result=await handle(request,credentials.trim(),()=>store);
    result.headers.forEach((value,key)=>res.set(key,value));
    if (result.status===204 && req.path.startsWith('/assets/') && ['HEAD','GET'].includes(req.method))
      return res.sendFile(req.path.slice(1),{root:path.join(__dirname,'site')});
    res.status(result.status).end(Buffer.from(await result.arrayBuffer()));
  });
  return app;
}
if (require.main===module) portal().listen(8080,process.env.PORTAL_HOST || '127.0.0.1',()=>console.log('http://127.0.0.1:8080'));
module.exports=portal;
