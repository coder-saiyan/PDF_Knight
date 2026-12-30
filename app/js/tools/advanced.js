/* ===== Advanced tools: compare, redact, flatten, metadata, blank pages, booklet, scan ===== */
const jpegPdf=async(canvases,sizes,q)=>{ // canvases -> PDF, sizes = [[w,h] in pt]
  const out=await PDFLib.PDFDocument.create();
  for(let i=0;i<canvases.length;i++){const b=await toBlob(canvases[i],'image/jpeg',q||.85),im=await out.embedJpg(await b.arrayBuffer()),p=out.addPage(sizes[i]);p.drawImage(im,{x:0,y:0,width:sizes[i][0],height:sizes[i][1]})}
  return out.save();
};
T('compare','Compare PDFs','Advanced','Highlight what changed between two versions of a document.',
 '<rect class="a" x="4" y="7" width="11" height="18" rx="2"/><rect class="b" x="17" y="7" width="11" height="18" rx="2"/><path d="M9 13h2M21 13h2M9 17h2M21 19h2"/>',
 {accept:'pdf',multi:true,min:2,max:2,btn:'Compare',hint:'Add exactly two PDFs: the original first, the new version second.',
  opts:[{k:'sens',label:'Sensitivity',type:'select',def:'48',choices:[['90','Low (ignore tiny changes)'],['48','Normal'],['24','High']]},{k:'only',label:'Only keep pages that differ',type:'check',def:false}],
  async run(c){
    if(c.files.length!==2)throw new Error('Please add exactly two PDFs.');
    const A=await openPdfjs(await c.read(c.files[0])),B=await openPdfjs(await c.read(c.files[1])),n=Math.max(A.numPages,B.numPages),th=+c.opts.sens,cvs=[],sizes=[],changed=[],textChanged=[];
    for(let i=1;i<=n;i++){
      c.check();c.progress((i-1)/n,'Comparing page '+i);
      const ca=i<=A.numPages?await renderCanvas(A,i,1.2):null,cb=i<=B.numPages?await renderCanvas(B,i,1.2):null,base=ca||cb;
      const W=base.width,H=base.height,out=document.createElement('canvas');out.width=W;out.height=H;const x=out.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);
      const tb=document.createElement('canvas');tb.width=W;tb.height=H;const xb=tb.getContext('2d');xb.fillStyle='#fff';xb.fillRect(0,0,W,H);if(cb)xb.drawImage(cb,0,0,W,H);
      const xa=document.createElement('canvas');xa.width=W;xa.height=H;const xaa=xa.getContext('2d');xaa.fillStyle='#fff';xaa.fillRect(0,0,W,H);if(ca)xaa.drawImage(ca,0,0,W,H);
      const da=xaa.getImageData(0,0,W,H),db=xb.getImageData(0,0,W,H),o=x.createImageData(W,H);let diff=0;
      for(let p=0;p<da.data.length;p+=4){
        const g=(da.data[p]+da.data[p+1]+da.data[p+2])/3,d=Math.abs(da.data[p]-db.data[p])+Math.abs(da.data[p+1]-db.data[p+1])+Math.abs(da.data[p+2]-db.data[p+2]);
        if(d>th){diff++;const gb=(db.data[p]+db.data[p+1]+db.data[p+2])/3;
          if(gb<g){o.data[p]=20;o.data[p+1]=170;o.data[p+2]=90}else{o.data[p]=230;o.data[p+1]=40;o.data[p+2]=60} // green = added, red = removed
          o.data[p+3]=255}
        else{const lit=255-(255-g)*.35;o.data[p]=o.data[p+1]=o.data[p+2]=lit;o.data[p+3]=255}
      }
      x.putImageData(o,0,0);
      if(diff/(W*H)>.0004)changed.push(i);
      try{const ta=(await pageLines(A,Math.min(i,A.numPages))).lines.map(l=>l.text).join('\n'),tbb=(await pageLines(B,Math.min(i,B.numPages))).lines.map(l=>l.text).join('\n');if(i>A.numPages||i>B.numPages||ta!==tbb)textChanged.push(i)}catch(e){}
      cvs.push({cv:out,i});sizes.push([W/1.2*.75*1.2/1.2*1.0,H/1.2*.75]);
      ca&&(ca.width=ca.height=1);cb&&(cb.width=cb.height=1);xa.width=xa.height=tb.width=tb.height=1;
    }
    let keep=cvs;if(c.opts.only)keep=cvs.filter(v=>changed.includes(v.i));
    c.note=changed.length?'Pages with visual changes: '+changed.join(', ')+'. Red = in the first file only, green = in the second file only.'+(textChanged.length?' Text differs on pages: '+textChanged.join(', ')+'.':''):'No visual differences found.';
    if(!keep.length)return[];
    return[outPdf('comparison.pdf',await jpegPdf(keep.map(v=>v.cv),keep.map(v=>sizes[v.i-1]),.85))];
  }});

