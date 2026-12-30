/* PDF_Knight editor: toolbar, context bar, dialogs, find, shortcuts */
const TOOLS=[['select','Select','V'],['text','Text','T'],['pen','Draw','P'],['hl','Highlight','H'],['shape','Shapes','R'],['white','Whiteout','W'],['img','Image','I'],['sign','Sign',''],['stamp','Stamp',''],['erase','Eraser','E'],['crop','Crop','']];
const SWATCH=['#111111','#b3121b','#1d4ed8','#15803d','#f59e0b','#ffffff'],HLSW=['#ffeb3b','#a7f3d0','#fbcfe8','#bae6fd','#fed7aa'];
const STAMPS=[{label:'APPROVED',c:'#15803d'},{label:'REJECTED',c:'#b3121b'},{label:'DRAFT',c:'#6b7280'},{label:'CONFIDENTIAL',c:'#b3121b'},{label:'PAID',c:'#15803d'},{label:'COPY',c:'#1d4ed8'},{label:'SIGN HERE',c:'#1d4ed8'},{label:'__date',c:'#111111'},{label:'\u2713',c:'#15803d',sym:1},{label:'\u2717',c:'#b3121b',sym:1}];
S.st.stamp=Object.assign({},STAMPS[0]);
function openModal(h){const m=$('#modal');m.innerHTML=h;m.hidden=false;m.onmousedown=e=>{if(e.target===m)closeModal()};const f=m.querySelector('input[type=text],input[type=number]');if(f&&innerWidth>820)f.focus()}
function closeModal(){const m=$('#modal');m.hidden=true;m.innerHTML=''}

