/* PDF_Knight editor: export engine. Pages are copied once per source (shared fonts/images stay shared),
   so the output stays close to the input size even for very large files. */
const hexRgb=h=>{h=(h||'#000000').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return PDFLib.rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255)};
function stdFontName(a){
  const f=a.font||'Helvetica',b=a.b,i=a.i,S=PDFLib.StandardFonts;
  if(f==='Times')return b&&i?S.TimesRomanBoldItalic:b?S.TimesRomanBold:i?S.TimesRomanItalic:S.TimesRoman;
  if(f==='Courier')return b&&i?S.CourierBoldOblique:b?S.CourierBold:i?S.CourierOblique:S.Courier;
  return b&&i?S.HelveticaBoldOblique:b?S.HelveticaBold:i?S.HelveticaOblique:S.Helvetica;
}
function rawMap(N,rw,rh,v0,v1){
  const o=N===90?[0,1,-1,0,rw,0]:N===180?[-1,0,0,-1,rw,rh]:N===270?[0,-1,1,0,0,rh]:[1,0,0,1,0,0];
  return[o[0],o[1],o[2],o[3],o[4]+v0,o[5]+v1];
}
function applyM(m,x,y){return[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]}
async function rasterText(a){
  const k=3,lines=a.text.split('\n'),fam=FONTS[a.font||'Helvetica'],px=a.s*k,font=(a.i?'italic ':'')+(a.b?'bold ':'')+px+'px '+fam;
  const m=document.createElement('canvas').getContext('2d');m.font=font;
  const ws=lines.map(l=>m.measureText(l).width),mw=Math.max(...ws,1),lh=px*1.2,W=Math.ceil(mw)+4,H=Math.ceil(lh*lines.length)+4;
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.font=font;x.fillStyle=a.c;x.textBaseline='top';
  lines.forEach((l,i)=>{const dx=a.al==='c'?(mw-ws[i])/2:a.al==='r'?mw-ws[i]:0;x.fillText(l,2+dx,2+i*lh+(lh-px)/2*.9);
    if(a.u)x.fillRect(2+dx,2+i*lh+lh*.88,ws[i],Math.max(1,px/16))});
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));
  return{bytes:new Uint8Array(await blob.arrayBuffer()),w:W/k,h:H/k};
}
async function drawAnn(doc,page,a,uh,C){
  const{rgb}=PDFLib,col=hexRgb(a.c),op=a.op==null?1:a.op;
  if(a.t==='text'){
    const s=a.s,lines=a.text.split('\n'),bw=a.box?(a.bw||2):0,padX=a.box?8:0,padY=a.box?3:0;
    let font=C.fonts[stdFontName(a)];
    if(!font)font=C.fonts[stdFontName(a)]=await doc.embedFont(stdFontName(a));
    let ok=true,ws=[];
    try{ws=lines.map(l=>font.widthOfTextAtSize(l,s))}catch(e){ok=false}
    let mw,boxX=a.x,boxY=a.y;
    if(ok)mw=Math.max(...ws,1);
    else{const r=await rasterText(a);mw=r.w-4/3;
      if(a.bg)page.drawRectangle({x:a.x,y:uh-a.y-r.h,width:r.w,height:r.h,color:hexRgb(a.bg)});
      const im=await doc.embedPng(r.bytes);page.drawImage(im,{x:a.x+bw+padX,y:uh-(a.y+bw+padY)-r.h,width:r.w,height:r.h,opacity:op});
      if(a.box)page.drawRectangle({x:a.x+bw/2,y:uh-a.y-(r.h+2*bw+2*padY)+bw/2,width:r.w+2*bw+2*padX-bw,height:r.h+2*bw+2*padY-bw,borderColor:col,borderWidth:bw,opacity:0,borderOpacity:op});
      return}
    const bh=lines.length*s*1.2,fullW=mw+2*bw+2*padX,fullH=bh+2*bw+2*padY;
    if(a.bg&&a.bg!=='transparent')page.drawRectangle({x:boxX,y:uh-boxY-fullH,width:fullW,height:fullH,color:hexRgb(a.bg),opacity:op});
    if(a.box)page.drawRectangle({x:boxX+bw/2,y:uh-boxY-fullH+bw/2,width:fullW-bw,height:fullH-bw,borderColor:col,borderWidth:bw,opacity:0,borderOpacity:op});
    lines.forEach((l,i)=>{
      const dx=a.al==='c'?(mw-ws[i])/2:a.al==='r'?mw-ws[i]:0,x=boxX+bw+padX+dx,base=boxY+bw+padY+i*s*1.2+s*.94,y=uh-base;
      if(l)page.drawText(l,{x,y,size:s,font,color:col,opacity:op});
      if(a.u&&l)page.drawLine({start:{x,y:y-s*.12},end:{x:x+ws[i],y:y-s*.12},thickness:Math.max(.5,s/18),color:col,opacity:op});
    });
    return;
  }
  if(a.t==='ink'){
    const d=smoothPath(a.pts);
    page.drawSvgPath(d,{x:0,y:uh,borderColor:col,borderWidth:a.w,borderOpacity:op,borderLineCap:PDFLib.LineCapStyle.Round,...(a.hl?{blendMode:PDFLib.BlendMode.Multiply}:{})});return;
  }
  if(a.t==='white'){page.drawRectangle({x:a.x,y:uh-a.y-a.h,width:a.w,height:a.h,color:rgb(1,1,1),opacity:a.op==null?1:a.op});return}
  if(a.t==='rect'){page.drawRectangle({x:a.x,y:uh-a.y-a.h,width:a.w,height:a.h,borderColor:col,borderWidth:a.lw,borderOpacity:Math.max(op,.3),...(a.f?{color:hexRgb(a.f),opacity:op}:{opacity:0})});return}
  if(a.t==='ell'){page.drawEllipse({x:a.x+a.w/2,y:uh-a.y-a.h/2,xScale:a.w/2,yScale:a.h/2,borderColor:col,borderWidth:a.lw,borderOpacity:Math.max(op,.3),...(a.f?{color:hexRgb(a.f),opacity:op}:{opacity:0})});return}
  if(a.t==='line'||a.t==='arrow'){
    page.drawLine({start:{x:a.x1,y:uh-a.y1},end:{x:a.x2,y:uh-a.y2},thickness:a.lw,color:col,opacity:op,lineCap:PDFLib.LineCapStyle.Round});
    if(a.t==='arrow'){const h=arrowHead(a.x1,a.y1,a.x2,a.y2,a.lw);page.drawSvgPath('M'+h.map(p=>p.join(' ')).join('L')+'Z',{x:0,y:uh,color:col,opacity:op})}
    return;
  }
  if(a.t==='img'){
    const im=S.images[a.img];let e=C.imgs[a.img];
    if(!e)e=C.imgs[a.img]=im.type==='image/png'?await doc.embedPng(im.bytes):await doc.embedJpg(im.bytes);
    page.drawImage(e,{x:a.x,y:uh-a.y-a.h,width:a.w,height:a.h,opacity:a.op==null?1:a.op});
  }
}
/* build the edited document (one output page per kept page, before N-up) */
async function buildEdited(list,opts,prog){
  const{PDFDocument,pushGraphicsState,popGraphicsState,concatTransformationMatrix,degrees,StandardFonts,rgb}=PDFLib;
  const out=await PDFDocument.create(),C={fonts:{},imgs:{}},libs={},slots=new Array(list.length);
  for(const pg of list)if(pg.src!==null&&!libs[pg.src])libs[pg.src]=await PDFDocument.load(S.src[pg.src].bytes,{ignoreEncryption:true,updateMetadata:false});
  // copy per source; repeated pages go into extra batches so each copy is independent
  const batches=[];
  list.forEach((pg,k)=>{if(pg.src===null)return;let b=0;while(batches[b]&&batches[b][pg.src]&&batches[b][pg.src].some(e=>e.idx===pg.idx))b++;
    (batches[b]=batches[b]||{});(batches[b][pg.src]=batches[b][pg.src]||[]).push({k,idx:pg.idx})});
  let done=0;
  for(const b of batches){for(const si in b){const cp=await out.copyPages(libs[si],b[si].map(e=>e.idx));cp.forEach((p,j)=>slots[b[si][j].k]=p);done+=cp.length;prog(.05+.3*done/list.length,'Copying pages');await tick()}}
  const q=out.context;
  for(let k=0;k<list.length;k++){
    const pg=list[k],g=pg.geo;let P=slots[k];
    if(pg.src===null){P=out.addPage([g.uw,g.uh])}
    else{
      out.addPage(P);
      P.setRotation(degrees(norm(g.N+pg.rot)));
    }
    const N=pg.src===null?0:g.N,v=g.view,rw=v[2]-v[0],rh=v[3]-v[1],m=rawMap(N,rw,rh,v[0],v[1]);
    if(pg.crop){
      const c=pg.crop,a=applyM(m,c.x,g.uh-c.y),b=applyM(m,c.x+c.w,g.uh-c.y-c.h);
      const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),w=Math.abs(a[0]-b[0]),h=Math.abs(a[1]-b[1]);
      if(pg.src===null)P.setMediaBox(x,y,w,h);
      P.setCropBox(x,y,w,h);
    }
    const extras=[];
    if(opts.numbers)extras.push('num');if(opts.wm)extras.push('wm');
    if(pg.ann.length||extras.length){
      try{P.node.normalize();const s0=q.register(q.stream('q')),s1=q.register(q.stream('Q'));P.node.wrapContentStreams(s0,s1)}catch(e){}
      P.pushOperators(pushGraphicsState(),concatTransformationMatrix(m[0],m[1],m[2],m[3],m[4],m[5]));
      for(const a of pg.ann){try{await drawAnn(out,P,a,g.uh,C)}catch(e){console.warn('annotation skipped',e)}}
      const cr=cropRect(pg);
      if(opts.wm){
        const f=C.fonts.wm||(C.fonts.wm=await out.embedFont(StandardFonts.HelveticaBold));let sz=Math.min(cr.w,cr.h)/Math.max(6,opts.wm.length)*1.6;sz=clamp(sz,18,110);
        let w=0;try{w=f.widthOfTextAtSize(opts.wm,sz)}catch(e){}
        const cx=cr.x+cr.w/2,cy=g.uh-(cr.y+cr.h/2),t=Math.PI/4;
        if(w)P.drawText(opts.wm,{x:cx-Math.cos(t)*w/2+Math.sin(t)*sz*.3,y:cy-Math.sin(t)*w/2-Math.cos(t)*sz*.3,size:sz,font:f,color:rgb(.5,.5,.5),opacity:opts.wmop,rotate:degrees(45)});
      }
      if(opts.numbers){
        const f=C.fonts.num||(C.fonts.num=await out.embedFont(StandardFonts.Helvetica)),t=(k+1)+' / '+list.length,w=f.widthOfTextAtSize(t,10);
        const x=opts.npos==='bl'?cr.x+24:opts.npos==='br'?cr.x+cr.w-24-w:cr.x+cr.w/2-w/2;
        P.drawText(t,{x,y:g.uh-(cr.y+cr.h)+16,size:10,font:f,color:rgb(.25,.25,.25)});
      }
      P.pushOperators(popGraphicsState());
    }
    if(k%25===24){prog(.35+.4*k/list.length,'Drawing page '+(k+1));await tick()}
  }
  return out;
}
async function nUp(bytes,n,margin,border,prog){
  const{PDFDocument,rgb}=PDFLib,L=await PDFDocument.load(bytes,{updateMetadata:false}),B=await PDFDocument.create();
  const eps=await embedShared(B,L,L.getPageIndices()),W=n===2?A4H:A4W,H=n===2?A4W:A4H,cols=2,rows=n===2?1:2,m=margin*2.83465,cw=(W-2*m-(cols-1)*m)/cols,ch=(H-2*m-(rows-1)*m)/rows;let sheet=null;
  eps.forEach((ep,i)=>{
    const pos=i%n;if(pos===0)sheet=B.addPage([W,H]);
    const rot=norm(L.getPage(i).getRotation().angle),[dw,dh]=rotDim(ep.width,ep.height,rot),col=pos%cols,row=Math.floor(pos/cols),x0=m+col*(cw+m),yBot=H-m-row*(ch+m)-ch;
    const s=Math.min(cw/dw,ch/dh),left=x0+(cw-dw*s)/2,bottom=yBot+(ch-dh*s)/2;let x=left,y=bottom;
    if(rot===90)y=bottom+ep.width*s;if(rot===180){x=left+ep.width*s;y=bottom+ep.height*s}if(rot===270)x=left+ep.height*s;
    placeForm(sheet,ep,x,y,s,rot,i);
    if(border)sheet.drawRectangle({x:left,y:bottom,width:dw*s,height:dh*s,borderColor:rgb(.45,.45,.45),borderWidth:.6});
  });
  prog(.9,'Saving');return B.save({useObjectStreams:true});
}
// copied from js/tools/base.js so the editor page stays standalone
async function embedShared(B,L,idx){
  const{PDFName,PDFArray,PDFRawStream,PDFNumber}=PDFLib,ctx=B.context,copied=await B.copyPages(L,idx),out=[];
  for(let k=0;k<copied.length;k++){
    const pg=copied[k],src=L.getPage(idx[k]),bb=src.getCropBox?src.getCropBox():src.getMediaBox(),node=pg.node;
    let res=node.get(PDFName.of('Resources'));if(!res)res=ctx.obj({});
    let cont=node.get(PDFName.of('Contents')),ref=null,st=cont;
    if(cont instanceof PDFLib.PDFRef){ref=cont;st=ctx.lookup(cont)}
    if(st instanceof PDFArray){
      const parts=[];for(let i=0;i<st.size();i++){const o=ctx.lookup(st.get(i));if(o&&o.getContents){let b=o instanceof PDFRawStream?PDFLib.decodePDFRawStream(o).decode():o.getContents();parts.push(b,new Uint8Array([10]))}}
      let n=0;parts.forEach(b=>n+=b.length);const all=new Uint8Array(n);let o=0;parts.forEach(b=>{all.set(b,o);o+=b.length});
      st=ctx.flateStream(all);ref=null;
    }
    if(!st){st=ctx.flateStream(new Uint8Array(0));ref=null}
    const d=st.dict;
    d.set(PDFName.of('Type'),PDFName.of('XObject'));d.set(PDFName.of('Subtype'),PDFName.of('Form'));d.set(PDFName.of('FormType'),PDFNumber.of(1));
    d.set(PDFName.of('BBox'),ctx.obj([bb.x,bb.y,bb.x+bb.width,bb.y+bb.height]));d.set(PDFName.of('Resources'),res);
    if(!ref)ref=ctx.register(st);
    ctx.delete(pg.ref);
    out.push({ref,width:bb.width,height:bb.height,x:bb.x,y:bb.y});
  }
  return out;
}
function placeForm(sheet,ep,x,y,s,rotDeg,tag){
  const{pushGraphicsState,popGraphicsState,concatTransformationMatrix,drawObject}=PDFLib,t=-rotDeg*Math.PI/180,co=Math.cos(t)*s,si=Math.sin(t)*s;
  const name=sheet.node.newXObject('Fm'+tag,ep.ref);
  sheet.pushOperators(pushGraphicsState(),concatTransformationMatrix(co,si,-si,co,x,y),concatTransformationMatrix(1,0,0,1,-ep.x,-ep.y),drawObject(name),popGraphicsState());
}
async function doExport(opts){
  endEdit();
  const list=opts.only?S.pages.filter(p=>S.checked.has(p.id)):S.pages.slice();
  if(!list.length){toast('No pages to export');return}
  busy(true,'Preparing\u2026',.02);const prog=(p,m)=>busy(true,m,p);
  try{
    const doc=await buildEdited(list,opts,prog);prog(.8,'Saving');await tick();
    let bytes=await doc.save({useObjectStreams:true});
    if(opts.n>1){prog(.82,'Laying out sheets');bytes=await nUp(bytes,opts.n,opts.margin,opts.border,prog)}
    const nm=((S.name||'document').replace(/[\\/:*?"<>|]+/g,'_')||'document')+(opts.only?'_selected':'_edited')+(opts.n>1?'_'+opts.n+'up':'')+'.pdf';
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download=nm;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    S.dirty=false;toast('Saved '+nm+' ('+(bytes.length/1048576).toFixed(bytes.length>1e7?0:1)+' MB)',4500);
  }catch(e){console.error(e);toast('Export failed: '+(e&&e.message||e),7000)}
  busy(false);
}
function exportDialog(onlyChecked){
  if(!S.pages.length)return;endEdit();
  const nChk=S.checked.size,l=S.lay;
  openModal('<div class="dlg"><h2>Download PDF</h2>'+
   (nChk?'<div class="row"><label>Only the '+nChk+' ticked page'+(nChk>1?'s':'')+'</label><input type="checkbox" id="xOnly" '+(onlyChecked?'checked':'')+'></div>':'')+
   '<div class="row"><label>Pages per sheet</label><select id="xN"><option value="1">1 (normal)</option><option value="2">2-up</option><option value="4">4-up</option></select></div>'+
   '<div class="row"><label>Sheet margin (mm)</label><input type="number" id="xM" min="0" max="30" value="'+l.margin+'" style="width:80px"></div>'+
   '<div class="row"><label>Border around pages (N-up)</label><input type="checkbox" id="xB" '+(l.border?'checked':'')+'></div>'+
   '<div class="row"><label>Add page numbers</label><span><select id="xP"><option value="bc">Bottom centre</option><option value="br">Bottom right</option><option value="bl">Bottom left</option></select> <input type="checkbox" id="xNum" '+(l.numbers?'checked':'')+'></span></div>'+
   '<div class="row"><label>Watermark text</label><input type="text" id="xW" placeholder="e.g. CONFIDENTIAL" value="'+esc(l.wm)+'" style="width:180px"></div>'+
   '<p style="color:var(--mu);font-size:.85rem;margin:10px 0 0">Everything is processed on this device. Large files may take a little while.</p>'+
   '<div class="acts"><button id="xCancel">Cancel</button><button class="pri" id="xGo">Download</button></div></div>');
  $('#xN').value=String(l.n);$('#xP').value=l.npos;
  $('#xCancel').onclick=closeModal;
  $('#xGo').onclick=()=>{
    Object.assign(l,{n:+$('#xN').value,margin:clamp(+$('#xM').value||0,0,30),border:$('#xB').checked,numbers:$('#xNum').checked,npos:$('#xP').value,wm:$('#xW').value.trim()});
    const only=!!($('#xOnly')&&$('#xOnly').checked);closeModal();
    doExport({n:l.n,margin:l.margin,border:l.border,numbers:l.numbers,npos:l.npos,wm:l.wm,wmop:l.wmop,only});
  };
}