const MEAS=document.createElement('canvas');
const REDACT_PATTERNS={
  email:['Email addresses',/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi],
  phone:['Phone numbers',/(?:\+?\d{1,3}[\s-]?)?(?:\(\d{2,4}\)[\s-]?)?\d{3,5}[\s-]?\d{3,5}(?:[\s-]?\d{2,4})?/g],
  aadhaar:['Aadhaar-style (12 digits)',/\b\d{4}\s?\d{4}\s?\d{4}\b/g],
  pan:['PAN card numbers',/\b[A-Z]{5}\d{4}[A-Z]\b/g],
  ssn:['US SSN-style',/\b\d{3}-\d{2}-\d{4}\b/g],
  card:['Card numbers (13-16 digits)',/\b(?:\d[ -]?){13,16}\b/g]};
T('redact','Redact PDF','Security','Black out emails, ID numbers or any words, permanently.',
 '<rect class="a" x="7" y="4" width="18" height="24" rx="2"/><rect class="b" x="11" y="13" width="10" height="5" fill="currentColor"/>',
 {accept:'pdf',multi:false,min:1,btn:'Redact',hint:'Redacted pages are flattened to pictures, so the hidden text is truly gone. Only text-based PDFs can be searched.',
  opts:[...Object.entries(REDACT_PATTERNS).map(([k,v])=>({k:'p_'+k,label:v[0],type:'check',def:k==='email'})),
   {k:'words',label:'Words or phrases (comma separated)',type:'text',def:''},{k:'rx',label:'Custom regular expression',type:'text',def:'',hint:'Advanced. Example: INV-\\d{6}'},{k:'dpi',label:'Quality of redacted pages',type:'select',def:'150',choices:[['110','Small (110 dpi)'],['150','Balanced (150 dpi)'],['200','Sharp (200 dpi)']]}],
  async run(c){
    const o=c.opts,pats=[];
    Object.entries(REDACT_PATTERNS).forEach(([k,v])=>{if(o['p_'+k])pats.push([v[0],v[1]])});
    (o.words||'').split(',').map(s=>s.trim()).filter(Boolean).forEach(w=>pats.push(['"'+w+'"',new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi')]));
    if(o.rx){try{pats.push(['custom pattern',new RegExp(o.rx,'g')])}catch(e){throw new Error('The regular expression is not valid.')}}
    if(!pats.length)throw new Error('Choose at least one thing to redact.');
    const f=c.files[0],bytes=await c.read(f),doc=await openPdfjs(bytes),src=await loadLib(bytes),out=await PDFLib.PDFDocument.create(),counts={};let pagesHit=0;const sc=+o.dpi/72;
    for(let i=1;i<=doc.numPages;i++){
      c.check();c.progress((i-1)/doc.numPages,'Scanning page '+i);
      const p=await doc.getPage(i),vp=p.getViewport({scale:1}),tc=await p.getTextContent(),rects=[];
      const items=tc.items.filter(it=>it.str&&it.str.length);
      // group into lines, keep per-char ownership
      const lines=[];items.forEach(it=>{const y=vp.height-it.transform[5],L=lines.find(l=>Math.abs(l.y-y)<3);const e={it,x:it.transform[4],y,size:Math.hypot(it.transform[2],it.transform[3])||10};if(L)L.e.push(e);else lines.push({y,e:[e]})});
      lines.forEach(L=>{
        L.e.sort((a,b)=>a.x-b.x);let s='';const owners=[];
        L.e.forEach((e,k)=>{if(k&&e.x-(L.e[k-1].x+L.e[k-1].it.width)>e.size*.18){s+=' ';owners.push(null)}for(let j=0;j<e.it.str.length;j++){s+=e.it.str[j];owners.push([e,j])}});
        pats.forEach(([name,re])=>{re.lastIndex=0;let m;while((m=re.exec(s))){
          if(!m[0].trim()){re.lastIndex++;continue}
          if(name==='Phone numbers'&&m[0].replace(/\D/g,'').length<8){continue}
          counts[name]=(counts[name]||0)+1;
          const touched=new Map();for(let q=m.index;q<m.index+m[0].length;q++){const ow=owners[q];if(ow){const t=touched.get(ow[0])||[ow[1],ow[1]];t[0]=Math.min(t[0],ow[1]);t[1]=Math.max(t[1],ow[1]);touched.set(ow[0],t)}}
          touched.forEach((r,e)=>{const str=e.it.str,mc=MEAS.getContext('2d');mc.font='100px Arial,Helvetica,sans-serif';const tw=mc.measureText(str).width||1,a=mc.measureText(str.slice(0,r[0])).width/tw,b=mc.measureText(str.slice(0,r[1]+1)).width/tw,x0=e.x+e.it.width*a,x1=e.x+e.it.width*b;rects.push([x0-2.5,e.y-e.size*.95,x1-x0+5,e.size*1.25])});
          if(m[0].length===0)re.lastIndex++;
        }});
      });
      if(rects.length){
        pagesHit++;const cv=await renderCanvas(doc,i,sc),x=cv.getContext('2d');x.fillStyle='#000';rects.forEach(r=>x.fillRect(r[0]*sc,r[1]*sc,r[2]*sc,r[3]*sc));
        const jb=await toBlob(cv,'image/jpeg',.88),im=await out.embedJpg(await jb.arrayBuffer()),pg=out.addPage([vp.width,vp.height]);pg.drawImage(im,{x:0,y:0,width:vp.width,height:vp.height});cv.width=cv.height=1;
      }else{(await out.copyPages(src,[i-1])).forEach(pg=>out.addPage(pg))}
    }
    ['Title','Author','Subject','Keywords','Creator','Producer'].forEach(k=>out['set'+k](k==='Keywords'?[]:''));
    const total=Object.values(counts).reduce((a,b)=>a+b,0);
    c.note=total?total+' item(s) redacted on '+pagesHit+' page(s): '+Object.entries(counts).map(([k,v])=>k+' ('+v+')').join(', ')+'. Metadata was cleared too.':'Nothing matched, so no page was changed.';
    return[outPdf(baseName(f.name)+'_redacted.pdf',await out.save())];
  }});

T('flatten','Flatten PDF forms','Advanced','Turn fillable form fields into fixed text.',
 '<rect class="a" x="7" y="4" width="18" height="24" rx="2"/><path class="b" d="M11 12h10M11 18h10"/>',
 {accept:'pdf',multi:false,min:1,btn:'Flatten',opts:[],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),form=d.getForm(),n=form.getFields().length;
    form.flatten();c.note=n?n+' form field(s) flattened.':'This PDF has no form fields, so it was only re-saved.';
    return[outPdf(baseName(f.name)+'_flattened.pdf',await d.save())];
  }});

T('metadata','Edit PDF metadata','Advanced','View, change or wipe title, author and hidden document info.',
 '<rect class="a" x="7" y="4" width="18" height="24" rx="2"/><path class="b" d="M11 11h4M11 16h10M11 21h10"/>',
 {accept:'pdf',multi:false,min:1,btn:'Save metadata',hint:'Empty fields stay unchanged. Tick "Clear" to wipe everything.',
  opts:[{k:'clear',label:'Clear all metadata (privacy)',type:'check',def:false},{k:'title',label:'Title',type:'text',def:''},{k:'author',label:'Author',type:'text',def:''},{k:'subject',label:'Subject',type:'text',def:''},{k:'keywords',label:'Keywords (comma separated)',type:'text',def:''}],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),o=c.opts,before=[d.getTitle(),d.getAuthor(),d.getCreator(),d.getProducer()].filter(Boolean);
    if(o.clear){d.setTitle('');d.setAuthor('');d.setSubject('');d.setKeywords([]);d.setCreator('');d.setProducer('');try{d.catalog.delete(PDFLib.PDFName.of('Metadata'))}catch(e){}}
    if(o.title)d.setTitle(o.title);if(o.author)d.setAuthor(o.author);if(o.subject)d.setSubject(o.subject);
    if(o.keywords)d.setKeywords(o.keywords.split(',').map(s=>s.trim()).filter(Boolean));
    c.note=(before.length?'Found: '+before.join(' / ')+'. ':'No title/author info was stored. ')+(o.clear?'Everything was cleared.':'');
    return[outPdf(baseName(f.name)+'_meta.pdf',await d.save({updateMetadata:false}))];
  }});