function setTool(t){
  endEdit();
  if(!S.pages.length&&t!=='select'&&t!==S.tool){/* allowed, nothing to draw on yet */}
  if(t!=='img'&&t!=='sign')S.pending=null;
  const was=S.tool;S.tool=t;
  if(t!=='select'&&t!=='text'&&S.sel){S.sel=null;showSel()}
  if(t==='crop'){S.cropPid=curPage()&&curPage().id;S.cropDraft=null}
  else if(was==='crop'){S.cropDraft=null}
  $$('#tools button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  $('#scroller').dataset.tool=t;
  if(V.els.length){layoutAll();if(t==='crop'||was==='crop')V.els.forEach(v=>{layoutPage(v);if(v.mounted)buildLayer(v)})}
  updCtx();
  if(t==='sign'&&S.pages.length&&!S.pending)signDialog();
  if(t==='img'&&S.pages.length&&!S.pending)pickImage();
}
function buildTools(){
  const n=$('#tools');
  TOOLS.forEach(([id,l,k],i)=>{
    if(id==='img'||id==='erase')n.appendChild(el('hr'));
    const b=el('button','',icon(id)+'<span>'+l+'</span>');b.dataset.t=id;b.title=l+(k?' ('+k+')':'');
    b.onmousedown=e=>e.preventDefault();b.onclick=()=>setTool(S.tool===id&&id!=='select'?'select':id);n.appendChild(b);
  });
}

/* ---- context bar ---- */
function target(){
  const a=selAnn();if(a&&['select','text'].includes(S.tool))return{o:a,sel:true};
  const t=S.tool;if(t==='pen'||t==='hl'||t==='shape'||t==='text')return{o:S.st[t],sel:false};
  return null;
}
const pk=(o,k)=>o.t&&['rect','ell','line','arrow'].includes(o.t)&&k==='w'?'lw':k;
function setProp(k,v,final){
  const g=target();if(!g)return;const o=g.o;o[pk(o,k)]=v;
  if(g.sel){const vw=selView(),e=vw&&annEl(vw,o.id);if(e){syncEl(e,o);placeSel()}if(final)commit()}
  if(editing)refocusEdit();
}
function swatches(list,cur,k){return list.map(c=>'<button class="sw'+(c.toLowerCase()===String(cur).toLowerCase()?' on':'')+'" data-k="'+k+'" data-v="'+c+'" style="background:'+c+'" aria-label="'+c+'"></button>').join('')}
function fld(l,h){return'<span class="f">'+(l?'<span class="lbl">'+l+'</span>':'')+h+'</span>'}
function updCtx(){
  const bar=$('#ctx'),g=target(),t=S.tool,a=selAnn();let h='';
  const get=k=>{if(!g)return'';return g.o[pk(g.o,k)]};
  const kind=g&&g.sel?g.o.t:null;
  const isText=!!g&&((g.sel&&kind==='text')||(!g.sel&&t==='text'));
  if(!S.pages.length){bar.innerHTML='<span class="hint">Open a PDF to begin.</span>';return}
  if(g&&isText){
    h+=fld('',`<select data-k="font">${Object.keys(FONTS).map(f=>`<option ${get('font')===f?'selected':''}>${f}</option>`).join('')}</select>`);
    h+=fld('Size',`<input type="number" data-k="s" min="5" max="200" value="${Math.round(get('s'))}" style="width:60px">`);
    h+=fld('',swatches(SWATCH.slice(0,5),get('c'),'c')+`<input type="color" data-k="c" value="${get('c')}">`);
    h+=fld('',`<button data-tg="b" class="${get('b')?'on':''}" title="Bold">${icon('bold')}</button><button data-tg="i" class="${get('i')?'on':''}" title="Italic">${icon('ital')}</button><button data-tg="u" class="${get('u')?'on':''}" title="Underline">${icon('und')}</button>`);
    h+=fld('',['l','c','r'].map((x,i)=>`<button data-al="${x}" class="${(get('al')||'l')===x?'on':''}" title="Align">${icon(['al','ac','ar'][i])}</button>`).join(''));
  }else if(g&&(t==='pen'||t==='hl'||kind==='ink')){
    const hl=t==='hl'||(kind==='ink'&&g.o.hl);
    h+=fld('Colour',swatches(hl?HLSW:SWATCH,get('c'),'c')+`<input type="color" data-k="c" value="${get('c')}">`);
    h+=fld('Width',`<input type="range" data-k="w" min="1" max="${hl?40:20}" value="${get('w')}">`);
    h+=fld('Opacity',`<input type="range" data-k="op" min="10" max="100" value="${Math.round((get('op')==null?1:get('op'))*100)}">`);
  }else if(g&&(t==='shape'||['rect','ell','line','arrow'].includes(kind))){
    if(!g.sel)h+=fld('Shape',`<select data-k="k">${[['rect','Rectangle'],['ell','Ellipse'],['line','Line'],['arrow','Arrow']].map(([v,l])=>`<option value="${v}" ${S.st.shape.k===v?'selected':''}>${l}</option>`).join('')}</select>`);
    h+=fld('Line',swatches(SWATCH.slice(0,5),get('c'),'c')+`<input type="color" data-k="c" value="${get('c')}">`);
    h+=fld('Width',`<input type="range" data-k="w" min="1" max="20" value="${get('w')}">`);
    if(!g.sel||['rect','ell'].includes(kind))h+=fld('Fill',`<input type="color" data-k="f" value="${get('f')||'#ffffff'}"><button data-nofill class="${get('f')?'':'on'}">None</button>`);
    h+=fld('Opacity',`<input type="range" data-k="op" min="10" max="100" value="${Math.round((get('op')==null?1:get('op'))*100)}">`);
  }else if(t==='stamp'){
    h+=fld('Stamp',`<select id="stSel">${STAMPS.map((s,i)=>`<option value="${i}" ${S.st.stamp.label===s.label?'selected':''}>${s.label==='__date'?'Today\u2019s date':s.label}</option>`).join('')}</select>`)+'<span class="hint">Click the page to place it.</span>';
  }else if(t==='white')h+='<span class="hint">Drag on the page to cover content with a white box.</span>';
  else if(t==='erase')h+='<span class="hint">Click or drag over an annotation to remove it.</span>';
  else if(t==='img'||t==='sign')h+=`<span class="hint">${S.pending?'Click the page to place it.':'Choose an image to place.'}</span><button id="ctxPick">${t==='sign'?'New signature':'Choose image'}</button>`;
  else if(t==='crop'){
    h+='<span class="hint">Drag a box on the page to choose the visible area.</span>'+`<button class="pri" id="cApply" ${S.cropDraft?'':'disabled'}>Apply to page</button><button id="cAll" ${S.cropDraft?'':'disabled'}>Apply to all pages</button><button id="cReset">Reset crop</button>`;
  }else if(t==='text')h+='<span class="hint">Click anywhere on the page to type.</span>';
  else h+='<span class="hint">Click an item to select it. Drag to move. Double-click text to edit.</span>';
  if(a&&['select','text'].includes(t))h+='<span class="sep"></span>'+fld('',`<button id="aFront" title="Bring to front">${icon('front')}</button><button id="aBack" title="Send to back">${icon('back')}</button><button id="aDup" title="Duplicate (Ctrl+D)">${icon('dup')}</button><button id="aDel" title="Delete">${icon('del')}</button>`);
  bar.innerHTML=h;
  bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
  bar.querySelectorAll('[data-k]').forEach(i=>{
    const k=i.dataset.k,num=i.type==='number'||i.type==='range';
    const val=()=>k==='op'?i.value/100:num?+i.value:i.value;
    if(i.tagName==='SELECT'){i.onchange=()=>{if(k==='k'){S.st.shape.k=i.value;return}setProp(k,i.value,true)};return}
    i.oninput=()=>{if(num&&(i.value===''||+i.value<+(i.min||0)))return;setProp(k,val(),false);if(k==='c')bar.querySelectorAll('.sw').forEach(s=>s.classList.toggle('on',s.dataset.v.toLowerCase()===i.value.toLowerCase()))};
    i.onchange=()=>{setProp(k,val(),true)};
  });
  bar.querySelectorAll('.sw').forEach(b=>b.onclick=()=>{setProp(b.dataset.k,b.dataset.v,true);updCtx()});
  bar.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const k=b.dataset.tg;setProp(k,!get(k),true);b.classList.toggle('on',!!get(k))});
  bar.querySelectorAll('[data-al]').forEach(b=>b.onclick=()=>{setProp('al',b.dataset.al,true);bar.querySelectorAll('[data-al]').forEach(x=>x.classList.toggle('on',x===b))});
  const nf=bar.querySelector('[data-nofill]');if(nf)nf.onclick=()=>{setProp('f','',true);updCtx()};
  const on=(id,fn)=>{const e=bar.querySelector(id);if(e)e.onclick=fn};
  on('#aFront',()=>reorderSel(true));on('#aBack',()=>reorderSel(false));on('#aDup',dupSel);on('#aDel',delSel);
  on('#cApply',()=>applyCrop(false));on('#cAll',()=>applyCrop(true));on('#cReset',()=>resetCrop(false));
  on('#ctxPick',()=>S.tool==='sign'?signDialog():pickImage());
  const ss=bar.querySelector('#stSel');if(ss)ss.onchange=()=>{const s=Object.assign({},STAMPS[+ss.value]);if(s.label==='__date')s.label=new Date().toLocaleDateString('en-GB');S.st.stamp=s};
  if(ss){const s=STAMPS[+ss.value];S.st.stamp=Object.assign({},s);if(s.label==='__date')S.st.stamp.label=new Date().toLocaleDateString('en-GB')}
}

