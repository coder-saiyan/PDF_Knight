/* ---- compress ---- */
async function shrinkPdf(c,doc,dpi,q,span){
  const out=await PDFLib.PDFDocument.create(),n=doc.numPages;
  for(let i=1;i<=n;i++){
    c.check();c.progress(span[0]+(span[1]-span[0])*(i-1)/n,'Optimizing page '+i+' of '+n);
    const p=await doc.getPage(i),v1=p.getViewport({scale:1});
    const cv=await renderCanvas(doc,i,dpi/72),jpg=await toBlob(cv,'image/jpeg',q);cv.width=cv.height=1;
    const img=await out.embedJpg(await jpg.arrayBuffer()),pg=out.addPage([v1.width,v1.height]);
    pg.drawImage(img,{x:0,y:0,width:v1.width,height:v1.height});
  }
  return out.save();
}


/* Smart mode: keep text and vectors, only re-encode the big embedded pictures (fast). */
async function inflate(u8){const ds=new DecompressionStream('deflate'),w=ds.writable.getWriter();w.write(u8);w.close();return new Uint8Array(await new Response(ds.readable).arrayBuffer())}
function unPredict(d,w,comps,pred){ // PNG predictors (10-15), 8 bit
  const bpp=comps,row=w*comps,out=new Uint8Array(Math.floor(d.length/(row+1))*row);let prev=new Uint8Array(row);
  for(let y=0,o=0,i=0;i+row<d.length;y++,i+=row+1){
    const f=d[i],cur=out.subarray(o,o+row);
    for(let x=0;x<row;x++){const a=x>=bpp?cur[x-bpp]:0,b=prev[x],c=x>=bpp?prev[x-bpp]:0,v=d[i+1+x];
      cur[x]=f===0?v:f===1?v+a:f===2?v+b:f===3?v+((a+b)>>1):(()=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return v+(pa<=pb&&pa<=pc?a:pb<=pc?b:c)})();}
    prev=cur;o+=row}
  return out}
async function smartShrink(c,bytes,cap,q,span){
  const P=PDFLib,d=await loadLib(bytes),ctx=d.context,N=n=>P.PDFName.of(n),imgs=[];
  for(const [ref,o] of ctx.enumerateIndirectObjects()){
    if(!(o instanceof P.PDFRawStream))continue;const dc=o.dict;
    if(dc.get(N('Subtype'))!==N('Image')||dc.get(N('ImageMask'))===P.PDFBool.True||dc.get(N('Decode')))continue;
    imgs.push([ref,o])}
  let done=0;
  for(const [ref,o] of imgs){
    c.check();c.progress(span[0]+(span[1]-span[0])*done++/imgs.length,'Shrinking picture '+done+' of '+imgs.length);if(done%4===0)await tick();
    try{
      const dc=o.dict,W=dc.lookup(N('Width')).asNumber(),H=dc.lookup(N('Height')).asNumber();
      if(W*H<90000)continue;
      let f=dc.lookup(N('Filter')),cs=dc.lookup(N('ColorSpace'));
      if(f instanceof P.PDFArray){if(f.size()!==1)continue;f=f.lookup(0)}
      const csn=cs instanceof P.PDFName?cs.decodeText():cs instanceof P.PDFArray?(cs.lookup(0).decodeText==='x'?'':cs.lookup(0).decodeText()):'';
      let comps=csn==='DeviceRGB'?3:csn==='DeviceGray'?1:0;
      if(csn==='ICCBased'){const ic=cs.lookup(1);comps=ic&&ic.dict?ic.dict.lookup(N('N')).asNumber():0}
      if(comps!==1&&comps!==3)continue;
      let bmp,raw=o.contents;
      if(f===N('DCTDecode')){bmp=await createImageBitmap(new Blob([raw],{type:'image/jpeg'}))}
      else if(f===N('FlateDecode')){
        const bpc=dc.lookup(N('BitsPerComponent'));if(!bpc||bpc.asNumber()!==8)continue;
        let px=await inflate(raw);const dp=dc.lookup(N('DecodeParms'));
        const dpd=dp instanceof P.PDFArray?dp.lookup(0):dp;const pr=dpd&&dpd.lookup?dpd.lookup(N('Predictor')):null;
        if(pr&&pr.asNumber()>=10)px=unPredict(px,W,comps,pr.asNumber());else if(pr&&pr.asNumber()>1)continue;
        if(px.length<W*H*comps)continue;
        const rgba=new Uint8ClampedArray(W*H*4);
        for(let i=0,j=0,k=0;i<W*H;i++){if(comps===3){rgba[j++]=px[k++];rgba[j++]=px[k++];rgba[j++]=px[k++]}else{const g=px[k++];rgba[j++]=g;rgba[j++]=g;rgba[j++]=g}rgba[j++]=255}
        bmp=await createImageBitmap(new ImageData(rgba,W,H));
      }else continue;
      const k=Math.min(1,cap/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k)),cv=document.createElement('canvas');cv.width=w;cv.height=h;
      const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.imageSmoothingQuality='high';x.drawImage(bmp,0,0,w,h);bmp.close&&bmp.close();
      const nb=new Uint8Array(await (await toBlob(cv,'image/jpeg',q)).arrayBuffer());cv.width=cv.height=1;
      if(nb.length>raw.length*.85)continue;
      const nd=ctx.obj({Type:'XObject',Subtype:'Image',Width:w,Height:h,ColorSpace:comps===1&&f===N('FlateDecode')?'DeviceRGB':'DeviceRGB',BitsPerComponent:8,Filter:'DCTDecode',Length:nb.length});
      const sm=dc.get(N('SMask'));if(sm)nd.set(N('SMask'),sm);
      const mk=dc.get(N('Mask'));if(mk)nd.set(N('Mask'),mk);
      ctx.assign(ref,P.PDFRawStream.of(nd,nb));
    }catch(e){/* leave this picture untouched */}
  }
  return d.save({useObjectStreams:true});
}