T('blank','Remove blank pages','Advanced','Detect and delete empty pages (great for scans).',
 '<rect class="a" x="7" y="4" width="18" height="24" rx="2" stroke-dasharray="3 3"/><path class="b" d="M12 16h8"/>',
 {accept:'pdf',multi:false,min:1,btn:'Remove blank pages',
  opts:[{k:'sens',label:'Treat a page as blank if less than this much is inked',type:'select',def:'0.3',choices:[['0.05','0.05% (very strict)'],['0.3','0.3% (normal)'],['1','1% (loose, ignores specks)']]}],
  async run(c){
    const f=c.files[0],bytes=await c.read(f),doc=await openPdfjs(bytes),d=await loadLib(bytes),th=+c.opts.sens/100,blank=[];
    for(let i=1;i<=doc.numPages;i++){
      c.check();c.progress((i-1)/doc.numPages,'Checking page '+i);
      const cv=await renderCanvas(doc,i,.4),x=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let ink=0;
      for(let p=0;p<x.length;p+=4)if(x[p]<225||x[p+1]<225||x[p+2]<225)ink++;
      if(ink/(cv.width*cv.height)<th)blank.push(i-1);cv.width=cv.height=1;
    }
    if(!blank.length){c.note='No blank pages found. The file is unchanged.';return[outPdf(baseName(f.name)+'.pdf',bytes)]}
    if(blank.length>=d.getPageCount())throw new Error('Every page looks blank. Try a stricter setting.');
    blank.slice().reverse().forEach(i=>d.removePage(i));c.note='Removed page(s): '+blank.map(i=>i+1).join(', ')+'.';
    return[outPdf(baseName(f.name)+'_noblank.pdf',await d.save())];
  }});

