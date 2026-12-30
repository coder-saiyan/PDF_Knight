/* ===== Document converters (all offline, in the browser) ===== */
const MIME={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[s.length>>1]:11};
const xmlEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
const noteBad=(c,bad)=>{if(bad)c.note=bad+' character(s) outside the Latin alphabet could not be drawn and were replaced with "?". (PDF output uses built-in fonts.)'};

T('docx2pdf','Word to PDF','Convert','Turn a .docx document into a PDF (text, headings, lists, tables).',
 '<rect class="a" x="6" y="4" width="18" height="24" rx="2"/><path class="b" d="M10 12h10M10 17h10M10 22h6"/>',
 {accept:'docx',multi:false,min:1,btn:'Convert to PDF',hint:'Layout is simplified: images and custom fonts are not reproduced.',opts:[],
  async run(c){
    await loadScript('app/vendor/mammoth.browser.min.js');
    const f=c.files[0];c.progress(.2,'Reading document');
    const r=await mammoth.convertToHtml({arrayBuffer:(await c.read(f)).buffer});c.check();
    c.progress(.6,'Building PDF');const{bytes,bad}=await flowToPdf(htmlToBlocks(r.value));noteBad(c,bad);
    return[outPdf(baseName(f.name)+'.pdf',bytes)];
  }});

T('text2pdf','Text / Markdown / HTML to PDF','Convert','Make a clean PDF from .txt, .md or .html files.',
 '<rect class="a" x="6" y="4" width="18" height="24" rx="2"/><path class="b" d="M10 11h10M10 16h10M10 21h5"/>',
 {accept:'text',multi:true,min:1,btn:'Convert to PDF',opts:[],hint:'One PDF is created per file.',
  async run(c){
    const outs=[];
    for(let i=0;i<c.files.length;i++){
      const f=c.files[i];c.check();c.progress(i/c.files.length,'Converting '+f.name);await tick();
      const txt=await f.file.text();let blocks;
      if(/\.(html?|xhtml)$/i.test(f.name))blocks=htmlToBlocks(txt);
      else if(/\.(md|markdown)$/i.test(f.name))blocks=mdToBlocks(txt);
      else blocks=[{t:'pre',runs:[{s:txt}]}];
      const{bytes,bad}=await flowToPdf(blocks);noteBad(c,bad);outs.push(outPdf(baseName(f.name)+'.pdf',bytes));
    }
    return outs;
  }});

T('xlsx2pdf','Excel / CSV to PDF','Convert','Print spreadsheets as tidy PDF tables.',
 '<rect class="a" x="5" y="6" width="22" height="20" rx="2"/><path class="b" d="M5 13h22M5 19h22M13 6v20"/>',
 {accept:'sheet',multi:false,min:1,btn:'Convert to PDF',hint:'Wide cells are shortened to fit the page.',
  opts:[{k:'land',label:'Landscape pages',type:'check',def:true}],
  async run(c){
    await loadScript('app/vendor/xlsx.mini.min.js');
    const f=c.files[0],wb=XLSX.read(await c.read(f),{type:'array'}),blocks=[];
    wb.SheetNames.forEach((n,i)=>{
      const rows=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',raw:false});
      if(wb.SheetNames.length>1)blocks.push({t:'h2',runs:[{s:n}]});
      if(rows.length)blocks.push({t:'table',rows});
    });
    if(!blocks.length)throw new Error('The spreadsheet is empty.');
    const{bytes,bad}=await flowToPdf(blocks,{landscape:c.opts.land,margin:40});noteBad(c,bad);
    return[outPdf(baseName(f.name)+'.pdf',bytes)];
  }});

T('pdf2txt','PDF to Text / Markdown','Convert','Extract the text of a PDF as .txt or .md.',
 '<rect class="a" x="6" y="4" width="18" height="24" rx="2"/><path class="b" d="M10 11h10M10 16h10M10 21h6"/>',
 {accept:'pdf',multi:false,min:1,btn:'Extract text',
  opts:[{k:'fmt',label:'Format',type:'select',def:'txt',choices:[['txt','Plain text (.txt)'],['md','Markdown (.md)']]},PAGES_OPT('Pages')],
  async run(c){
    const f=c.files[0],doc=await openPdfjs(await c.read(f)),idx=parseRanges(c.opts.pages,doc.numPages)||Array.from({length:doc.numPages},(_,i)=>i);
    const md=c.opts.fmt==='md';let out='';const all=[];
    for(let k=0;k<idx.length;k++){c.check();c.progress(k/idx.length,'Reading page '+(idx[k]+1));all.push(await pageLines(doc,idx[k]+1))}
    const base=median(all.flatMap(p=>p.lines.map(l=>l.size)));
    all.forEach((p,k)=>{
      if(k)out+=md?'\n\n---\n\n':'\n\n';
      let prev=null;
      p.lines.forEach(l=>{
        if(prev&&l.y-prev.y>l.size*1.8)out+='\n';
        out+=(md&&l.size>base*1.35?'# ':md&&l.size>base*1.15&&l.bold?'## ':'')+l.text+'\n';prev=l;
      });
    });
    if(!out.trim())throw new Error('No text found. If this is a scan, run OCR first.');
    return[{name:baseName(f.name)+(md?'.md':'.txt'),data:new Blob([out],{type:'text/plain'}),type:'text/plain'}];
  }});

