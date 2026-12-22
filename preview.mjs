import {PDFiumLibrary} from '@hyzyla/pdfium/inline';
import jpeg from 'jpeg-js';

let library;
const pages = new Map();

// Only called after the resource has been checked against the live library.
export async function pageImage(id, number, load) {
  const key=id+'/'+number;
  if (pages.has(key)) return pages.get(key);
  library ??= PDFiumLibrary.init();
  const doc=await (await library).loadDocument(new Uint8Array(await load()));
  try {
    const count=doc.getPageCount();
    if (number<1 || number>count) return null;
    const page=doc.getPage(number-1);
    const {originalWidth:w,originalHeight:h}=page.getOriginalSize();
    if (!(w>0 && h>0 && Number.isFinite(w+h))) throw Error('Invalid page size');
    const image=await page.render({
      scale:Math.min(960/w,1360/h,4),
      render:async ({data,width,height})=>jpeg.encode({data,width,height},55).data
    });
    const result={bytes:image.data,count};
    if (pages.size>=32) pages.delete(pages.keys().next().value);
    pages.set(key,result);
    return result;
  } finally { doc.destroy(); }
}
