/* ===== OCR (Tesseract.js, bundled English model; needs the app served over http/https) ===== */
T('ocr','OCR PDF','Optimize','Make scanned PDFs searchable and copyable.',
 '<rect class="a" x="6" y="4" width="20" height="24" rx="2"/><path class="b" d="M10 16h12" stroke-dasharray="2 2"/><path d="M10 11h12M10 21h8"/>',
 {accept:'pdf',multi:false,min:1,needsHttp:true,btn:'Run OCR',hint:'English model is built in. Runs on your device and can take a while.',
  opts:[{k:'out',label:'Output',type:'select',def:'pdf',choices:[['pdf','Searchable PDF'],['txt','Text file only'],['both','Both']]},{k:'dpi',label:'Scan quality',type:'select',def:'200',choices:[['150','Fast (150 dpi)'],['200','Balanced (200 dpi)'],['300','Best (300 dpi)']]},PAGES_OPT('Pages')],
  async run(c){
    if(location.protocol==='file:')throw new Error('OCR needs the app to be opened from a web address. Run start.bat / start.sh (or host the folder), then open http://localhost:8080.');
    await loadScript('app/vendor/tesseract/tesseract.min.js');
    const abs=p=>new URL(ROOT+p,location.href).href;
    const f=c.files[0],bytes=await c.read(f),doc=await openPdfjs(bytes),src=await loadLib(bytes),n=doc.numPages,idx=parseRanges(c.opts.pages,n)||Array.from({length:n},(_,i)=>i);
    let cur=0,total=idx.length;
    c.progress(.01,'Loading OCR engine');
    const worker=await Tesseract.createWorker('eng',1,{workerPath:abs('app/vendor/tesseract/worker.min.js'),corePath:abs('app/vendor/tesseract/'),langPath:abs('app/vendor/tesseract/lang'),gzip:true,
      logger:m=>{if(m.status==='recognizing text')c.progress((cur+m.progress)/total,'Reading page '+(idx[Math.min(cur,total-1)]+1)+' ('+Math.round(m.progress*100)+'%)')}});
    const font=await src.embedFont(PDFLib.StandardFonts.Helvetica);let text='',words=0;
    try{
      for(cur=0;cur<total;cur++){
        c.check();const pn=idx[cur],cv=await renderCanvas(doc,pn+1,+c.opts.dpi/72);
        const{data}=await worker.recognize(cv),page=src.getPage(pn),g=pageDisp(page),k=g.dw/cv.width;
        text+=(cur?'\n\n':'')+data.text.trim();
        (data.words||[]).forEach(w=>{
          if(w.confidence<30||!w.text.trim())return;
          let t='';for(const ch of w.text){try{font.encodeText(ch);t+=ch}catch(e){t+='?'}}
          const h=(w.bbox.y1-w.bbox.y0)*k,size=Math.max(4,h*.85);
          drawDisp(page,t,font,size,w.bbox.x0*k,w.bbox.y1*k-h*.2,0,{opacity:0});words++;
        });
        cv.width=cv.height=1;
      }
    }finally{await worker.terminate()}
    const outs=[];
    if(c.opts.out!=='txt')outs.push(outPdf(baseName(f.name)+'_ocr.pdf',await src.save()));
    if(c.opts.out!=='pdf')outs.push({name:baseName(f.name)+'_ocr.txt',data:new Blob([text],{type:'text/plain'}),type:'text/plain'});
    c.note=words+' words recognized.'+(words?'':' No text was found.');return outs;
  }});
