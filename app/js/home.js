/* ---------- 3D hero ---------- */
let scene3=null;
function destroyScene(){
  if(!scene3)return;scene3.dead=true;cancelAnimationFrame(scene3.raf);
  scene3.off.forEach(f=>f());try{scene3.r.dispose()}catch(e){}scene3=null;
}
function heroFallback(box){
  box.innerHTML='<svg viewBox="0 0 400 340" style="width:100%;height:100%"><defs></defs>'+
   [-24,-12,0,12,24].map((a,i)=>'<g transform="rotate('+a+' 200 300)"><rect x="140" y="60" width="120" height="170" rx="10" fill="#fff" stroke="#111" stroke-width="3" opacity="'+(.55+i*.1)+'"/><rect x="156" y="78" width="60" height="8" rx="4" fill="#b3121b"/><rect x="156" y="98" width="88" height="5" rx="2.5" fill="#c9d2ea"/><rect x="156" y="112" width="74" height="5" rx="2.5" fill="#c9d2ea"/></g>').join('')+'</svg>';
}
async function createScene(box){
  if(reduceMotion)return heroFallback(box);
  if(!window.THREE){try{await loadScript('app/vendor/three.min.js')}catch(e){}}
  if(!window.THREE||!box.isConnected)return box.isConnected&&heroFallback(box);
  let r;try{r=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'})}catch(e){return heroFallback(box)}
  const off=[];r.setPixelRatio(Math.min(devicePixelRatio||1,2));box.appendChild(r.domElement);
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,.1,60);cam.position.set(0,0,9.5);
  const g=new THREE.Group();sc.add(g);
  const N=7,pages=[];
  const tex=i=>{
    const c=document.createElement('canvas');c.width=256;c.height=340;const x=c.getContext('2d');
    x.fillStyle='#fffdf8';x.fillRect(0,0,256,340);
    x.fillStyle=i%2?'#b3121b':'#111';x.fillRect(0,0,256,56);
    x.fillStyle='rgba(255,255,255,.9)';x.fillRect(20,20,90,14);
    x.fillStyle='#c9d2ea';for(let k=0;k<9;k++){x.fillRect(20,84+k*20,k%3===2?120:216,8)}
    x.fillStyle='#eee';x.fillRect(150,230,86,70);
    const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t;
  };
  for(let i=0;i<N;i++){
    const geo=new THREE.PlaneGeometry(2,2.65),m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:tex(i),transparent:true,opacity:.94,side:THREE.DoubleSide}));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:0x111111,transparent:true,opacity:.55})));
    m.userData={x:0,y:0,z:0,rz:0};g.add(m);pages.push(m);
  }
  const P=90,pos=new Float32Array(P*3);for(let i=0;i<P;i++){const a=Math.random()*6.28,rr=2.2+Math.random()*2.2;pos[i*3]=Math.cos(a)*rr;pos[i*3+1]=(Math.random()-.5)*4.4;pos[i*3+2]=Math.sin(a)*rr-1}
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const pts=new THREE.Points(pg,new THREE.PointsMaterial({color:0xb3121b,size:.05,transparent:true,opacity:.8}));sc.add(pts);
  const sm=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t;
  const stack=(i)=>{const k=i-(N-1)/2;return{x:0,y:k*.035,z:k*.17,rz:k*.02}};
  const fan=(i)=>{const k=i-(N-1)/2;return{x:k*.5,y:-Math.abs(k)*.06,z:k*.05,rz:-k*.17}};
  const split=(i)=>{const left=i%2===0,j=i>>1;return{x:left?-1.55:1.55,y:j*.035,z:j*.14,rz:left?.07:-.07}};
  const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),rz:lerp(a.rz,b.rz,t)});
  const S={r,raf:0,off,dead:false,visible:true};scene3=S;
  let mx=0,my=0,gx=0,gy=0,t0=performance.now();
  const pm=e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5};addEventListener('pointermove',pm,{passive:true});off.push(()=>removeEventListener('pointermove',pm));
  const go=e=>{if(e.gamma!=null){gx=clamp(e.gamma/45,-.5,.5);gy=clamp((e.beta-45)/90,-.5,.5)}};addEventListener('deviceorientation',go);off.push(()=>removeEventListener('deviceorientation',go));
  const size=()=>{const w=box.clientWidth||300,h=box.clientHeight||300;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};
  const ro=new ResizeObserver(size);ro.observe(box);off.push(()=>ro.disconnect());size();
  const io=new IntersectionObserver(es=>{S.visible=es[0].isIntersecting;if(S.visible&&!S.dead)loop()});io.observe(box);off.push(()=>io.disconnect());
  const loop=()=>{
    cancelAnimationFrame(S.raf);if(S.dead||!S.visible||document.hidden)return;
    const t=(performance.now()-t0)/1000;
    let p=clamp(scrollY/(innerHeight*.85),0,1);if(p<.04)p=.1+.1*Math.sin(t*.8);
    pages.forEach((m,i)=>{
      const tg=p<.33?mix(stack(i),fan(i),sm(p/.33)):p<.66?mix(fan(i),split(i),sm((p-.33)/.33)):mix(split(i),stack(i),sm((p-.66)/.34));
      const u=m.userData;for(const k in tg)u[k]+=(tg[k]-u[k])*.09;
      m.position.set(u.x,u.y+Math.sin(t*1.1+i*.5)*.05,u.z);m.rotation.z=u.rz;
    });
    g.rotation.y+=((mx+gx)*.9-g.rotation.y)*.06;g.rotation.x+=((my+gy)*.5-g.rotation.x)*.06;
    pts.rotation.y=t*.08;
    r.render(sc,cam);S.raf=requestAnimationFrame(loop);
  };
  const vis=()=>{if(!document.hidden)loop()};document.addEventListener('visibilitychange',vis);off.push(()=>document.removeEventListener('visibilitychange',vis));
  loop();
}