/* ---- images and signatures ---- */
function addImage(bytes,type,url,w,h){const k='im'+nid();S.images[k]={url,type,w,h,bytes};return k}
function loadImgEl(url){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('Could not read that image'));i.src=url})}
function pickImage(){
  const inp=document.createElement('input');inp.type='file';inp.accept='image/*';
  inp.onchange=async()=>{
    const f=inp.files[0];if(!f)return;
    try{
      let bytes=new Uint8Array(await f.arrayBuffer()),type=f.type,url=URL.createObjectURL(new Blob([bytes],{type}));
      const im=await loadImgEl(url);
      if(type!=='image/png'&&type!=='image/jpeg'){
        const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);
        const b=await new Promise(r=>c.toBlob(r,'image/png'));bytes=new Uint8Array(await b.arrayBuffer());type='image/png';url=URL.createObjectURL(b);
      }
      const k=addImage(bytes,type,url,im.naturalWidth,im.naturalHeight);
      S.pending={img:k,w:200};setTool('img');toast('Click the page to place the image');
    }catch(e){toast(e.message)}
  };
  inp.click();
}
const sigList=()=>{try{return JSON.parse(localStorage.getItem('pdfknight.sigs')||'[]')}catch(e){return[]}};
function signDialog(){
  const sigs=sigList();
  openModal('<div class="dlg"><h2>Add signature</h2>'+(sigs.length?'<div class="lbl" style="font-size:.75rem;color:var(--mu)">SAVED ON THIS DEVICE</div><div class="sigs">'+sigs.map((s,i)=>'<button data-i="'+i+'"><img src="'+s+'" alt="saved signature"></button>').join('')+'</div><hr style="border:0;border-top:1px solid var(--ln);margin:14px 0">':'')+
   '<div class="tabs"><button class="on" data-tab="draw">Draw</button><button data-tab="type">Type</button><button data-tab="up">Upload</button></div>'+
   '<div id="tDraw"><canvas id="sigPad" width="900" height="340"></canvas><div style="text-align:right;margin-top:6px"><button id="sigClr">Clear</button></div></div>'+
   '<div id="tType" hidden><input type="text" id="sigTxt" placeholder="Type your name" style="width:100%;height:42px;font-size:1.1rem"><div id="sigPrev" style="font:italic 3rem \'Brush Script MT\',\'Segoe Script\',\'Apple Chancery\',cursive;min-height:80px;margin-top:10px;text-align:center"></div></div>'+
   '<div id="tUp" hidden><input type="file" id="sigFile" accept="image/*"><p style="color:var(--mu);font-size:.85rem">Use a photo of your signature on white paper or a transparent PNG.</p></div>'+
   '<div class="acts"><button id="sgCancel">Cancel</button><button class="pri" id="sgUse">Use signature</button></div></div>');
  let mode='draw',has=false,upImg=null;const pad=$('#sigPad'),cx=pad.getContext('2d');cx.lineWidth=5;cx.lineCap=cx.lineJoin='round';cx.strokeStyle='#111';
  pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);const r=pad.getBoundingClientRect(),k=pad.width/r.width;let lx=(e.clientX-r.left)*k,ly=(e.clientY-r.top)*k;cx.beginPath();cx.moveTo(lx,ly);cx.lineTo(lx+.1,ly);cx.stroke();has=true;
    pad.onpointermove=m=>{const x=(m.clientX-r.left)*k,y=(m.clientY-r.top)*k;cx.beginPath();cx.moveTo(lx,ly);cx.lineTo(x,y);cx.stroke();lx=x;ly=y};pad.onpointerup=pad.onpointercancel=()=>{pad.onpointermove=null}};
  $('#sigClr').onclick=()=>{cx.clearRect(0,0,pad.width,pad.height);has=false};
  $$('.tabs [data-tab]').forEach(b=>b.onclick=()=>{mode=b.dataset.tab;$$('.tabs [data-tab]').forEach(x=>x.classList.toggle('on',x===b));$('#tDraw').hidden=mode!=='draw';$('#tType').hidden=mode!=='type';$('#tUp').hidden=mode!=='up'});
  $('#sigTxt').oninput=e=>$('#sigPrev').textContent=e.target.value;
  $('#sigFile').onchange=async e=>{const f=e.target.files[0];if(f)try{upImg=await loadImgEl(URL.createObjectURL(f))}catch(x){toast(x.message)}};
  $('#sgCancel').onclick=()=>{closeModal();if(!S.pending)setTool('select')};
  $$('.sigs button').forEach(b=>b.onclick=async()=>{const u=sigs[+b.dataset.i];await useSig(u);});
  $('#sgUse').onclick=async()=>{
    const c=document.createElement('canvas');let ok=false;
    if(mode==='draw'&&has){c.width=pad.width;c.height=pad.height;c.getContext('2d').drawImage(pad,0,0);ok=true}
    else if(mode==='type'&&$('#sigTxt').value.trim()){c.width=900;c.height=300;const x=c.getContext('2d');x.font="italic 150px 'Brush Script MT','Segoe Script','Apple Chancery',cursive";x.fillStyle='#111';x.textBaseline='middle';x.fillText($('#sigTxt').value.trim(),20,150,860);ok=true}
    else if(mode==='up'&&upImg){const s=Math.min(1,900/upImg.naturalWidth);c.width=upImg.naturalWidth*s;c.height=upImg.naturalHeight*s;const x=c.getContext('2d');x.drawImage(upImg,0,0,c.width,c.height);
      const d=x.getImageData(0,0,c.width,c.height),p=d.data;for(let i=0;i<p.length;i+=4){const l=(p[i]+p[i+1]+p[i+2])/3;if(l>200&&p[i+3]>0){p[i+3]=Math.max(0,255-(l-200)*4.6)}}x.putImageData(d,0,0);ok=true}
    if(!ok){toast('Draw, type or upload a signature first');return}
    // trim transparent edges
    const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;
    for(let y=0;y<c.height;y++)for(let xx=0;xx<c.width;xx++)if(d[(y*c.width+xx)*4+3]>20){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1<=x0){toast('Nothing to use yet');return}
    const t=document.createElement('canvas');t.width=x1-x0+8;t.height=y1-y0+8;t.getContext('2d').drawImage(c,x0-4,y0-4,t.width,t.height,0,0,t.width,t.height);
    const url=t.toDataURL('image/png');
    try{const l=sigList();l.unshift(url);localStorage.setItem('pdfknight.sigs',JSON.stringify(l.slice(0,4)))}catch(e){}
    await useSig(url);
  };
}
async function useSig(url){
  const im=await loadImgEl(url),b=await (await fetch(url)).arrayBuffer();
  const k=addImage(new Uint8Array(b),'image/png',url,im.naturalWidth,im.naturalHeight);
  S.pending={img:k,w:170};closeModal();S.tool='sign';setTool('sign');toast('Click the page where the signature should go');
}

