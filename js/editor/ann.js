/* PDF_Knight editor: annotations, selection, text editing and drawing tools */
const FONTS={Helvetica:'Helvetica,Arial,"Liberation Sans",sans-serif',Times:'"Times New Roman",Times,"Liberation Serif",serif',Courier:'"Courier New",Courier,"Liberation Mono",monospace'};
function annBox(a){
  if(a.t==='line'||a.t==='arrow')return{x:Math.min(a.x1,a.x2),y:Math.min(a.y1,a.y2),w:Math.abs(a.x2-a.x1),h:Math.abs(a.y2-a.y1)};
  if(a.t==='ink'){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;a.pts.forEach(p=>{x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1])});return{x:x0,y:y0,w:x1-x0,h:y1-y0}}
  return{x:a.x,y:a.y,w:a.w||0,h:a.h||0};
}
function smoothPath(pts){
  if(pts.length===1){const[x,y]=pts[0];return'M'+x+' '+y+'L'+(x+.01)+' '+y}
  let d='M'+pts[0][0]+' '+pts[0][1];
  for(let i=1;i<pts.length-1;i++){const mx=(pts[i][0]+pts[i+1][0])/2,my=(pts[i][1]+pts[i+1][1])/2;d+='Q'+pts[i][0]+' '+pts[i][1]+' '+mx+' '+my}
  const l=pts[pts.length-1];return d+'L'+l[0]+' '+l[1];
}
function arrowHead(x1,y1,x2,y2,lw){const th=Math.atan2(y2-y1,x2-x1),L=Math.max(10,lw*4);return[[x2,y2],[x2-L*Math.cos(th-.45),y2-L*Math.sin(th-.45)],[x2-L*Math.cos(th+.45),y2-L*Math.sin(th+.45)]]}
function syncEl(e,a){
  e.dataset.id=a.id;
  if(a.t==='text'){
    e.className='ann t';
    e.style.cssText='left:'+a.x+'px;top:'+a.y+'px;font-size:'+a.s+'px;color:'+a.c+';font-weight:'+(a.b?700:400)+';font-style:'+(a.i?'italic':'normal')+';text-decoration:'+(a.u?'underline':'none')+';text-align:'+({l:'left',c:'center',r:'right'}[a.al||'l'])+';font-family:'+FONTS[a.font||'Helvetica']+';background:'+(a.bg||'transparent')+';opacity:'+(a.op==null?1:a.op)+(a.box?';border:'+(a.bw||2)+'px solid '+a.c+';padding:3px 8px;border-radius:2px;':'');
    if(e.dataset.editing!=='1')e.textContent=a.text;
    return;
  }
  const b=annBox(a);e.className='ann';
  e.style.left=b.x+'px';e.style.top=b.y+'px';e.style.width=Math.max(b.w,1)+'px';e.style.height=Math.max(b.h,1)+'px';e.style.opacity=a.t==='img'||a.t==='white'?(a.op==null?1:a.op):'';
  if(a.t==='img'){const u=S.images[a.img].url;if(!e.firstChild||e.firstChild.getAttribute('src')!==u)e.innerHTML='<img draggable="false" src="'+u+'">';return}
  if(a.t==='white'){e.style.background='#fff';return}
  const ox=b.x,oy=b.y,fill=a.f?a.f:'none',st='fill="'+fill+'" fill-opacity="'+(a.op==null?1:a.op)+'" stroke="'+a.c+'" stroke-opacity="'+(a.op==null?1:Math.max(a.op,.3))+'" stroke-width="'+a.lw+'" stroke-linecap="round" stroke-linejoin="round"';
  let h='';
  if(a.t==='ink'){
    h='<path d="'+smoothPath(a.pts.map(p=>[p[0]-ox,p[1]-oy]))+'" fill="none" stroke="'+a.c+'" stroke-width="'+a.w+'" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="'+(a.op==null?1:a.op)+'"/>';
    e.style.mixBlendMode=a.hl?'multiply':'';
  }else if(a.t==='rect')h='<rect x="0" y="0" width="'+b.w+'" height="'+b.h+'" '+st+'/>';
  else if(a.t==='ell')h='<ellipse cx="'+b.w/2+'" cy="'+b.h/2+'" rx="'+b.w/2+'" ry="'+b.h/2+'" '+st+'/>';
  else{
    h='<line x1="'+(a.x1-ox)+'" y1="'+(a.y1-oy)+'" x2="'+(a.x2-ox)+'" y2="'+(a.y2-oy)+'" '+st.replace(/fill="[^"]*"/,'fill="none"')+'/>';
    if(a.t==='arrow'){const hd=arrowHead(a.x1-ox,a.y1-oy,a.x2-ox,a.y2-oy,a.lw);h+='<polygon points="'+hd.map(p=>p.join(',')).join(' ')+'" fill="'+a.c+'"/>'}
  }
  e.innerHTML='<svg width="1" height="1">'+h+'</svg>';
}
const annEl=(v,id)=>v.inner&&v.inner.querySelector('[data-id="'+id+'"]');
function buildLayer(v){
  if(!v||!v.inner)return;
  const{inner,pg}=v;inner.innerHTML='';
  const hits=S.findHits[pg.id];
  if(hits)hits.forEach((h,k)=>{const d=el('div','fhit'+(h.cur?' cur':''));d.style.cssText='left:'+h.x+'px;top:'+h.y+'px;width:'+h.w+'px;height:'+h.h+'px';inner.appendChild(d)});
  pg.ann.forEach(a=>{const e=el('div');syncEl(e,a);bindAnn(e,a,v);inner.appendChild(e)});
  const cr=S.tool==='crop'&&S.cropPid===pg.id?(S.cropDraft||pg.crop):null;
  if(cr){const c=el('div','cropbox');c.style.cssText='left:'+cr.x+'px;top:'+cr.y+'px;width:'+cr.w+'px;height:'+cr.h+'px;border-width:'+2/S.z+'px;box-shadow:0 0 0 99999px rgba(0,0,0,.45)';inner.appendChild(c)}
  if(S.sel&&S.sel.pid===pg.id)showSel();
}
function liveAdd(v,a){v.pg.ann.push(a);const e=el('div');syncEl(e,a);bindAnn(e,a,v);v.inner.appendChild(e);return e}
function ptU(ev,v){const r=v.stage.getBoundingClientRect();return dToU(v.pg,(ev.clientX-r.left)/S.z,(ev.clientY-r.top)/S.z)}