T('booklet','Booklet maker','Advanced','Reorder pages for double-sided printing and folding into a booklet.',
 '<rect class="a" x="4" y="8" width="11" height="16" rx="1.5"/><rect class="b" x="17" y="8" width="11" height="16" rx="1.5"/><path d="M16 6v20"/>',
 {accept:'pdf',multi:false,min:1,btn:'Make booklet',hint:'Print double-sided (flip on short edge), then fold the stack in half.',
  opts:[{k:'margin',label:'Margin (mm)',type:'number',def:8,min:0,max:25},{k:'border',label:'Thin border around pages',type:'check',def:false}],
  async run(c){
    const{PDFDocument,rgb,degrees}=PDFLib,f=c.files[0],L=await loadLib(await c.read(f)),B=await PDFDocument.create(),eps=await embedShared(B,L,L.getPageIndices());
    const n=Math.ceil(eps.length/4)*4,W=841.89,H=595.28,m=(+c.opts.margin||0)*2.83465,cw=(W-3*m)/2,ch=H-2*m,order=[];
    for(let s=0;s<n/4;s++){order.push([n-1-2*s,2*s],[2*s+1,n-2-2*s])}
    order.forEach(([l,r],si)=>{
      c.progress(si/order.length,'Sheet '+(si+1));const sheet=B.addPage([W,H]);
      [l,r].forEach((pi,k)=>{const ep=eps[pi];if(!ep)return;
        const rot=norm(L.getPage(pi).getRotation().angle),[dw,dh]=rotDim(ep.width,ep.height,rot),s=Math.min(cw/dw,ch/dh),left=m+k*(cw+m)+(cw-dw*s)/2,bottom=m+(ch-dh*s)/2;let x=left,y=bottom;
        if(rot===90)y=bottom+ep.width*s;if(rot===180){x=left+ep.width*s;y=bottom+ep.height*s}if(rot===270)x=left+ep.height*s;
        placeForm(sheet,ep,x,y,s,rot,pi);
        if(c.opts.border)sheet.drawRectangle({x:left,y:bottom,width:dw*s,height:dh*s,borderColor:rgb(.5,.5,.5),borderWidth:.5});
      });
    });
    c.note=eps.length+' pages on '+order.length+' sheets ('+(n-eps.length)+' blank page(s) added to fill the last sheet).';
    return[outPdf(baseName(f.name)+'_booklet.pdf',await B.save())];
  }});