/* ---------- home ---------- */
let query='';
function visibleTools(){
  const q=query.trim().toLowerCase();
  return TOOLS.filter(t=>(filterCat==='All'||t.cat===filterCat)&&(!q||(t.name+' '+t.desc+' '+t.cat).toLowerCase().includes(q)));
}
function tileHtml(t){
  const col=CAT_COL[t.cat]||'#b3121b',href=toolHref(t);
  return '<a class="tile t-'+t.id+'" style="--c:'+col+'" href="'+href+'"><span class="ico"><svg viewBox="0 0 32 32">'+t.icon+'</svg></span><b>'+esc(trTool(t,'name'))+'</b><small>'+esc(trTool(t,'desc'))+'</small>'+(t.href?'<span class="tag">Full editor</span>':'')+'</a>';
}
function renderGrid(){
  const g=$('#tgrid');if(!g)return;
  const list=visibleTools();
  g.innerHTML=list.length?list.map(tileHtml).join(''):'<p style="color:var(--mu)">No tool matches "'+esc(query)+'".</p>';
  $$('.chip').forEach(c=>c.classList.toggle('on',c.dataset.cat===filterCat));
  g.querySelectorAll('.tile').forEach(tl=>{
    tl.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=tl.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;tl.style.setProperty('--ry',((x-.5)*16)+'deg');tl.style.setProperty('--rx',((.5-y)*16)+'deg');tl.style.setProperty('--mx',x*100+'%');tl.style.setProperty('--my',y*100+'%')});
    tl.addEventListener('pointerleave',()=>{tl.style.setProperty('--rx','0deg');tl.style.setProperty('--ry','0deg')});
  });
}
function renderHome(){
  destroyScene();
  const v=$('#view');v.innerHTML='';
  const w=el('div','gap');
  const words=[tr('Every'),tr('PDF'),tr('tool,')];
  w.innerHTML=
   '<section class="card hero"><div><span class="badge">&#128274; '+tr('Runs 100% on your device')+'</span>'+
   '<h1>'+words.map((x,i)=>'<span><b style="animation-delay:'+i*.09+'s">'+x+'</b></span> ').join('')+'<span><b class="grad" style="animation-delay:.3s">'+tr('privately.')+'</b></span></h1>'+
   '<p>Merge, split, compress, rotate, convert and edit PDFs without uploading a single byte. Works offline once loaded, on your phone or desktop.</p>'+
   '<div class="cta"><a class="btn pri" href="#tools">'+tr('Choose a tool')+'</a><a class="btn" href="'+ROOT+'editor.html">'+tr('Open full editor')+'</a><a class="btn" href="'+ROOT+'pdf-workflow-builder/">'+tr('Workflow builder')+'</a></div></div>'+
   '<div id="scene"></div></section>'+
   '<section class="sec" id="tools"><div class="card"><h2>All tools</h2><p class="sub">Pick a job. Your files never leave this device.</p>'+
   '<div class="chips">'+CATS.map(c=>'<button class="chip" data-cat="'+c+'">'+tr(c)+'</button>').join('')+'</div><div class="grid" id="tgrid"></div></div></section>'+
   '<section class="card"><h2 style="margin-top:0">'+tr('Not available offline')+'</h2><p class="sub" style="color:var(--mu)">'+tr('These need online services or engines too large to ship. They are listed so nothing pretends to work.')+'</p><div class="soonlist">'+SOON.map(s=>'<span title="'+esc(s[1])+'">&#128274; '+s[0]+' <small>&mdash; '+esc(s[1])+'</small></span>').join('')+'</div></section>'+
   '<section class="card"><h2 style="margin-top:0">Our privacy promise</h2><p style="color:var(--mu);margin:0">Everything runs inside this page. No uploads, no accounts, no watermarks, no ads, no tracking of your files. Close the tab and the files are gone.</p></section>'+
   '';
  v.appendChild(w);
  $$('.chip').forEach(c=>c.onclick=()=>{filterCat=c.dataset.cat;renderGrid()});
  renderGrid();
  createScene($('#scene'));
  $$('a[href="#tools"]').forEach(a=>a.onclick=e=>{e.preventDefault();$('#tools').scrollIntoView({behavior:reduceMotion?'auto':'smooth'})});
}
