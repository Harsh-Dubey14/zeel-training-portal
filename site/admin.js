'use strict';
const form = document.querySelector('form');
const statusLine = document.querySelector('#status');
const search = document.querySelector('#search');
const items = document.querySelector('#items');
const endpoint = '/admin/resources';
let resources = [], busy = false;

async function api(url, options = {}) {
  const response = await fetch(url, { ...options, headers: {'X-Zeel-Admin':'1'} });
  if (!response.ok) throw Error(response.status === 413 ? 'Maximum upload size is 10 MiB.' :
    response.status >= 500 ? 'Server unavailable. Refresh to check the library.' : await response.text());
  if (response.status !== 204) return response.json();
}

function render() {
  form.querySelector('button').disabled = busy;
  const query = search.value.toLowerCase().trim();
  const matches = resources.filter(r => [r.title,r.category,r.filename].join(' ').toLowerCase().includes(query));
  document.querySelector('#count').textContent = '(' + matches.length + ')';
  items.replaceChildren();
  if (!matches.length) items.textContent = query ? 'No matching resources.' : 'The library is empty.';
  for (const r of matches) {
    const row = document.createElement('article');
    const link = document.createElement('a');
    link.href = new URL(r.path, location.origin);
    link.download = r.filename;
    link.textContent = r.title;
    const info = document.createElement('small');
    info.textContent = r.category + ' / ' + r.format + ' / ' + Math.ceil(r.bytes/1024) + ' KB';
    link.append(info);
    const remove = document.createElement('button');
    remove.textContent = 'Remove';
    remove.disabled = busy;
    remove.setAttribute('aria-label','Remove ' + r.title);
    remove.onclick = () => {
      if (busy || !confirm('Remove "' + r.title + '" from the library for everyone?')) return;
      change(async () => {
        await api(endpoint + '/' + r.id, {method:'DELETE'});
        resources = resources.filter(item => item.id !== r.id);
        return 'Removed ' + r.title;
      });
    };
    row.append(link,remove);
    items.append(row);
  }
}
async function change(action) {
  busy = true;
  statusLine.className = '';
  statusLine.textContent = 'Saving changes...';
  render();
  try { statusLine.textContent = await action(); }
  catch (error) { statusLine.className = 'error'; statusLine.textContent = error.message; }
  finally { busy = false; render(); }
}
form.onsubmit = event => {
  event.preventDefault();
  if (busy) return;
  const body = new FormData(form);
  change(async () => {
    const file = body.get('file');
    const chunk = 4*1024*1024;
    if (file.size > 10*1024*1024) throw Error('Maximum upload size is 10 MiB.');
    let item;
    for (let offset=0; offset<file.size || offset===0; offset+=chunk) {
      const more = offset+chunk < file.size;
      body.set('file',file.slice(offset,offset+chunk,file.type),file.name);
      body.set('more',more?'1':'0');
      statusLine.textContent = 'Uploading part '+(offset/chunk+1)+' of '+Math.ceil(file.size/chunk)+'...';
      item = await api(endpoint,{method:'POST',body});
      if (!more) break;
      body.set('upload',item.upload);
    }
    resources.unshift(item);
    form.reset();
    search.value = '';
    return 'Added ' + item.title;
  });
};
search.oninput = render;
api(endpoint).then(data => {
  for (const name of data.categories) form.elements.category.add(new Option(name,name));
  resources = data.resources;
  statusLine.textContent = 'Changes apply to everyone when they reload the library.';
  render();
}).catch(error => { busy=true; statusLine.textContent=error.message; });
