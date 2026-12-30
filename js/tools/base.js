/* ---------- geometry helpers (displayed frame <-> raw page frame) ---------- */
const norm=d=>((d%360)+360)%360;
function rotPt(x,y,w,h,d){d=norm(d);return d===90?[h-y,x]:d===180?[w-x,h-y]:d===270?[y,w-x]:[x,y]}
function rotDim(w,h,d){d=norm(d);return d===90||d===270?[h,w]:[w,h]}
function pageDisp(page){const mb=page.getMediaBox(),r=norm(page.getRotation().angle),[dw,dh]=rotDim(mb.width,mb.height,r);return{mb,r,dw,dh}}
// displayed point (top-left origin) -> raw PDF coords
function dispToRaw(pg,x,y){const{mb,r,dw,dh}=pg,p=rotPt(x,y,dw,dh,-r);return[mb.x+p[0],mb.y+mb.height-p[1]]}
function drawDisp(page,text,font,size,x,y,extraDeg,opt){
  const g=pageDisp(page),o=dispToRaw(g,x,y);
  page.drawText(text,Object.assign({x:o[0],y:o[1],size,font,rotate:PDFLib.degrees(-g.r+(extraDeg||0))},opt));
}
const hex2rgb=h=>{const n=parseInt(h.replace('#',''),16);return PDFLib.rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255)};
const PDF_T='application/pdf';
const outPdf=(name,data)=>({name,data,type:PDF_T});

/* ---------- registry ---------- */
function T(id,name,cat,desc,icon,cfg){TOOLS.push(Object.assign({id,name,cat,desc,icon},cfg))}
const PAGES_OPT=(label,hint,req)=>({k:'pages',label,type:'text',def:'',hint:hint||'Example: 1-3,5,8-  (leave empty for all)',req});


/* ---------- size-safe helpers ---------- */
// Copy pages ONCE (shared fonts/images stay shared) and turn each into a Form XObject without
// re-encoding anything. pdf-lib's embedPdf duplicates resources per page and balloons the file.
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
    ctx.delete(pg.ref); // drop the orphan page object, keep its shared content
    out.push({ref,width:bb.width,height:bb.height,x:bb.x,y:bb.y});
  }
  return out;
}
function placeForm(sheet,ep,x,y,s,rotDeg,tag){
  const{pushGraphicsState,popGraphicsState,concatTransformationMatrix,drawObject}=PDFLib,t=-rotDeg*Math.PI/180,co=Math.cos(t)*s,si=Math.sin(t)*s;
  const name=sheet.node.newXObject('Fm'+tag,ep.ref);
  sheet.pushOperators(pushGraphicsState(),concatTransformationMatrix(co,si,-si,co,x,y),concatTransformationMatrix(1,0,0,1,-ep.x,-ep.y),drawObject(name),popGraphicsState());
}