/* ---- selection ---- */
function selView(){return S.sel&&viewOf(S.sel.pid)}
function selAnn(){const v=selView();return v?v.pg.ann.find(x=>x.id===S.sel.id):null}
function select(v,a){S.sel=a?{pid:v.pg.id,id:a.id}:null;showSel();updCtx()}
function clearSelUI(){V.els.forEach(v=>{if(v.inner)v.inner.querySelectorAll('.sel,.hdl').forEach(n=>n.remove())})}
function showSel(){
  clearSelUI();const v=selView(),a=selAnn();
  if(!v||!a||!v.inner){if(S.sel&&!a)S.sel=null;return}
  const box=el('div','sel');v.inner.appendChild(box);v.selBox=box;
  const mk=role=>{const h=el('div','hdl');h.dataset.role=role;v.inner.appendChild(h);h.addEventListener('pointerdown',ev=>startHandle(ev,a,role,v));return h};
  v.hdls=(a.t==='line'||a.t==='arrow')?[mk('p1'),mk('p2')]:['rect','ell','white','img'].includes(a.t)?[mk('se')]:[];
  placeSel();
}
function placeSel(){
  const v=selView(),a=selAnn();if(!v||!a||!v.selBox)return;
  const s=S.z;let b=annBox(a);
  if(a.t==='text'){const e=annEl(v,a.id);if(e)b={x:a.x,y:a.y,w:e.offsetWidth,h:e.offsetHeight}}
  const pd=3/s;
  v.selBox.style.cssText='left:'+(b.x-pd)+'px;top:'+(b.y-pd)+'px;width:'+(b.w+2*pd)+'px;height:'+(b.h+2*pd)+'px;border-width:'+1/s+'px';
  const hs=18/s;
  v.hdls.forEach(h=>{const r=h.dataset.role;let cx,cy;if(r==='p1'){cx=a.x1;cy=a.y1}else if(r==='p2'){cx=a.x2;cy=a.y2}else{cx=b.x+b.w;cy=b.y+b.h}
    h.style.cssText='width:'+hs+'px;height:'+hs+'px;left:'+(cx-hs/2)+'px;top:'+(cy-hs/2)+'px;border-width:'+2/s+'px'});
}
function delSel(){
  const v=selView();if(!v||!S.sel)return false;endEdit();
  v.pg.ann=v.pg.ann.filter(a=>a.id!==S.sel.id);S.sel=null;commit();buildLayer(v);updCtx();return true;
}
function reorderSel(front){
  const v=selView(),a=selAnn();if(!a)return;const L=v.pg.ann;L.splice(L.indexOf(a),1);front?L.push(a):L.unshift(a);commit();buildLayer(v);
}
function dupSel(){
  const v=selView(),a=selAnn();if(!a)return;
  const c=JSON.parse(JSON.stringify(a));c.id=nid();moveAnn(c,a,14,14);v.pg.ann.push(c);commit();buildLayer(v);select(v,c);
}
let clip=null;
function copySel(){const a=selAnn();if(a){clip=JSON.parse(JSON.stringify(a));toast('Copied')}}
function pasteSel(){
  if(!clip)return;const v=V.els[S.cur];if(!v)return;const c=JSON.parse(JSON.stringify(clip));c.id=nid();
  const o=JSON.parse(JSON.stringify(c));moveAnn(c,o,24,24);clip=c;v.pg.ann.push(c);commit();if(v.inner)buildLayer(v);select(v,c);
}

