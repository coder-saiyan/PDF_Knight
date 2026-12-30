/* PDF_Knight editor: core state, geometry, history */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const norm=d=>((d%360)+360)%360;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tick=()=>new Promise(r=>setTimeout(r,0));
const IC={
open:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',merge:'<path d="M7 4v5a5 5 0 0 0 5 5 5 5 0 0 1 5 5v1M17 4v5a5 5 0 0 1-5 5"/>',
down:'<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 20h16"/>',undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
select:'<path d="M5 3l14 7-6 2-2 6z"/>',text:'<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',pen:'<path d="M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/>',hl:'<path d="M14 5l5 5-8 8H6v-5z"/><path d="M4 21h8"/>',
shape:'<rect x="3" y="11" width="10" height="9" rx="1"/><circle cx="16" cy="8" r="5"/>',white:'<path d="M7 21h10M5 15l8-8a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-7 7H8z"/>',
sign:'<path d="M3 16c3-6 4-9 6-9s0 8 3 8 2-5 4-5 1 3 5 3"/><path d="M3 21h18"/>',img:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
stamp:'<path d="M8 3h8v7l3 4v3H5v-3l3-4z"/><path d="M5 21h14"/>',erase:'<path d="M20 20H9L4 15l9-9 7 7-6 7"/><path d="M8 11l6 6"/>',crop:'<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>',up:'<path d="M5 15l7-7 7 7"/>',down2:'<path d="M5 9l7 7 7-7"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
rot:'<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',rotl:'<path d="M4 11a8 8 0 1 1 2.3 5.7M4 4v7h7"/>',dup:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',
blank:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M12 11v6M9 14h6"/>',del:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
grip:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',find:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
pages:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',check:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
extract:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M12 17v-6m0 0l-3 3m3-3l3 3"/>',front:'<rect x="9" y="9" width="11" height="11" rx="1"/><path d="M4 15V5a1 1 0 0 1 1-1h10"/>',
back:'<rect x="4" y="4" width="11" height="11" rx="1"/><path d="M9 20h10a1 1 0 0 0 1-1V9"/>',bold:'<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
ital:'<path d="M10 5h8M6 19h8M14 5l-4 14"/>',und:'<path d="M7 4v7a5 5 0 0 0 10 0V4M5 21h14"/>',al:'<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',ac:'<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',ar:'<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'};
const icon=n=>'<svg class="ic" viewBox="0 0 24 24">'+(IC[n]||'')+'</svg>';
function paintIcons(root){(root||document).querySelectorAll('[data-ic]').forEach(e=>{e.insertAdjacentHTML('afterbegin',icon(e.dataset.ic));e.removeAttribute('data-ic')})}

const A4W=595.28,A4H=841.89;
const S={src:[],pages:[],cur:0,z:1.3,fit:'width',tool:'select',sel:null,name:'document',images:{},
 st:{pen:{c:'#1d4ed8',w:3,op:1},hl:{c:'#ffeb3b',w:14,op:.4},shape:{k:'rect',c:'#b3121b',w:3,f:'',op:1},text:{c:'#111111',s:16,b:false,i:false,u:false,font:'Helvetica',al:'l'},white:{},stamp:{k:'APPROVED'}},
 lay:{n:1,border:true,margin:10,numbers:false,npos:'bc',wm:'',wmop:.15},checked:new Set(),undo:[],redo:[],cropDraft:null,cropPid:null,findHits:{},dirty:false};
let uid=1;const nid=()=>'i'+(uid++);
function toast(m,ms){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,ms||2800)}
function busy(on,msg,p){const b=$('#busy');if(!on){b.hidden=true;return}b.hidden=false;b.innerHTML='<div>'+esc(msg||'Working\u2026')+'</div><i><b style="width:'+Math.round((p||0)*100)+'%"></b></i>'}

/* ---- rotation / geometry (U frame = page as pdf.js shows it, top-left origin, points) ---- */
function rotPt(x,y,w,h,d){d=norm(d);return d===90?[h-y,x]:d===180?[w-x,h-y]:d===270?[y,w-x]:[x,y]}
function rotDim(w,h,d){d=norm(d);return d===90||d===270?[h,w]:[w,h]}
const pgSize=pg=>rotDim(pg.geo.uw,pg.geo.uh,pg.rot);
const cropRect=pg=>pg.crop||{x:0,y:0,w:pg.geo.uw,h:pg.geo.uh};
function cropInD(pg){const c=cropRect(pg),g=pg.geo,a=rotPt(c.x,c.y,g.uw,g.uh,pg.rot),b=rotPt(c.x+c.w,c.y+c.h,g.uw,g.uh,pg.rot);return{x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])}}
const dToU=(pg,x,y)=>{const[dw,dh]=pgSize(pg);return rotPt(x,y,dw,dh,-pg.rot)};
const curPage=()=>S.pages[S.cur];
const newBlank=()=>({id:nid(),src:null,idx:0,rot:0,crop:null,ann:[],geo:{uw:A4W,uh:A4H,N:0,view:[0,0,A4W,A4H]}});
const clonePage=pg=>{const c=JSON.parse(JSON.stringify(pg));c.id=nid();c.ann.forEach(a=>a.id=nid());return c};