T('compress','Compress PDF','Optimize','Reduce file size: safe re-pack, image shrink, or hit a target size.',
 '<rect class="a" x="7" y="4" width="18" height="24" rx="2"/><path class="b" d="M16 9v6M13 12l3 3 3-3"/>',
 {accept:'pdf',multi:false,min:1,btn:'Compress',
  opts:[{k:'method',label:'Method',type:'select',def:'smart',choices:[['smart','Smart: keep text sharp, shrink pictures (fast, recommended)'],['structure','Optimize structure (keeps text, small gain)'],['images','Flatten pages to pictures (strongest, slow, text becomes image)']]},
   {k:'level',label:'Quality',type:'select',def:'med',choices:[['high','High (150 dpi)'],['med','Medium (110 dpi)'],['low','Low (72 dpi)']],show:o=>o.method!=='structure'},
   {k:'target',label:'Target size (MB, 0 = off)',type:'number',def:0,min:0,max:200,step:.1,hint:'Automatically searches for the best quality under this size.',show:o=>o.method!=='structure'}],
  async run(c){
    const f=c.files[0],bytes=await c.read(f),orig=bytes.length;let best;
    if(c.opts.method==='structure'){
      const d=await loadLib(bytes);c.progress(.5,'Re-packing');best=await d.save({useObjectStreams:true});
    }else if(c.opts.method==='smart'){
      const lv={high:[2400,.8],med:[1700,.65],low:[1100,.5]},tgt=(+c.opts.target||0)*1048576;
      if(!tgt)best=await smartShrink(c,bytes,lv[c.opts.level][0],lv[c.opts.level][1],[0,.95]);
      else{
        const order=['high','med','low'].slice(['high','med','low'].indexOf(c.opts.level));let i=0;
        for(const k of order){const b=await smartShrink(c,bytes,lv[k][0],lv[k][1],[i/order.length*.95,(i+1)/order.length*.95]);i++;if(!best||b.length<best.length)best=b;if(b.length<=tgt)break}
        if(best.length>tgt)c.note='Could not reach the target while keeping the text sharp. Try "Flatten pages to pictures" for a smaller file.';
      }
    }else{
      const doc=await openPdfjs(bytes),lv={high:[150,.8],med:[110,.65],low:[72,.5]}[c.opts.level],tgt=(+c.opts.target||0)*1048576;
      if(!tgt)best=await shrinkPdf(c,doc,lv[0],lv[1],[0,.98]);
      else{
        let dpi=150,smallest=null;
        for(let att=0;att<3&&!best;att++){
          let lo=.2,hi=.9,found=null;
          for(let it=0;it<4;it++){
            const mid=(lo+hi)/2,b=await shrinkPdf(c,doc,dpi,mid,[(att*4+it)/12,(att*4+it+1)/12]);
            if(!smallest||b.length<smallest.length)smallest=b;
            if(b.length<=tgt){found=b;lo=mid}else hi=mid;
          }
          if(found)best=found;else dpi=Math.max(40,dpi*.7);
        }
        if(!best){best=smallest;c.note='Could not reach the target; this is the smallest result found.'}
      }
    }
    if(best.length>=orig){c.note='This PDF is already well optimized, so the original was kept unchanged.';best=bytes}
    return[outPdf(baseName(f.name)+'_compressed.pdf',best)];
  }});

/* ---- convert ---- */