/* ---- find ---- */
const TC=new Map();let findTok=0,hitList=[],hitCur=-1;
async function pageText(pg){
  if(pg.src===null)return null;const key=pg.src+':'+pg.idx;if(TC.has(key))return TC.get(key);
  const p=await S.src[pg.src].doc.getPage(pg.idx+1),tc=await p.getTextContent(),vp=p.getViewport({scale:1,rotation:pg.geo.N});
  const r={items:tc.items.filter(i=>i.str&&i.str.trim()),vp};TC.set(key,r);if(TC.size>400)TC.delete(TC.keys().next().value);return r;
}
async function runFind(q){
  const tok=++findTok;S.findHits={};hitList=[];hitCur=-1;V.els.forEach(v=>v.mounted&&buildLayer(v));
  if(!q||q.length<1){$('#findCnt').textContent='';return}
  q=q.toLowerCase();
  for(let i=0;i<S.pages.length;i++){
    if(tok!==findTok)return;const pg=S.pages[i],t=await pageText(pg);
    if(t){
      const hs=[];
      t.items.forEach(it=>{
        const s=it.str.toLowerCase();let p=s.indexOf(q);
        while(p>=0){
          const e=it.transform[4],f=it.transform[5],w=it.width,hh=it.height||Math.hypot(it.transform[2],it.transform[3]),n=s.length;
          const r=t.vp.convertToViewportRectangle([e+w*p/n,f-hh*.2,e+w*(p+q.length)/n,f+hh*.85]);
          hs.push({x:Math.min(r[0],r[2]),y:Math.min(r[1],r[3]),w:Math.abs(r[2]-r[0]),h:Math.abs(r[3]-r[1])});
          p=s.indexOf(q,p+q.length);
        }
      });
      if(hs.length){S.findHits[pg.id]=hs;hs.forEach((h,k)=>hitList.push({pid:pg.id,k,i}));
        const v=V.els[i];if(v&&v.mounted)buildLayer(v)}
    }
    $('#findCnt').textContent=hitList.length+' found';
    if(i%8===7)await tick();
  }
  if(tok!==findTok)return;
  $('#findCnt').textContent=hitList.length?'1 / '+hitList.length:'No matches';
  if(hitList.length)gotoHit(0);
}
function gotoHit(n){
  if(!hitList.length)return;
  if(hitCur>=0){const o=hitList[hitCur],hs=S.findHits[o.pid];if(hs){hs[o.k].cur=false;const v=V.els[o.i];if(v&&v.mounted)buildLayer(v)}}
  hitCur=(n+hitList.length)%hitList.length;const h=hitList[hitCur];S.findHits[h.pid][h.k].cur=true;
  $('#findCnt').textContent=(hitCur+1)+' / '+hitList.length;
  const v=V.els[h.i];if(v&&v.mounted)buildLayer(v);
  const hit=S.findHits[h.pid][h.k],sc=$('#scroller');
  const[dw]=pgSize(S.pages[h.i]);void dw;
  const y=v.root.offsetTop+(hit.y-visBox(v.pg).y)*S.z-sc.clientHeight/3;
  sc.scrollTo({top:y,behavior:'smooth'});
}
function toggleFind(on){
  const b=$('#findBar');on=on===undefined?b.hidden:on;b.hidden=!on;
  if(on){$('#findIn').focus();$('#findIn').select()}else{findTok++;S.findHits={};hitList=[];V.els.forEach(v=>v.mounted&&buildLayer(v))}
}

