'use strict';
(() => {
const resources=window.RESOURCES || [];
const $=id=>document.getElementById(id);
const icons={all:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',manual:'<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h8"/>',excel:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 9v12M15 9v12"/>',video:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',start:'<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-5"/>',master:'<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v2"/>',sales:'<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h4"/>',dispatch:'<path d="M3 5h12v13H3zM15 10h3l3 4v4h-6"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',returns:'<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2"/>',tax:'<path d="M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h6M9 16h3"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',play:'<path d="m8 5 12 7-12 7z"/>',chevron:'<path d="m9 6 6 6-6 6"/>'};
const svg=(key,cls='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="${cls}">${icons[key]||icons.manual}</svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categories=[['Getting started','start'],['Master data','master'],['Sales orders','sales'],['Dispatch & billing','dispatch'],['Returns & reversals','returns'],['Tax & compliance','tax']];
const types=[['all','All resources','all'],['manual','User manuals','manual'],['excel','Excel files','excel'],['video','Training videos','video']];
const store={get(key,fallback){try{return JSON.parse(localStorage.getItem('zeel-sd-'+key))??fallback}catch{return fallback}},set(key,val){try{localStorage.setItem('zeel-sd-'+key,JSON.stringify(val))}catch{}}};
const savedRaw=store.get('saved',[]);const saved=new Set(Array.isArray(savedRaw)?savedRaw.filter(x=>resources.some(r=>r.id===x)):[]);
const state={type:'all',category:'all',savedOnly:false,search:'',sort:'recommended',view:store.get('view','grid')==='list'?'list':'grid'};
let lastFocus=null;const dialog=$('viewer');
const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const duration=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const meta=r=>r.pages?`${r.pages} page${r.pages===1?'':'s'}`:r.seconds?duration(r.seconds):r.sheets?`${r.sheets.length} sheet${r.sheets.length===1?'':'s'}`:'Document';
const count=t=>resources.filter(r=>t==='all'||r.type===t).length;
function filter({type='all',category='all',savedOnly=false,keepSearch=false}={}){Object.assign(state,{type,category,savedOnly});if(!keepSearch){state.search='';$('search').value=''}render();closeMenu();$('library').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
function navButton(label,key,num,active,attrs){return `<button class="navbutton${active?' active':''}" ${attrs} ${active?'aria-current="page"':''}>${svg(key)}<span>${esc(label)}</span><span class="count">${num}</span></button>`}
function renderNav(){
 $('workspace').innerHTML=types.map(([t,l,i])=>navButton(l,i,count(t),!state.savedOnly&&state.category==='all'&&state.type===t,`data-type="${t}"`)).join('')+navButton('Saved resources','bookmark',saved.size,state.savedOnly,'data-saved="true"');
 $('topics').innerHTML=categories.map(([c,i])=>navButton(c,i,resources.filter(r=>r.category===c).length,state.category===c&&!state.savedOnly,`data-category="${esc(c)}"`)).join('');
 $('stats').innerHTML=types.map(([t,l,i])=>`<button class="stat" data-type="${t}"><span class="stat-icon ${t}">${svg(i)}</span><span><strong>${count(t)}</strong><small>${esc(t==='all'?'Total resources':l)}</small></span>${svg('chevron','chevron')}</button>`).join('');
 $('tabs').innerHTML=types.map(([t,l])=>{const n=resources.filter(r=>(t==='all'||r.type===t)&&(state.category==='all'||r.category===state.category)&&(!state.savedOnly||saved.has(r.id))).length;return `<button class="tab${state.type===t?' active':''}" data-tab="${t}" aria-pressed="${state.type===t}">${esc(t==='all'?'All':t==='manual'?'Manuals':t==='excel'?'Excel':'Videos')}<span>${n}</span></button>`}).join('');
 const title=state.savedOnly?'Saved resources':state.category!=='all'?state.category:state.type==='all'?'All resources':types.find(x=>x[0]===state.type)[1];$('crumb').textContent=title;$('library-title').textContent=state.savedOnly||state.category!=='all'?title:'Resource library';$('library-subtitle').textContent=state.savedOnly?'Your saved materials, stored in this browser.':state.category!=='all'?'Training resources for this process area.':'Browse all training materials by process or file type.';
}
function renderCards(){
 const terms=state.search.toLowerCase().trim().split(/\s+/).filter(Boolean);let list=resources.filter(r=>(state.type==='all'||r.type===state.type)&&(state.category==='all'||r.category===state.category)&&(!state.savedOnly||saved.has(r.id))&&terms.every(t=>[r.title,r.description,r.filename,r.category,r.format,r.type].join(' ').toLowerCase().includes(t)));
 if(state.sort==='az')list.sort((a,b)=>a.title.localeCompare(b.title));if(state.sort==='za')list.sort((a,b)=>b.title.localeCompare(a.title));if(state.sort==='size')list.sort((a,b)=>b.bytes-a.bytes);
 $('result-count').textContent=`Showing ${list.length} of ${resources.length} resources${state.search.trim()?' · Search results':''}`;$('empty').hidden=list.length>0;$('cards').hidden=list.length===0;$('cards').classList.toggle('list',state.view==='list');$('grid-button').setAttribute('aria-pressed',state.view==='grid');$('list-button').setAttribute('aria-pressed',state.view==='list');
 $('cards').innerHTML=list.map(r=>{const label=r.type==='video'?'Watch':r.type==='excel'?'Preview':'Read manual';return `<article class="resource"><div class="resource-top"><span class="fileicon ${r.type}">${svg(r.type)}</span><div class="card-label"><span class="category">${esc(r.category)}</span><span class="format-pill">${esc(r.format)}</span></div><button class="save" data-save="${r.id}" aria-label="${saved.has(r.id)?'Remove saved resource':'Save resource'}: ${esc(r.title)}" aria-pressed="${saved.has(r.id)}" title="${saved.has(r.id)?'Remove saved resource':'Save resource'}">${svg('bookmark')}</button></div><div class="resource-body"><h3><button data-preview="${r.id}">${esc(r.title)}</button></h3><p class="description">${esc(r.description)}</p><div class="meta"><span>${esc(meta(r))}</span><b>·</b><span>${size(r.bytes)}</span></div></div><div class="resource-actions"><button class="preview-button" data-preview="${r.id}">${svg(r.type==='video'?'play':'eye')} ${label}</button><a class="download" href="${esc(r.path)}" download="${esc(r.filename)}" aria-label="Download ${esc(r.title)}" title="Download original">${svg('download')}<span>Download</span></a></div></article>`}).join('');
}
function render(){renderNav();renderCards()}
const workspaceSection=$('workspace-section');
workspaceSection.open=store.get('workspaceOpen',true);
workspaceSection.addEventListener('toggle',()=>store.set('workspaceOpen',workspaceSection.open));
const sidebarToggle=$('sidebar-toggle');
function setCollapsed(collapsed){
 document.querySelector('.layout').classList.toggle('collapsed',collapsed);
 sidebarToggle.setAttribute('aria-expanded',String(!collapsed));
 sidebarToggle.title=collapsed?'Expand sidebar':'Collapse sidebar';
 sidebarToggle.setAttribute('aria-label',sidebarToggle.title);
}
setCollapsed(store.get('sidebarCollapsed',false));
sidebarToggle.addEventListener('click',()=>{
 const collapsed=sidebarToggle.getAttribute('aria-expanded')==='true';
 setCollapsed(collapsed);
 store.set('sidebarCollapsed',collapsed);
});
function closeMenu(){$('sidebar').classList.remove('open');$('menu').setAttribute('aria-expanded','false');$('menu').setAttribute('aria-label','Open navigation')}
function column(n){let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s}
function sheetPreview(r,body){
 const info=document.createElement('div');info.className='preview-notice';info.textContent='Read-only worksheet preview. Formatting, formulas and validation rules are available in the original Excel file.';body.append(info);
 const tabs=document.createElement('div');tabs.className='sheet-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Worksheets');body.append(tabs);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.tabIndex=0;wrap.setAttribute('aria-label','Worksheet data');body.append(wrap);
 function show(index){const s=r.sheets[index];[...tabs.children].forEach((b,i)=>{b.classList.toggle('active',i===index);b.setAttribute('aria-pressed',i===index)});const cols=Math.max(1,...s.rows.map(x=>x.length));const table=document.createElement('table');table.className='sheet-table';const cap=document.createElement('caption');cap.className='sr-only';cap.textContent=s.name;table.append(cap);const head=table.createTHead().insertRow();const first=document.createElement('th');first.scope='col';first.textContent='#';head.append(first);for(let i=0;i<cols;i++){const th=document.createElement('th');th.scope='col';th.textContent=column(i);head.append(th)}const tbody=table.createTBody();s.rows.forEach((row,i)=>{const tr=tbody.insertRow();const th=document.createElement('th');th.scope='row';th.textContent=i+1;tr.append(th);for(let j=0;j<cols;j++){const cell=tr.insertCell();cell.textContent=row[j]??''}});wrap.replaceChildren(table);wrap.scrollTop=wrap.scrollLeft=0;}
 r.sheets.forEach((s,i)=>{const b=document.createElement('button');b.textContent=s.name;b.addEventListener('click',()=>show(i));tabs.append(b)});show(0);
}
const recentPages=new Map();
function quickPreview(resource,body){
 const bar=document.createElement('div');
 bar.className='page-controls';
 bar.innerHTML='<button type="button">Previous</button><span aria-live="polite"></span><button type="button">Next</button><button type="button">Full PDF</button>';
 const [prev,next,full]=bar.querySelectorAll('button');
 const status=bar.querySelector('span');
 const panel=document.createElement('div');
 panel.className='page-sheet';
 const image=new Image();
 panel.append(image);
 body.append(bar,panel);
 const controller=new AbortController();
 const pages=new Map();
 let current=1,url;
 function stop(){
   controller.abort();
   if(url) URL.revokeObjectURL(url);
   dialog.removeEventListener('close',stop);
 }
 dialog.addEventListener('close',stop);
 full.onclick=()=>{
   stop();
   const frame=document.createElement('iframe');
   frame.title=resource.title+' - PDF preview';
   frame.src=resource.preview+'#page='+current+'&view=FitH';
   body.replaceChildren(frame);
 };
 async function request(n){
   const key=resource.id+'/'+n;
   if(recentPages.has(key))return recentPages.get(key);
   const res=await fetch('/preview/'+resource.id+'/'+n,{signal:controller.signal});
   if(!res.ok || !res.headers.has('X-Page-Count')) throw Error('Preview unavailable');
   const result={count:Number(res.headers.get('X-Page-Count')),blob:await res.blob()};
   if(recentPages.size>=12)recentPages.delete(recentPages.keys().next().value);
   recentPages.set(key,result);
   return result;
 }
 function load(n){
   if(!pages.has(n)) pages.set(n,request(n).catch(()=>{pages.delete(n);return null}));
   return pages.get(n);
 }
 async function show(n){
   prev.disabled=next.disabled=true;
   status.textContent='Loading page '+n+'...';
   const result=await load(n);
   if(controller.signal.aborted)return;
   if(!result){full.click();return}
   current=n;
   if(url) URL.revokeObjectURL(url);
   url=URL.createObjectURL(result.blob);
   image.alt=resource.title+', page '+n+'. Use Full PDF for selectable text.';
   image.src=url;
   panel.scrollTop=0;
   status.textContent=n+' / '+result.count;
   prev.disabled=n===1;
   next.disabled=n===result.count;
   for(const key of pages.keys()) if(Math.abs(key-n)>2)pages.delete(key);
   if(!next.disabled && !navigator.connection?.saveData)load(n+1);
 }
 prev.onclick=()=>show(current-1);
 next.onclick=()=>show(current+1);
 show(1);
}
function openPreview(id){const r=resources.find(x=>x.id===id);if(!r)return;lastFocus=document.activeElement;$('viewer-title').textContent=r.title;$('viewer-type').textContent=r.format;$('viewer-subtitle').textContent=`${r.category} · ${meta(r)} · ${size(r.bytes)}`;const dl=$('viewer-download');dl.href=r.path;dl.download=r.filename;const open=$('viewer-open');open.hidden=!r.preview;open.href=r.preview||r.path;const body=$('viewer-body');body.replaceChildren();
 if(r.type==='video'&&r.preview){const wrap=document.createElement('div');wrap.className='video-wrap';const v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='metadata';v.src=r.preview;if(r.thumb)v.poster=r.thumb;v.setAttribute('aria-label',r.title);v.addEventListener('error',()=>{const p=document.createElement('p');p.className='preview-notice';p.textContent='Playback is unavailable in this browser. Download the original video to watch it locally.';body.prepend(p)},{once:true});wrap.append(v);body.append(wrap)}else if(r.type==='manual'&&r.preview){quickPreview(r,body)}else if(r.sheets?.length){sheetPreview(r,body)}else{const p=document.createElement('div');p.className='fallback';p.textContent='Preview is unavailable. Use Download original to open the file.';body.append(p)}
 if(!dialog.open)dialog.showModal();document.body.style.overflow='hidden';$('viewer-close').focus();
}
dialog.addEventListener('close',()=>{$('viewer-body').replaceChildren();document.body.style.overflow='';if(lastFocus?.isConnected)lastFocus.focus()});$('viewer-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.preview){openPreview(b.dataset.preview);return}if(b.dataset.save){const id=b.dataset.save;saved.has(id)?saved.delete(id):saved.add(id);store.set('saved',[...saved]);render();const next=document.querySelector(`[data-save="${id}"]`);(next||$('library-title')).focus?.();return}if(b.dataset.type){filter({type:b.dataset.type});return}if(b.dataset.category){filter({category:b.dataset.category});return}if(b.dataset.saved){filter({savedOnly:true});return}if(b.dataset.tab){state.type=b.dataset.tab;render();document.querySelector(`[data-tab="${state.type}"]`)?.focus();return}});
$('search').addEventListener('input',e=>{state.search=e.target.value;renderCards()});$('sort').addEventListener('change',e=>{state.sort=e.target.value;renderCards()});$('reset').addEventListener('click',()=>filter());$('grid-button').addEventListener('click',()=>{state.view='grid';store.set('view',state.view);renderCards()});$('list-button').addEventListener('click',()=>{state.view='list';store.set('view',state.view);renderCards()});$('menu').addEventListener('click',()=>{if($('sidebar').classList.toggle('open')){$('menu').setAttribute('aria-expanded','true');$('menu').setAttribute('aria-label','Close navigation')}else closeMenu()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();if(e.key==='/'&&!dialog.open&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();$('search').focus()}});document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();Object.assign(state,{type:'all',category:'all',savedOnly:false,search:''});$('search').value='';render();closeMenu();window.scrollTo({top:0,behavior:'smooth'})});
render();
})();