/* ---- pointer plumbing ---- */
function dragTrack(ev,mv,end){
  const id=ev.pointerId,m=e=>{if(e.pointerId===id)mv(e)};
  const u=e=>{if(e.pointerId!==id)return;removeEventListener('pointermove',m);removeEventListener('pointerup',u);removeEventListener('pointercancel',u);end(e)};
  addEventListener('pointermove',m);addEventListener('pointerup',u);addEventListener('pointercancel',u);
}
function moveAnn(a,o,dx,dy){
  if(a.t==='line'||a.t==='arrow'){a.x1=o.x1+dx;a.y1=o.y1+dy;a.x2=o.x2+dx;a.y2=o.y2+dy}
  else if(a.t==='ink')a.pts=o.pts.map(p=>[p[0]+dx,p[1]+dy]);
  else{a.x=o.x+dx;a.y=o.y+dy}
}
function bindAnn(e,a,v){
  e.addEventListener('pointerdown',ev=>{
    if(S.tool==='erase'){ev.stopPropagation();ev.preventDefault();eraseAt(ev,v);return}
    if(!['select','text'].includes(S.tool))return;
    if(editing&&editing.e===e){ev.stopPropagation();return}
    if(S.tool==='text'&&a.t!=='text')return;
    ev.stopPropagation();
    const was=S.sel&&S.sel.id===a.id;
    endEdit();select(v,a);
    if(S.tool==='text'&&a.t==='text'){ev.preventDefault();startEdit(a,annEl(v,a.id),v);return}
    const p0=ptU(ev,v),o=JSON.parse(JSON.stringify(a));let moved=false;
    dragTrack(ev,m=>{
      const p=ptU(m,v),dx=p[0]-p0[0],dy=p[1]-p0[1];
      if(!moved&&Math.hypot(dx,dy)*S.z<5)return;
      moved=true;moveAnn(a,o,dx,dy);syncEl(e,a);placeSel();
    },()=>{if(moved)commit();else if(was&&a.t==='text')startEdit(a,e,v)});
  });
  e.addEventListener('dblclick',()=>{if(a.t==='text'&&S.tool==='select'){select(v,a);startEdit(a,e,v)}});
}
function startHandle(ev,a,role,v){
  ev.stopPropagation();ev.preventDefault();
  const o=JSON.parse(JSON.stringify(a)),e=annEl(v,a.id),ratio=(o.w||1)/(o.h||1);
  dragTrack(ev,m=>{
    const p=ptU(m,v);
    if(role==='p1'){a.x1=p[0];a.y1=p[1]}else if(role==='p2'){a.x2=p[0];a.y2=p[1]}
    else{a.w=Math.max(8,p[0]-a.x);a.h=a.t==='img'?a.w/ratio:Math.max(8,p[1]-a.y)}
    syncEl(e,a);placeSel();
  },()=>commit());
}
function eraseAt(ev,v){
  let n=0;
  const hit=e=>{const t=document.elementFromPoint(e.clientX,e.clientY),x=t&&t.closest&&t.closest('.ann');
    if(x&&v.inner&&v.inner.contains(x)){const id=x.dataset.id;v.pg.ann=v.pg.ann.filter(a=>a.id!==id);x.remove();n++}};
  hit(ev);
  dragTrack(ev,m=>hit(m),()=>{if(n){commit();if(S.sel&&!selAnn())S.sel=null;showSel()}});
}

