T('merge','Merge PDF','Organize','Combine several PDFs into one, in the order you set.',
 '<rect class="a" x="4" y="7" width="12" height="18" rx="2"/><rect class="b" x="16" y="7" width="12" height="18" rx="2"/>',
 {accept:'pdf',multi:true,min:2,btn:'Merge PDFs',hint:'Add at least 2 PDFs. Use the arrows to set their order.',opts:[],
  async run(c){
    const out=await PDFLib.PDFDocument.create();
    for(let i=0;i<c.files.length;i++){
      c.progress(i/c.files.length,'Merging '+c.files[i].name);await tick();c.check();
      const d=await loadLib(await c.read(c.files[i]));
      (await out.copyPages(d,d.getPageIndices())).forEach(p=>out.addPage(p));
    }
    c.progress(.95,'Saving');return[outPdf('merged.pdf',await out.save())];
  }});

T('split','Split PDF','Organize','Split by ranges, every N pages, or into single pages.',
 '<path class="a" d="M16 5H8a2 2 0 0 0-2 2v18a2 2 0 0 0 2 2h8"/><path class="b" d="M16 5h8a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2h-8"/><path class="dash" d="M16 4v24"/>',
 {accept:'pdf',multi:false,min:1,btn:'Split PDF',
  opts:[{k:'mode',label:'Split mode',type:'select',def:'ranges',choices:[['ranges','Custom ranges (each range = one file)'],['every','Every N pages'],['each','Every page separately']]},
   {k:'ranges',label:'Ranges',type:'text',def:'1-3,4-6',hint:'Comma-separated, e.g. 1-3,4,5-',show:o=>o.mode==='ranges'},
   {k:'n',label:'Pages per file',type:'number',def:2,min:1,max:500,show:o=>o.mode==='every'}],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),n=d.getPageCount(),o=c.opts;let groups=[];
    if(o.mode==='ranges'){for(const t of o.ranges.split(',').map(s=>s.trim()).filter(Boolean))groups.push(parseRanges(t,n));if(!groups.length)throw new Error('Enter at least one range.')}
    else if(o.mode==='every'){const k=Math.max(1,+o.n|0);for(let i=0;i<n;i+=k)groups.push(Array.from({length:Math.min(k,n-i)},(_,j)=>i+j))}
    else groups=Array.from({length:n},(_,i)=>[i]);
    const outs=[];
    for(let g=0;g<groups.length;g++){
      c.progress(g/groups.length,'Creating file '+(g+1)+' of '+groups.length);await tick();c.check();
      const nd=await PDFLib.PDFDocument.create();(await nd.copyPages(d,groups[g])).forEach(p=>nd.addPage(p));
      outs.push(outPdf(baseName(f.name)+'_part'+(g+1)+'.pdf',await nd.save()));
    }
    return outs;
  }});

T('remove','Remove pages','Organize','Delete the pages you do not need.',
 '<rect class="a" x="7" y="4" width="18" height="24" rx="2"/><path class="b" d="M12 16h8"/>',
 {accept:'pdf',multi:false,min:1,btn:'Remove pages',opts:[PAGES_OPT('Pages to remove','Example: 2,4-6',true)],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),n=d.getPageCount(),del=new Set(parseRanges(c.opts.pages,n));
    if(del.size>=n)throw new Error('You cannot remove every page.');
    [...del].sort((a,b)=>b-a).forEach(i=>d.removePage(i));
    return[outPdf(baseName(f.name)+'_removed.pdf',await d.save())];
  }});

T('extract','Extract pages','Organize','Pull selected pages out into a new PDF.',
 '<rect class="a" x="6" y="6" width="14" height="20" rx="2"/><path class="b" d="M22 10l5 5-5 5M16 15h11"/>',
 {accept:'pdf',multi:false,min:1,btn:'Extract pages',opts:[PAGES_OPT('Pages to keep','Example: 1-3,7  (pages appear in the order typed)',true)],
  async run(c){
    const f=c.files[0],d=await loadLib(await c.read(f)),idx=parseRanges(c.opts.pages,d.getPageCount()),nd=await PDFLib.PDFDocument.create();
    (await nd.copyPages(d,idx)).forEach(p=>nd.addPage(p));
    return[outPdf(baseName(f.name)+'_extract.pdf',await nd.save())];
  }});

T('nup','2-Up / 4-Up layout','Organize','Place 2 or 4 pages on one A4 sheet (landscape for 2-up).',
 '<rect class="a" x="4" y="8" width="11" height="16" rx="1.5"/><rect class="b" x="17" y="8" width="11" height="16" rx="1.5"/>',
 {accept:'pdf',multi:false,min:1,btn:'Create layout',
  opts:[{k:'n',label:'Pages per sheet',type:'select',def:'2',choices:[['2','2 (landscape, side by side)'],['4','4 (portrait, 2 x 2)']]},
   {k:'margin',label:'Outer margin (mm)',type:'number',def:10,min:0,max:30},{k:'border',label:'Border around each page',type:'check',def:true},{k:'numbers',label:'Stamp "Page X of Y"',type:'check',def:false}],
  async run(c){
    const{PDFDocument,StandardFonts,rgb,degrees}=PDFLib,f=c.files[0],L=await loadLib(await c.read(f)),B=await PDFDocument.create(),fb=await B.embedFont(StandardFonts.Helvetica);
    c.progress(.02,'Preparing pages');const eps=await embedShared(B,L,L.getPageIndices()),n=+c.opts.n,A4W=595.28,A4H=841.89,W=n===2?A4H:A4W,H=n===2?A4W:A4H,cols=2,rows=n===2?1:2;
    const m=(+c.opts.margin||0)*2.83465,cw=(W-2*m-(cols-1)*m)/cols,ch=(H-2*m-(rows-1)*m)/rows,band=c.opts.numbers?14:0;let sheet=null;
    eps.forEach((ep,i)=>{
      c.progress(i/eps.length,'Placing page '+(i+1));
      const pos=i%n;if(pos===0)sheet=B.addPage([W,H]);
      const rot=norm(L.getPage(i).getRotation().angle),[dw,dh]=rotDim(ep.width,ep.height,rot);
      const col=pos%cols,row=Math.floor(pos/cols),x0=m+col*(cw+m),yBot=H-m-row*(ch+m)-ch;
      const s=Math.min(cw/dw,(ch-band)/dh),left=x0+(cw-dw*s)/2,bottom=yBot+band+((ch-band)-dh*s)/2;let x=left,y=bottom;
      if(rot===90)y=bottom+ep.width*s;if(rot===180){x=left+ep.width*s;y=bottom+ep.height*s}if(rot===270)x=left+ep.height*s;
      placeForm(sheet,ep,x,y,s,rot,i);
      if(c.opts.border)sheet.drawRectangle({x:left,y:bottom,width:dw*s,height:dh*s,borderColor:rgb(.45,.45,.45),borderWidth:.6});
      if(band){const t='Page '+(i+1)+' of '+eps.length,w=fb.widthOfTextAtSize(t,9);sheet.drawText(t,{x:x0+(cw-w)/2,y:yBot+3,size:9,font:fb,color:rgb(.35,.35,.35)})}
    });
    return[outPdf(baseName(f.name)+'_'+n+'up.pdf',await B.save())];
  }});

