/* PDF_Knight editor: continuous page view with lazy rendering (only visible pages are drawn) */
const V={els:[],io:null,q:[],busy:0,tok:0};
const viewOf=pid=>V.els.find(v=>v.pg.id===pid);
function visBox(pg){const[dw,dh]=pgSize(pg);if(S.tool==='crop'&&S.cropPid===pg.id)return{x:0,y:0,w:dw,h:dh};return cropInD(pg)}

function buildAll(){
  endEdit();
  const box=$('#pages');
  V.els.forEach(v=>{if(v.task){try{v.task.cancel()}catch(e){}}});
  if(V.io)V.io.disconnect();V.els=[];V.q=[];V.busy=0;box.innerHTML='';
  if(!S.pages.length){renderSide();updPill();return}
  S.cur=clamp(S.cur,0,S.pages.length-1);
  V.io=new IntersectionObserver(es=>{es.forEach(e=>{const v=V.els[+e.target.dataset.i];if(!v)return;if(e.isIntersecting)mount(v);else unmount(v)})},{root:$('#scroller'),rootMargin:'1100px 0px'});
  S.pages.forEach((pg,i)=>{
    const root=el('div','pg'+(i===S.cur?' cur':''));root.dataset.i=i;
    const wrap=el('div','wrap'),stage=el('div','stage');wrap.appendChild(stage);root.appendChild(wrap);
    root.appendChild(el('div','badge',String(i+1)));box.appendChild(root);
    V.els.push({i,pg,root,wrap,stage,cv:null,inner:null,mounted:false,task:null,rs:0});
  });
  applyFit();layoutAll();
  V.els.forEach(v=>V.io.observe(v.root));
  renderSide();updPill();
  requestAnimationFrame(()=>scrollToPage(S.cur,true));
}
function layoutPage(v){
  const pg=v.pg,s=S.z,r=norm(pg.rot),[dw,dh]=pgSize(pg),vis=visBox(pg);
  v.wrap.style.width=vis.w*s+'px';v.wrap.style.height=vis.h*s+'px';
  v.stage.style.cssText='width:'+dw*s+'px;height:'+dh*s+'px;left:'+(-vis.x*s)+'px;top:'+(-vis.y*s)+'px;touch-action:'+(S.tool==='select'||S.tool==='text'?'pan-x pan-y':'none');
  if(v.cv){v.cv.style.width=dw*s+'px';v.cv.style.height=dh*s+'px'}
  if(v.inner){
    v.inner.style.width=pg.geo.uw+'px';v.inner.style.height=pg.geo.uh+'px';
    const tx=r===90||r===180?dw*s:0,ty=r===180||r===270?dh*s:0;
    v.inner.style.transform='translate('+tx+'px,'+ty+'px) rotate('+r+'deg) scale('+s+')';
  }
}
function layoutAll(){V.els.forEach(layoutPage);$('#pages').classList.toggle('nopt',!['select','text','erase'].includes(S.tool))}
function applyFit(){
  const pg=curPage();if(!pg||!S.fit)return;
  const a=$('#scroller'),vis=visBox(pg),pad=innerWidth<=820?20:70;
  const aw=Math.max(120,a.clientWidth-pad),ah=Math.max(120,a.clientHeight-50);
  S.z=clamp(S.fit==='width'?aw/vis.w:Math.min(aw/vis.w,ah/vis.h),.2,5);
}
function setZoom(z,fit){
  const sc=$('#scroller'),v=V.els[S.cur];let frac=0;
  if(v){const top=v.root.offsetTop;frac=(sc.scrollTop-top)/Math.max(1,v.root.offsetHeight)}
  S.fit=fit||null;if(!fit)S.z=clamp(z,.2,6);else applyFit();
  layoutAll();updPill();
  if(v)sc.scrollTop=v.root.offsetTop+frac*v.root.offsetHeight;
  V.els.forEach(x=>{if(x.mounted){x.rs=0;showSel();enqueue(x)}});
}
function scrollToPage(i,instant){
  const v=V.els[clamp(i,0,V.els.length-1)];if(!v)return;
  $('#scroller').scrollTo({top:v.root.offsetTop-14,behavior:instant?'auto':'smooth'});
}
function setCurrent(i){
  if(i===S.cur)return;
  S.cur=i;V.els.forEach((v,k)=>v.root.classList.toggle('cur',k===i));updPill();markThumbs();updCtx();
}
function onScroll(){
  if(onScroll.raf)return;
  onScroll.raf=requestAnimationFrame(()=>{
    onScroll.raf=0;const sc=$('#scroller'),y=sc.scrollTop+sc.clientHeight*.35;
    let lo=0,hi=V.els.length-1;
    while(lo<hi){const m=(lo+hi+1)>>1;if(V.els[m].root.offsetTop<=y)lo=m;else hi=m-1}
    if(V.els.length)setCurrent(lo);
  });
}
function mount(v){
  if(v.mounted)return;v.mounted=true;
  v.cv=document.createElement('canvas');v.stage.appendChild(v.cv);
  v.tl=el('div','textLayer');v.stage.appendChild(v.tl);v.inner=el('div','inner');v.stage.appendChild(v.inner);
  v.stage.onpointerdown=ev=>stageDown(ev,v);v.stage.onmousedown=ev=>{if(['text','pen','hl','shape','white','stamp','crop','erase','img'].includes(S.tool))ev.preventDefault()};
  layoutPage(v);buildLayer(v);enqueue(v);
}
function unmount(v){
  if(!v.mounted)return;
  if(editing&&editing.v===v)return;
  if(v.task){try{v.task.cancel()}catch(e){}v.task=null}
  v.mounted=false;v.rs=0;if(v.cv){v.cv.width=v.cv.height=0;v.cv.remove()}if(v.inner)v.inner.remove();if(v.tl)v.tl.remove();v.cv=v.inner=v.tl=null;
}
function enqueue(v){if(!V.q.includes(v))V.q.push(v);pump()}
function pump(){
  while(V.busy<2&&V.q.length){
    V.q.sort((a,b)=>Math.abs(a.i-S.cur)-Math.abs(b.i-S.cur));
    const v=V.q.shift();if(!v.mounted)continue;V.busy++;
    renderPage(v).catch(()=>{}).finally(()=>{V.busy--;pump()});
  }
}
async function renderPage(v){
  const pg=v.pg,[dw,dh]=pgSize(pg),dpr=Math.min(window.devicePixelRatio||1,2);
  let rs=S.z*dpr;if(dw*rs*dh*rs>14e6)rs=Math.sqrt(14e6/(dw*dh));
  if(v.rs&&Math.abs(v.rs-rs)<.001)return;
  const tok=rs;v.rs=rs;
  const tmp=document.createElement('canvas');
  if(pg.src===null){tmp.width=Math.ceil(dw*rs);tmp.height=Math.ceil(dh*rs);const x=tmp.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,tmp.width,tmp.height)}
  else{
    const page=await S.src[pg.src].doc.getPage(pg.idx+1);
    if(!v.mounted||v.rs!==tok)return;
    const vp=page.getViewport({scale:rs,rotation:norm(pg.geo.N+pg.rot)});
    tmp.width=Math.floor(vp.width);tmp.height=Math.floor(vp.height);
    v.task=page.render({canvasContext:tmp.getContext('2d',{alpha:false}),viewport:vp,background:'#ffffff'});
    try{await v.task.promise}catch(e){if(v.rs===tok)v.rs=0;return}finally{v.task=null}
  }
  if(!v.mounted||!v.cv||v.rs!==tok)return;
  v.cv.width=tmp.width;v.cv.height=tmp.height;v.cv.getContext('2d').drawImage(tmp,0,0);tmp.width=tmp.height=0;
  v.cv.style.width=dw*S.z+'px';v.cv.style.height=dh*S.z+'px';
  buildText(v,tok).catch(()=>{});
}
async function buildText(v,tok){
  const pg=v.pg;if(pg.src===null||!v.tl||!window.pdfjsLib||!pdfjsLib.renderTextLayer)return;
  const page=await S.src[pg.src].doc.getPage(pg.idx+1),tc=await page.getTextContent();
  if(!v.mounted||!v.tl||v.rs!==tok)return;
  const vp=page.getViewport({scale:S.z,rotation:norm(pg.geo.N+pg.rot)});
  v.tl.innerHTML='';v.tl.style.width=vp.width+'px';v.tl.style.height=vp.height+'px';v.tl.style.setProperty('--scale-factor',S.z);
  const t=pdfjsLib.renderTextLayer({textContentSource:tc,textContent:tc,container:v.tl,viewport:vp,textDivs:[]});
  try{await t.promise}catch(e){}
}
function updPill(){
  const n=S.pages.length;$('#pNum').value=n?S.cur+1:'';$('#pNum').max=n;$('#pTot').textContent='of '+n;
  $('#zLbl').textContent=Math.round(S.z/(96/72)*100)+'%';
  $('#pPrev').disabled=S.cur<=0;$('#pNext').disabled=S.cur>=n-1;
  $('#sideCnt').textContent=n+' page'+(n===1?'':'s');
}
function goPage(i){i=clamp(i|0,0,S.pages.length-1);endEdit();scrollToPage(i);setCurrent(i)}
function refreshPage(i){ // rebuild one page after rotate/crop etc.
  const v=V.els[i];if(!v)return;layoutPage(v);if(v.mounted){v.rs=0;buildLayer(v);enqueue(v)}
}