/* ---- keyboard ---- */
function typing(t){return t&&(t.isContentEditable||/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))}
let nudgeT=0;
function onKey(e){
  if(!$('#modal').hidden){if(e.key==='Escape')closeModal();return}
  const t=e.target,ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(ctrl&&k==='o'){e.preventDefault();$('#fOpen').click();return}
  if(ctrl&&k==='s'){e.preventDefault();exportDialog();return}
  if(ctrl&&k==='f'){e.preventDefault();if(S.pages.length)toggleFind(true);return}
  if(typing(t)){if(t.id==='findIn'&&e.key==='Enter'){e.preventDefault();gotoHit(hitCur+(e.shiftKey?-1:1))}if(t.id==='findIn'&&e.key==='Escape')toggleFind(false);return}
  if(!S.pages.length)return;
  if(ctrl&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
  if(ctrl&&k==='y'){e.preventDefault();redo();return}
  if(ctrl&&k==='c'){if(selAnn()){e.preventDefault();copySel()}return}
  if(ctrl&&k==='v'){if(clip){e.preventDefault();pasteSel()}return}
  if(ctrl&&k==='d'){e.preventDefault();dupSel();return}
  if(ctrl&&k==='a'){return}
  if(e.key==='Delete'||e.key==='Backspace'){if(delSel())e.preventDefault();return}
  if(e.key==='Escape'){endEdit();if(S.sel){S.sel=null;showSel();updCtx()}else setTool('select');toggleFind(false);return}
  if(e.key.startsWith('Arrow')&&selAnn()){
    e.preventDefault();const a=selAnn(),vw=selView(),st=e.shiftKey?10:1,d={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key],o=JSON.parse(JSON.stringify(a));
    moveAnn(a,o,d[0],d[1]);const el_=annEl(vw,a.id);if(el_)syncEl(el_,a);placeSel();clearTimeout(nudgeT);nudgeT=setTimeout(commit,400);return;
  }
  if(ctrl)return;
  if(e.key==='+'||e.key==='='){setZoom(S.z*1.2);return}
  if(e.key==='-'){setZoom(S.z/1.2);return}
  if(e.key==='PageDown'){e.preventDefault();goPage(S.cur+1);return}
  if(e.key==='PageUp'){e.preventDefault();goPage(S.cur-1);return}
  const tl=TOOLS.find(x=>x[2]&&x[2].toLowerCase()===k);if(tl&&!e.altKey)setTool(tl[0]);
}

/* ---- init ---- */
function initUi(){
  buildTools();paintIcons();sideInit();
  $('#fOpen').onchange=e=>{openFiles(e.target.files);e.target.value=''};
  $('#fOpen2').onchange=e=>{openFiles(e.target.files);e.target.value=''};
  $('#fAdd').onchange=e=>{insertFiles(e.target.files);e.target.value=''};
  $('#blankBtn').onclick=startBlank;
  $('#undoBtn').onclick=undo;$('#redoBtn').onclick=redo;
  $('#zIn').onclick=()=>setZoom(S.z*1.2);$('#zOut').onclick=()=>setZoom(S.z/1.2);
  $('#zLbl').onclick=()=>setZoom(0,'width');$('#zFit').onclick=()=>setZoom(0,'page');
  $('#expBtn').onclick=()=>exportDialog();
  $('#findBtn').onclick=()=>{if(S.pages.length)toggleFind()};$('#findX').onclick=()=>toggleFind(false);
  let ft=0;$('#findIn').oninput=e=>{clearTimeout(ft);ft=setTimeout(()=>runFind(e.target.value.trim()),250)};
  $('#findNext').onclick=()=>gotoHit(hitCur+1);$('#findPrev').onclick=()=>gotoHit(hitCur-1);
  $('#sideBtn').onclick=()=>$('#side').classList.toggle('hide');
  if(innerWidth<=820)$('#side').classList.add('hide');
  $('#fname').oninput=e=>{S.name=e.target.value.trim()||'document'};
  $('#pPrev').onclick=()=>goPage(S.cur-1);$('#pNext').onclick=()=>goPage(S.cur+1);
  $('#pNum').onchange=e=>goPage((+e.target.value||1)-1);
  $('#scroller').addEventListener('scroll',onScroll,{passive:true});
  let wz=0;$('#scroller').addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();const f=Math.exp(-e.deltaY*.0025);S.fit=null;S.z=clamp(S.z*f,.2,6);layoutAll();updPill();clearTimeout(wz);wz=setTimeout(()=>setZoom(S.z),180)},{passive:false});
  let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(S.fit&&S.pages.length)setZoom(0,S.fit)},150)});
  document.addEventListener('keydown',onKey);
  // drag and drop
  let dc=0;const dropEl=$('#drop');
  addEventListener('dragenter',e=>{if([...(e.dataTransfer&&e.dataTransfer.types||[])].includes('Files')){dc++;dropEl.hidden=false}});
  addEventListener('dragleave',()=>{dc=Math.max(0,dc-1);if(!dc)dropEl.hidden=true});
  addEventListener('dragover',e=>e.preventDefault());
  addEventListener('drop',e=>{e.preventDefault();dc=0;dropEl.hidden=true;const fs=[...e.dataTransfer.files].filter(isPdf);if(!fs.length){toast('Please drop a PDF file');return}
    if(S.pages.length&&confirm('Add the dropped PDF after the current page?\n\nCancel opens it as a new document instead.'))insertFiles(fs);else openFiles(fs)});
  // clicking a toolbar button must not steal focus from text being edited
  $('#top').addEventListener('mousedown',e=>{if(editing&&e.target.closest('button,label'))e.preventDefault()});
  updCtx();updPill();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initUi);else initUi();