T('pdf2docx','PDF to Word','Convert','Editable .docx with the text, headings and page breaks.',
 '<rect class="a" x="6" y="4" width="18" height="24" rx="2"/><path class="b" d="M10 12l2 8 2-6 2 6 2-8"/>',
 {accept:'pdf',multi:false,min:1,btn:'Convert to Word',hint:'Text is rebuilt as paragraphs. Images and exact layout are not reproduced.',opts:[],
  async run(c){
    const f=c.files[0],doc=await openPdfjs(await c.read(f)),pages=[];
    for(let i=1;i<=doc.numPages;i++){c.check();c.progress((i-1)/doc.numPages,'Reading page '+i);pages.push(await pageLines(doc,i))}
    const base=median(pages.flatMap(p=>p.lines.map(l=>l.size)));let body='';
    pages.forEach((p,pi)=>{
      let para=[],prev=null;
      const flush=()=>{if(para.length){const big=para[0].size>base*1.25;body+='<w:p>'+(pi>0&&!para.pb?'':'')+'<w:r><w:rPr>'+(big||para[0].bold&&para.length===1?'<w:b/>':'')+'<w:sz w:val="'+Math.round(Math.min(para[0].size,40)*2)+'"/></w:rPr><w:t xml:space="preserve">'+xmlEsc(para.map(l=>l.text).join(' '))+'</w:t></w:r></w:p>';para=[]}};
      if(pi>0)body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      p.lines.forEach(l=>{if(prev&&(l.y-prev.y>l.size*1.7||Math.abs(l.size-prev.size)>1.5))flush();para.push(l);prev=l});flush();
    });
    const zip=new JSZip();
    zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zip.file('word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>');
    return[{name:baseName(f.name)+'.docx',data:await zip.generateAsync({type:'uint8array',compression:'DEFLATE'}),type:MIME.docx}];
  }});

T('pdf2xlsx','PDF to Excel','Convert','Detect rows and columns of text and save them as a spreadsheet.',
 '<rect class="a" x="5" y="6" width="22" height="20" rx="2"/><path class="b" d="M5 13h22M13 6v20M20 6v20"/>',
 {accept:'pdf',multi:false,min:1,btn:'Convert to Excel',hint:'Works best on text-based tables (not scans).',
  opts:[{k:'mode',label:'Layout',type:'select',def:'sheets',choices:[['sheets','One sheet per page'],['one','Everything on one sheet']]}],
  async run(c){
    await loadScript('app/vendor/xlsx.mini.min.js');
    const f=c.files[0],doc=await openPdfjs(await c.read(f)),wb=XLSX.utils.book_new(),all=[];
    for(let i=1;i<=doc.numPages;i++){
      c.check();c.progress((i-1)/doc.numPages,'Reading page '+i);
      const p=await pageLines(doc,i),rows=p.lines.map(l=>{
        const cells=[];let cur=null,px=null;
        l.items.forEach(it=>{if(cur!==null&&it.x-px<=it.size*1.3){cur+=(it.x-px>it.size*.15?' ':'')+it.str}else{if(cur!==null)cells.push(cur.trim());cur=it.str}px=it.x+it.w});
        if(cur!==null)cells.push(cur.trim());
        return cells.map(v=>/^-?[\d,]+(\.\d+)?$/.test(v)&&v.replace(/,/g,'')!==''?+v.replace(/,/g,''):v);
      });
      if(c.opts.mode==='sheets')XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows.length?rows:[['']]),'Page '+i);else{all.push(...rows,[])}
    }
    if(c.opts.mode!=='sheets')XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(all.length?all:[['']]),'PDF');
    return[{name:baseName(f.name)+'.xlsx',data:new Uint8Array(XLSX.write(wb,{type:'array',bookType:'xlsx'})),type:MIME.xlsx}];
  }});

T('pdf2pptx','PDF to PowerPoint','Convert','Each page becomes a slide (as a sharp picture).',
 '<rect class="a" x="4" y="7" width="24" height="16" rx="2"/><path class="b" d="M16 23v4M11 27h10"/>',
 {accept:'pdf',multi:false,min:1,btn:'Convert to PowerPoint',hint:'Slides are images, so text is not editable.',
  opts:[{k:'dpi',label:'Image quality',type:'select',def:'110',choices:[['80','Small file (80 dpi)'],['110','Balanced (110 dpi)'],['150','Sharp (150 dpi)']]}],
  async run(c){
    await loadScript('app/vendor/pptxgen.bundle.js');
    const f=c.files[0],doc=await openPdfjs(await c.read(f)),p0=await doc.getPage(1),v=p0.getViewport({scale:1}),W=10,H=W*v.height/v.width;
    const px=new PptxGenJS();px.defineLayout({name:'PDFPAGE',width:W,height:H});px.layout='PDFPAGE';
    for(let i=1;i<=doc.numPages;i++){
      c.check();c.progress((i-1)/doc.numPages,'Rendering slide '+i);
      const cv=await renderCanvas(doc,i,+c.opts.dpi/72);
      px.addSlide().addImage({data:cv.toDataURL('image/jpeg',.85),x:0,y:0,w:W,h:H});cv.width=cv.height=1;
    }
    c.progress(.97,'Packing');const buf=await px.write({outputType:'arraybuffer'});
    return[{name:baseName(f.name)+'.pptx',data:new Uint8Array(buf),type:MIME.pptx}];
  }});