T('scan','Scan to PDF','Convert','Take photos of paper pages and turn them into a clean PDF.',
 '<rect class="a" x="5" y="7" width="22" height="18" rx="3"/><circle class="b" cx="16" cy="16" r="5"/><path d="M12 7l1.5-3h5L20 7"/>',
 {accept:'img',multi:true,min:1,camera:true,btn:'Create PDF',hint:'Take photos with your camera or pick existing pictures. Use the arrows to order pages.',
  opts:[{k:'mode',label:'Clean-up',type:'select',def:'bw',choices:[['bw','Black & white document'],['gray','Grayscale'],['color','Color (boost contrast)'],['none','None']]},{k:'size',label:'Page size',type:'select',def:'a4',choices:[['a4','A4'],['fit','Same as picture']]}],
  async run(c){
    const out=await PDFLib.PDFDocument.create();
    for(let i=0;i<c.files.length;i++){
      const f=c.files[i];c.check();c.progress(i/c.files.length,'Cleaning '+f.name);await tick();
      let bmp;try{bmp=await createImageBitmap(f.file,{imageOrientation:'from-image'})}catch(e){bmp=await createImageBitmap(f.file)}
      const k=Math.min(1,2000/Math.max(bmp.width,bmp.height)),cv=document.createElement('canvas');cv.width=Math.round(bmp.width*k);cv.height=Math.round(bmp.height*k);
      const x=cv.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.drawImage(bmp,0,0,cv.width,cv.height);
      if(c.opts.mode!=='none'){
        const im=x.getImageData(0,0,cv.width,cv.height),d=im.data,N=d.length/4,hist=new Uint32Array(256);
        for(let p=0;p<d.length;p+=4){const g=(d[p]*.3+d[p+1]*.59+d[p+2]*.11)|0;hist[g]++}
        let lo=0,hi=255,acc=0;for(let v=0;v<256;v++){acc+=hist[v];if(acc>N*.01){lo=v;break}}acc=0;for(let v=255;v>=0;v--){acc+=hist[v];if(acc>N*.15){hi=v;break}}
        hi=Math.max(hi,lo+30);let thr=(lo+hi)/2;
        for(let p=0;p<d.length;p+=4){
          if(c.opts.mode==='color'){for(let q=0;q<3;q++)d[p+q]=clamp((d[p+q]-lo)*255/(hi-lo),0,255)}
          else{const g=clamp(((d[p]*.3+d[p+1]*.59+d[p+2]*.11)-lo)*255/(hi-lo),0,255),v=c.opts.mode==='bw'?(g>thr*.9?255:0):g;d[p]=d[p+1]=d[p+2]=v}
        }
        x.putImageData(im,0,0);
      }
      const jb=await toBlob(cv,'image/jpeg',.85),img=await out.embedJpg(await jb.arrayBuffer());
      if(c.opts.size==='fit'){const w=img.width*.75,h=img.height*.75;out.addPage([w,h]).drawImage(img,{x:0,y:0,width:w,height:h})}
      else{const land=img.width>img.height,W=land?841.89:595.28,H=land?595.28:841.89,s=Math.min(W/img.width,H/img.height),w=img.width*s,h=img.height*s;out.addPage([W,H]).drawImage(img,{x:(W-w)/2,y:(H-h)/2,width:w,height:h})}
      cv.width=cv.height=1;
    }
    return[outPdf('scan.pdf',await out.save())];
  }});
