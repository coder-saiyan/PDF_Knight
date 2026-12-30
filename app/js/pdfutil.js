/* ---------- PDF helpers ---------- */
let workerReady=false;
function initPdfjs(){if(workerReady)return;pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([window.__PDFJS_WORKER__],{type:'text/javascript'}));workerReady=true}
async function openPdfjs(bytes){initPdfjs();try{return await pdfjsLib.getDocument({data:bytes.slice(0)}).promise}catch(e){throw new Error(e&&e.name==='PasswordException'?'This PDF is password-protected (unlock it first).':'Could not read this PDF.')}}
async function loadLib(bytes){try{return await PDFLib.PDFDocument.load(bytes,{ignoreEncryption:true})}catch(e){throw new Error('Could not read this PDF.')}}
async function renderCanvas(doc,n,scale){
  const p=await doc.getPage(n),vp=p.getViewport({scale}),c=document.createElement('canvas');
  c.width=Math.max(1,Math.floor(vp.width));c.height=Math.max(1,Math.floor(vp.height));
  await p.render({canvasContext:c.getContext('2d',{alpha:false}),viewport:vp,background:'#ffffff'}).promise;return c;
}
const toBlob=(c,type,q)=>new Promise(r=>c.toBlob(r,type,q));
/* "1-3,5,8-" -> 0-based indices in typed order */
function parseRanges(s,n){
  s=(s||'').trim();if(!s)return null;const out=[];
  for(const part of s.split(',')){
    const t=part.trim();if(!t)continue;
    const m=t.match(/^(\d*)\s*-\s*(\d*)$/),m1=t.match(/^\d+$/);
    let a,b;
    if(m1){a=b=+t}else if(m&&(m[1]||m[2])){a=m[1]?+m[1]:1;b=m[2]?+m[2]:n}else throw new Error('Cannot read "'+t+'". Use a format like 1-3,5,8-');
    if(a<1||b<a||b>n)throw new Error('Range "'+t+'" is outside 1-'+n+'.');
    for(let i=a;i<=b;i++)out.push(i-1);
  }
  if(!out.length)throw new Error('No pages selected.');return out;
}
const isPdfFile=f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf';
const isImgFile=f=>/\.(jpe?g|png|webp|bmp|gif|avif)$/i.test(f.name)||/^image\//.test(f.type);


/* lazy script loader (classic scripts, works from file:// too) */
const _loaded={};
function loadScript(src){return _loaded[src]||(_loaded[src]=new Promise((res,rej)=>{const s=document.createElement('script');s.src=ROOT+src;s.onload=res;s.onerror=()=>{delete _loaded[src];rej(new Error('Could not load '+src))};document.head.appendChild(s)}))}