/* ---- text editing ---- */
let editing=null;
function startEdit(a,e,v,isNew){
  endEdit();if(!e)return;
  editing={a,e,v,isNew:!!isNew,before:a.text,t0:performance.now()};
  e.dataset.editing='1';e.contentEditable='plaintext-only';if(e.contentEditable!=='plaintext-only')e.contentEditable='true';
  e.style.outline='1px dashed var(--ac,#b3121b)';e.style.cursor='text';
  const f=()=>{if(!editing||editing.e!==e)return;e.focus({preventScroll:true});const rg=document.createRange();rg.selectNodeContents(e);rg.collapse(false);const sl=getSelection();sl.removeAllRanges();sl.addRange(rg)};
  f();setTimeout(f,0);setTimeout(f,120);
  e.onblur=ev=>{
    if(!editing||editing.e!==e)return;
    if(performance.now()-editing.t0<450){setTimeout(f,0);return}
    const rt=ev.relatedTarget;if(rt&&rt.closest&&rt.closest('#ctx,#tools,#modal'))return;
    setTimeout(()=>{if(editing&&editing.e===e&&!(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#ctx,#modal')))endEdit()},0);
  };
  e.oninput=()=>placeSel();
  e.onkeydown=k=>{if(k.key==='Escape'){k.preventDefault();endEdit()}k.stopPropagation()};
  e.onpaste=k=>{k.preventDefault();document.execCommand('insertText',false,(k.clipboardData||window.clipboardData).getData('text/plain'))};
  placeSel();
}
function refocusEdit(){if(editing)setTimeout(()=>{if(editing){editing.e.focus({preventScroll:true})}},0)}
function endEdit(){
  if(!editing)return;
  const{a,e,v,isNew,before}=editing;editing=null;
  const t=e.innerText.replace(/\r/g,'').replace(/\n+$/,'');
  e.onblur=e.oninput=e.onkeydown=e.onpaste=null;e.contentEditable='false';delete e.dataset.editing;e.style.outline='';e.style.cursor='';
  if(!t.trim()){
    v.pg.ann=v.pg.ann.filter(x=>x!==a);e.remove();if(S.sel&&S.sel.id===a.id)S.sel=null;
    if(!isNew)commit();showSel();updCtx();return;
  }
  a.text=t;syncEl(e,a);
  if(isNew||t!==before)commit();
  placeSel();updCtx();
}

/* ---- tools on the page ---- */
function newText(v,p,txt,over){
  const st=S.st.text,a=Object.assign({id:nid(),t:'text',x:p[0],y:p[1],text:txt||'',s:st.s,c:st.c,b:st.b,i:st.i,u:st.u,font:st.font,al:st.al},over||{});
  return a;
}
function stageDown(ev,v){
  if(ev.button>0)return;
  const t=S.tool;
  if(t==='select'){
    if(S.sel){endEdit();select(v,null)}
    return;
  }
  if(t==='erase')return;
  if(t==='text'&&ev.target.closest&&ev.target.closest('.ann.t'))return;
  ev.preventDefault();endEdit();
  const p=ptU(ev,v);
  if(t==='text'){
    const a=newText(v,p);const e=liveAdd(v,a);select(v,a);
    // focus only after the click has finished, otherwise the browser steals focus and the box vanishes
    const go=()=>startEdit(a,e,v,true);
    dragTrack(ev,()=>{},()=>go());return;
  }
  if(t==='stamp'){placeStamp(v,p);return}
  if((t==='img'||t==='sign')&&S.pending){placeImage(v,p);return}
  if(t==='pen'||t==='hl'){
    const st=S.st[t],a={id:nid(),t:'ink',pts:[p],c:st.c,w:st.w,op:st.op,hl:t==='hl'},e=liveAdd(v,a);syncEl(e,a);
    dragTrack(ev,m=>{const q=ptU(m,v),l=a.pts[a.pts.length-1];if(Math.hypot(q[0]-l[0],q[1]-l[1])*S.z<1.5)return;a.pts.push(q);syncEl(e,a)},()=>commit());
    return;
  }
  if(t==='shape'||t==='white'){
    const k=t==='white'?'white':S.st.shape.k,st=S.st.shape;
    const a=(k==='line'||k==='arrow')?{id:nid(),t:k,x1:p[0],y1:p[1],x2:p[0],y2:p[1],c:st.c,lw:st.w,op:st.op}:{id:nid(),t:k,x:p[0],y:p[1],w:0,h:0,c:st.c,lw:st.w,f:st.f,op:st.op};
    if(k==='white')delete a.op;
    const e=liveAdd(v,a);
    dragTrack(ev,m=>{
      const q=ptU(m,v);
      if(a.x1!==undefined){if(m.shiftKey){const dx=q[0]-a.x1,dy=q[1]-a.y1;if(Math.abs(dx)>Math.abs(dy)*2)q[1]=a.y1;else if(Math.abs(dy)>Math.abs(dx)*2)q[0]=a.x1}a.x2=q[0];a.y2=q[1]}
      else{let w=Math.abs(q[0]-p[0]),h=Math.abs(q[1]-p[1]);if(m.shiftKey&&k!=='white'){w=h=Math.max(w,h)}a.x=q[0]<p[0]?p[0]-w:p[0];a.y=q[1]<p[1]?p[1]-h:p[1];a.w=w;a.h=h}
      syncEl(e,a);
    },()=>{
      const b=annBox(a),big=a.x1!==undefined?Math.hypot(a.x2-a.x1,a.y2-a.y1):Math.max(b.w,b.h);
      if(big*S.z<6){v.pg.ann=v.pg.ann.filter(x=>x!==a);e.remove();return}
      commit();
    });
    return;
  }
  if(t==='crop'){
    const g=v.pg.geo;
    dragTrack(ev,m=>{
      const q=ptU(m,v),x0=clamp(Math.min(p[0],q[0]),0,g.uw),y0=clamp(Math.min(p[1],q[1]),0,g.uh),x1=clamp(Math.max(p[0],q[0]),0,g.uw),y1=clamp(Math.max(p[1],q[1]),0,g.uh);
      S.cropDraft={x:x0,y:y0,w:x1-x0,h:y1-y0};buildLayer(v);
    },()=>{if(S.cropDraft&&(S.cropDraft.w<8||S.cropDraft.h<8)){S.cropDraft=null;buildLayer(v)}updCtx()});
  }
}
function placeStamp(v,p){
  const k=S.st.stamp,sym=k.sym,a=sym?newText(v,[p[0]-14,p[1]-18],k.label,{s:34,c:k.c,b:true,font:'Helvetica'}):newText(v,[p[0]-60,p[1]-16],k.label,{s:22,c:k.c,b:true,font:'Helvetica',box:true,bw:2.5});
  v.pg.ann.push(a);commit();buildLayer(v);select(v,a);
}
function placeImage(v,p){
  const im=S.images[S.pending.img],w=Math.min(S.pending.w||180,v.pg.geo.uw*.5),h=w*im.h/im.w;
  const a={id:nid(),t:'img',img:S.pending.img,x:p[0]-w/2,y:p[1]-h/2,w,h};
  v.pg.ann.push(a);commit();S.pending=null;setTool('select');buildLayer(v);select(v,a);
}
function applyCrop(all){
  const d=S.cropDraft;if(!d||d.w<8||d.h<8){toast('Drag a box on the page first');return}
  const pg=S.pages.find(p=>p.id===S.cropPid)||curPage();
  (all?S.pages:[pg]).forEach(q=>{const g=q.geo,x=clamp(d.x,0,g.uw-10),y=clamp(d.y,0,g.uh-10);q.crop={x,y,w:Math.min(d.w,g.uw-x),h:Math.min(d.h,g.uh-y)}});
  S.cropDraft=null;commit();setTool('select');V.els.forEach((v,i)=>refreshPage(i));
}
function resetCrop(all){
  const pg=S.pages.find(p=>p.id===S.cropPid)||curPage();(all?S.pages:[pg]).forEach(p=>p.crop=null);S.cropDraft=null;commit();V.els.forEach((v,i)=>refreshPage(i));updCtx();
}
