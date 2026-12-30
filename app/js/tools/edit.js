T('rotate','Rotate PDF','Edit','Turn all pages, or only the ones you choose.',
 '<rect class="a" x="9" y="7" width="14" height="18" rx="2"/><path d="M4 12a12 12 0 0 1 4-6M4 6v6h6"/>',
 {accept:'pdf',multi:false,min:1,btn:'Rotate',
  opts:[{k:'angle',label:'Rotate by',type:'select',def:'90',choices:[['90','90\u00b0 clockwise'],['180','180\u00b0'],['270','90\u00b0 counter-clockwise']]},PAGES_OPT('Pages')],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),n=d.getPageCount(),idx=parseRanges(c.opts.pages,n)||Array.from({length:n},(_,i)=>i);
    new Set(idx).forEach(i=>{const p=d.getPage(i);p.setRotation(PDFLib.degrees(norm(p.getRotation().angle+ +c.opts.angle)))});
    return[outPdf(baseName(f.name)+'_rotated.pdf',await d.save())];
  }});

T('pagenum','Add page numbers','Edit','Stamp page numbers wherever you like.',
 '<rect x="7" y="4" width="18" height="24" rx="2"/><path class="a" d="M13 24h6"/>',
 {accept:'pdf',multi:false,min:1,btn:'Add numbers',
  opts:[{k:'pos',label:'Position',type:'select',def:'bc',choices:[['bc','Bottom center'],['br','Bottom right'],['bl','Bottom left'],['tc','Top center'],['tr','Top right'],['tl','Top left']]},
   {k:'fmt',label:'Text',type:'text',def:'Page {n} of {total}',hint:'{n} = page number, {total} = page count'},
   {k:'start',label:'Number the first page as',type:'number',def:1,min:0,max:9999},{k:'from',label:'Start stamping on page',type:'number',def:1,min:1,max:9999},{k:'size',label:'Font size',type:'number',def:10,min:6,max:40}],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),font=await d.embedFont(PDFLib.StandardFonts.Helvetica),n=d.getPageCount(),o=c.opts,sz=+o.size||10;
    d.getPages().forEach((p,i)=>{
      if(i+1<(+o.from||1))return;
      const g=pageDisp(p),t=o.fmt.replace(/\{n\}/g,(+o.start||0)+(i+1-(+o.from||1))).replace(/\{total\}/g,n);
      const w=font.widthOfTextAtSize(t,sz),mg=36,x=o.pos[1]==='c'?(g.dw-w)/2:o.pos[1]==='l'?mg:g.dw-w-mg,y=o.pos[0]==='b'?g.dh-mg+sz*.3:mg+sz*.8;
      drawDisp(p,t,font,sz,x,y,0,{color:PDFLib.rgb(.2,.2,.2)});
    });
    return[outPdf(baseName(f.name)+'_numbered.pdf',await d.save())];
  }});

T('watermark','Add watermark','Edit','Stamp text across your pages.',
 '<rect x="7" y="4" width="18" height="24" rx="2"/><path class="a" d="M10 22L22 12"/>',
 {accept:'pdf',multi:false,min:1,btn:'Add watermark',
  opts:[{k:'text',label:'Watermark text',type:'text',def:'CONFIDENTIAL'},{k:'size',label:'Font size',type:'number',def:60,min:8,max:200},
   {k:'opacity',label:'Opacity',type:'range',def:.25,min:.05,max:1,step:.05},{k:'angle',label:'Angle (degrees)',type:'number',def:45,min:-90,max:90},
   {k:'color',label:'Color',type:'color',def:'#d12b2b'},{k:'tile',label:'Repeat across the page',type:'check',def:false}],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),font=await d.embedFont(PDFLib.StandardFonts.HelveticaBold),o=c.opts,sz=+o.size||60,th=(+o.angle||0)*Math.PI/180,cs=Math.cos(th),sn=Math.sin(th);
    let txt=o.text||'';try{font.encodeText(txt)}catch(e){throw new Error('Watermark text supports Latin characters only.')}
    const w=font.widthOfTextAtSize(txt,sz),col=hex2rgb(o.color),stamp=(p,cx,cy)=>{
      const sx=cx-cs*w/2+sn*sz*.35,sy=cy+sn*w/2+cs*sz*.35;
      drawDisp(p,txt,font,sz,sx,sy,+o.angle||0,{color:col,opacity:+o.opacity});
    };
    d.getPages().forEach(p=>{
      const g=pageDisp(p);
      if(!o.tile)stamp(p,g.dw/2,g.dh/2);
      else{const sx=w+80,sy=sz*3.2;for(let y=sy/2,r=0;y<g.dh+sy;y+=sy,r++)for(let x=(r%2?sx/2:0);x<g.dw+sx;x+=sx)stamp(p,x,y)}
    });
    return[outPdf(baseName(f.name)+'_watermarked.pdf',await d.save())];
  }});

T('crop','Crop PDF','Edit','Trim equal or custom margins from every page.',
 '<path d="M9 4v19h19"/><path class="a" d="M4 9h19v19"/>',
 {accept:'pdf',multi:false,min:1,btn:'Crop',
  opts:[{k:'t',label:'Top (mm)',type:'number',def:10,min:0,max:200},{k:'r',label:'Right (mm)',type:'number',def:10,min:0,max:200},{k:'b',label:'Bottom (mm)',type:'number',def:10,min:0,max:200},{k:'l',label:'Left (mm)',type:'number',def:10,min:0,max:200}],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),k=2.83465,o=c.opts;
    d.getPages().forEach(p=>{
      const g=pageDisp(p),L=(+o.l||0)*k,R=(+o.r||0)*k,Tp=(+o.t||0)*k,Bt=(+o.b||0)*k;
      if(L+R>=g.dw-20||Tp+Bt>=g.dh-20)throw new Error('Margins are larger than the page.');
      const a=dispToRaw(g,L,Tp),b=dispToRaw(g,g.dw-R,g.dh-Bt),x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),w=Math.abs(a[0]-b[0]),h=Math.abs(a[1]-b[1]);
      p.setCropBox(x,y,w,h);p.setMediaBox(x,y,w,h);
    });
    return[outPdf(baseName(f.name)+'_cropped.pdf',await d.save())];
  }});

/* ---- full editor tools (open editor.html) ---- */
const EDITOR_ICON='<path class="a" d="M5 27l4-1 16-16a3 3 0 0 0-4-4L5 22z"/>';

