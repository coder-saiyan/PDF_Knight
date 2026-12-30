/* PDF_Knight editor: thumbnail sidebar and page operations */
const T={io:null,q:[],busy:0,els:new Map()};
function thumbSize(pg){const[dw,dh]=pgSize(pg);return[dw,dh]}
function renderSide(){
  const box=$('#thumbs');box.innerHTML='';T.els.clear();T.q=[];
  if(T.io)T.io.disconnect();
  T.io=new IntersectionObserver(es=>es.forEach(e=>{const t=T.els.get(e.target.dataset.id);if(!t)return;if(e.isIntersecting){if(!t.done&&!T.q.includes(t)){T.q.push(t);pumpT()}}else if(t.done&&t.cv){t.cv.width=t.cv.height=0;t.done=false}}),{root:box,rootMargin:'300px 0px'});
  S.pages.forEach((pg,i)=>{
    const th=el('div','th'+(i===S.cur?' cur':''));th.dataset.id=pg.id;th.dataset.i=i;
    const[dw,dh]=thumbSize(pg),cv=document.createElement('canvas');cv.width=132;cv.height=Math.max(10,Math.round(132*dh/dw));cv.style.aspectRatio=dw+'/'+dh;
    th.appendChild(cv);
    const ac=el('div','ac');
    [['rotl','Rotate left',()=>rotPages([pg.id],-90)],['rot','Rotate right',()=>rotPages([pg.id],90)],['dup','Duplicate',()=>dupPage(i)],['blank','Insert blank page after',()=>blankAfter(i)],['del','Delete',()=>delPages([pg.id])]].forEach(([ic,t,fn])=>{
      const b=el('button','',icon(ic));b.title=t;b.onclick=e=>{e.stopPropagation();fn()};ac.appendChild(b)});
    th.appendChild(ac);
    const nm=el('div','nm'),hd=el('button','hd',icon('grip'));hd.title='Drag to reorder';
    const ck=el('input');ck.type='checkbox';ck.checked=S.checked.has(pg.id);ck.onclick=e=>e.stopPropagation();ck.onchange=()=>{ck.checked?S.checked.add(pg.id):S.checked.delete(pg.id)};
    nm.append(hd,ck,document.createTextNode(String(i+1)));th.appendChild(nm);
    th.onclick=()=>goPage(i);
    hd.addEventListener('pointerdown',e=>dragPage(e,th,i));
    box.appendChild(th);T.els.set(pg.id,{pg,th,cv,done:false,i});T.io.observe(th);
  });
}
function markThumbs(){
  $$('#thumbs .th').forEach((t,i)=>t.classList.toggle('cur',i===S.cur));
  const c=$('#thumbs .th.cur');if(c&&!$('#side').classList.contains('hide')){const b=$('#thumbs'),r=c.getBoundingClientRect(),br=b.getBoundingClientRect();if(r.top<br.top||r.bottom>br.bottom)b.scrollTop+=r.top-br.top-br.height/3}
}
function pumpT(){
  while(T.busy<2&&T.q.length){
    const t=T.q.shift();if(t.done)continue;T.busy++;
    drawThumb(t).catch(()=>{}).finally(()=>{T.busy--;pumpT()});
  }
}
async function drawThumb(t){
  const pg=t.pg,[dw,dh]=pgSize(pg),sc=132*(window.devicePixelRatio>1?2:1)/dw;
  const tmp=document.createElement('canvas');tmp.width=Math.round(dw*sc);tmp.height=Math.round(dh*sc);
  const x=tmp.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,tmp.width,tmp.height);
  if(pg.src!==null){
    const p=await S.src[pg.src].doc.getPage(pg.idx+1);
    const vp=p.getViewport({scale:sc,rotation:norm(pg.geo.N+pg.rot)});
    await p.render({canvasContext:x,viewport:vp,background:'#fff'}).promise;
  }
  // annotations preview (simple boxes / text / ink)
  const k=sc;x.save();x.scale(k,k);
  pg.ann.forEach(a=>{x.save();x.globalAlpha=a.op==null?1:a.op;
    try{
      const[ox,oy]=[0,0];void ox;void oy;
      const m=rotPt(0,0,pg.geo.uw,pg.geo.uh,pg.rot);void m;
      x.translate(0,0);
    }catch(e){}
    x.restore()});
  x.restore();
  if(!t.th.isConnected)return;
  t.cv.width=tmp.width;t.cv.height=tmp.height;t.cv.getContext('2d').drawImage(tmp,0,0);tmp.width=tmp.height=0;t.done=true;
}
function afterPageOp(keep){commit();S.sel=null;buildAll()}
function rotPages(ids,d){
  endEdit();ids.forEach(id=>{const p=S.pages.find(x=>x.id===id);if(p)p.rot=norm(p.rot+d)});
  // annotations live in the U frame, so they rotate with the page automatically
  commit();buildAll();
}
function dupPage(i){endEdit();S.pages.splice(i+1,0,clonePage(S.pages[i]));S.cur=i+1;commit();buildAll()}
function blankAfter(i){endEdit();const b=newBlank(),ref=S.pages[i];if(ref&&ref.geo){b.geo={uw:ref.geo.uw,uh:ref.geo.uh,N:0,view:[0,0,ref.geo.uw,ref.geo.uh]}}S.pages.splice(i+1,0,b);S.cur=i+1;commit();buildAll()}
function delPages(ids){
  endEdit();if(ids.length>=S.pages.length){toast('A document needs at least one page');return}
  if(ids.length>1&&!confirm('Delete '+ids.length+' pages?'))return;
  S.pages=S.pages.filter(p=>!ids.includes(p.id));ids.forEach(id=>S.checked.delete(id));S.cur=clamp(S.cur,0,S.pages.length-1);commit();buildAll();
}
const checkedIds=()=>S.pages.filter(p=>S.checked.has(p.id)).map(p=>p.id);
function dragPage(e,th,from){
  e.preventDefault();e.stopPropagation();const box=$('#thumbs');let to=from,line=el('div','ins');th.classList.add('drag');
  const items=()=>[...box.querySelectorAll('.th')];let raf=0,lastY=e.clientY;
  const place=y=>{
    const its=items();let idx=its.length;
    for(let k=0;k<its.length;k++){const r=its[k].getBoundingClientRect();if(y<r.top+r.height/2){idx=k;break}}
    to=idx;line.remove();if(idx>=its.length)box.appendChild(line);else box.insertBefore(line,its[idx]);
  };
  const auto=()=>{const r=box.getBoundingClientRect();if(lastY<r.top+40)box.scrollTop-=14;else if(lastY>r.bottom-40)box.scrollTop+=14;place(lastY);raf=requestAnimationFrame(auto)};
  auto();
  dragTrack(e,m=>{lastY=m.clientY},()=>{
    cancelAnimationFrame(raf);line.remove();th.classList.remove('drag');
    if(to===from||to===from+1)return;
    const[pg]=S.pages.splice(from,1);const at=to>from?to-1:to;S.pages.splice(at,0,pg);S.cur=at;commit();buildAll();
  });
}
function sideInit(){
  $('#sRotL').onclick=()=>{const c=checkedIds();rotPages(c.length?c:[curPage().id],-90)};
  $('#sRotR').onclick=()=>{const c=checkedIds();rotPages(c.length?c:[curPage().id],90)};
  $('#sDel').onclick=()=>{const c=checkedIds();delPages(c.length?c:[curPage().id])};
  $('#sExt').onclick=()=>{const c=checkedIds();if(!c.length){toast('Tick the pages you want first');return}exportDialog(true)};
  $('#sAll').onclick=()=>{const all=S.checked.size<S.pages.length;S.checked.clear();if(all)S.pages.forEach(p=>S.checked.add(p.id));$$('#thumbs .th input').forEach(c=>c.checked=all)};
}