/* ---- history ---- */
const snap=()=>JSON.stringify({p:S.pages,c:S.cur});
function updUndo(){$('#undoBtn').disabled=S.undo.length<2;$('#redoBtn').disabled=!S.redo.length}
function commit(){S.undo.push(snap());if(S.undo.length>80)S.undo.shift();S.redo=[];S.dirty=true;updUndo()}
function restore(str){const o=JSON.parse(str);S.pages=o.p;S.cur=clamp(o.c,0,o.p.length-1);S.sel=null;S.checked.clear();buildAll();updUndo()}
function undo(){if(S.undo.length<2)return;endEdit();S.redo.push(S.undo.pop());restore(S.undo[S.undo.length-1])}
function redo(){if(!S.redo.length)return;endEdit();const s=S.redo.pop();S.undo.push(s);restore(s)}
window.addEventListener('beforeunload',e=>{if(S.dirty&&S.pages.length){e.preventDefault();e.returnValue=''}});

/* ---- loading ---- */
let workerReady=false;
function initPdfjs(){if(workerReady)return;pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([window.__PDFJS_WORKER__],{type:'text/javascript'}));workerReady=true}
async function loadSource(file,onp){
  initPdfjs();
  const bytes=new Uint8Array(await file.arrayBuffer());let doc;
  try{doc=await pdfjsLib.getDocument({data:bytes.slice(0)}).promise}
  catch(e){throw new Error(e&&e.name==='PasswordException'?file.name+' is password protected. Remove the password first with the Unlock PDF tool.':'Could not read '+file.name)}
  const pgs=[],si=S.src.length;S.src.push({name:file.name,bytes,doc});
  const n=doc.numPages;
  for(let i=1;i<=n;i+=40){
    const batch=[];for(let j=i;j<Math.min(n+1,i+40);j++)batch.push(doc.getPage(j));
    const ps=await Promise.all(batch);
    ps.forEach((p,k)=>{const vp=p.getViewport({scale:1});pgs.push({id:nid(),src:si,idx:i-1+k,rot:0,crop:null,ann:[],geo:{uw:vp.width,uh:vp.height,N:p.rotate,view:p.view.slice()}})});
    if(onp)onp(Math.min(1,(i+40)/n));await tick();
  }
  return pgs;
}
const isPdf=f=>f&&(/\.pdf$/i.test(f.name)||f.type==='application/pdf');
async function openFiles(files){
  files=[...files].filter(isPdf);if(!files.length){toast('Please choose a PDF file');return}
  if(S.pages.length&&S.dirty&&!confirm('Open a new PDF? Unsaved changes to the current one will be lost.'))return;
  busy(true,'Opening\u2026');
  const old=S.src;S.src=[];
  try{
    let pgs=[];for(const f of files)pgs.push(...await loadSource(f,p=>busy(true,'Opening\u2026',p)));
    old.forEach(s=>{try{s.doc.destroy()}catch(e){}});
    S.images={};S.pages=pgs;S.cur=0;S.sel=null;S.checked.clear();S.findHits={};
    S.name=files.length>1?'merged':(files[0].name.replace(/\.pdf$/i,'')||'document');
    S.undo=[snap()];S.redo=[];S.dirty=false;S.fit='width';
    $('#fname').value=S.name;$('#empty').hidden=true;$('#expBtn').disabled=false;
    setTool('select');buildAll();
  }catch(e){S.src=old;toast(e.message,5000)}
  busy(false);
}
function startBlank(){
  S.src=[];S.images={};S.pages=[newBlank()];S.cur=0;S.sel=null;S.checked.clear();S.name='untitled';$('#fname').value='';S.undo=[snap()];S.redo=[];S.dirty=false;S.fit='width';
  $('#empty').hidden=true;$('#expBtn').disabled=false;setTool('text');buildAll();
}
async function insertFiles(files,at){
  files=[...files].filter(isPdf);if(!files.length)return;
  if(!S.pages.length){openFiles(files);return}
  busy(true,'Adding pages\u2026');
  try{
    const add=[];for(const f of files)add.push(...await loadSource(f,p=>busy(true,'Adding pages\u2026',p)));
    const pos=at===undefined?S.cur+1:at;S.pages.splice(pos,0,...add);S.cur=pos;commit();buildAll();toast('Added '+add.length+' page'+(add.length>1?'s':'')+' after page '+pos);
  }catch(e){toast(e.message,5000)}
  busy(false);
}
