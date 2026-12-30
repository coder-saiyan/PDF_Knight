/* ---------- fixed dot-matrix background (stationary; dots only react) ---------- */
const Dots=(()=>{
  const cv=$('#dots'),cx=cv.getContext('2d'),GAP=24;
  let W=0,H=0,dpr=1,px=-999,py=-999,until=0,run=false,ripples=[],sweepT0=-1e9,col='30,50,100';
  function size(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;frame(performance.now())}
  function frame(t){
    cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,H);
    col=getComputedStyle(document.documentElement).getPropertyValue('--dot').trim()||col;
    const base=document.documentElement.dataset.theme==='dark'?.3:.28;
    cx.fillStyle='rgba('+col+','+base+')';cx.beginPath();
    const live=!reduceMotion;const sweepP=(t-sweepT0)/3200,sweep=live&&sweepP>=0&&sweepP<=1?-200+sweepP*(W+H+400):null;
    const boost=[];
    for(let y=GAP/2;y<H;y+=GAP)for(let x=GAP/2;x<W;x+=GAP){
      let b=0;
      if(live){
        const dx=x-px,dy=y-py,d=Math.sqrt(dx*dx+dy*dy);if(d<130){const k=1-d/130;b=k*k}
        for(const r of ripples){const age=t-r.t0;if(age<0||age>1000)continue;const rr=age*.55,dd=Math.abs(Math.hypot(x-r.x,y-r.y)-rr);if(dd<44){b=Math.max(b,Math.exp(-(dd*dd)/500)*(1-age/1000)*.9)}}
        if(sweep!==null){const dd=Math.abs((x+y)-sweep);if(dd<140)b=Math.max(b,.28*(1-dd/140))}
      }
      if(b>.02)boost.push(x,y,b);else{cx.moveTo(x+1.4,y);cx.arc(x,y,1.4,0,6.2832)}
    }
    cx.fill();
    for(let i=0;i<boost.length;i+=3){const b=boost[i+2];cx.fillStyle='rgba(179,18,27,'+(.3+b*.7)+')';cx.beginPath();cx.arc(boost[i],boost[i+1],1.4+b*2.6,0,6.2832);cx.fill()}
    ripples=ripples.filter(r=>t-r.t0<1000);
  }
  function loop(t){
    frame(t);
    if(t<until||ripples.length||t-sweepT0<3300)requestAnimationFrame(loop);else run=false;
  }
  function wake(ms){until=performance.now()+(ms||1800);if(!run){run=true;requestAnimationFrame(loop)}}
  addEventListener('pointermove',e=>{px=e.clientX;py=e.clientY;wake()},{passive:true});
  addEventListener('pointerleave',()=>{px=py=-999;wake(300)});
  addEventListener('pointerdown',e=>{ripples.push({x:e.clientX,y:e.clientY,t0:performance.now()});wake(1100)},{passive:true});
  addEventListener('resize',size);
  if(!reduceMotion)setInterval(()=>{if(!document.hidden){sweepT0=performance.now();wake(3400)}},12000);
  size();
  return{dirty:()=>frame(performance.now())};
})();
function dotsDirty(){Dots.dirty()}

