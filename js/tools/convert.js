T('img2pdf','Images to PDF','Convert','JPG, PNG, WebP and more, one image per page.',
 '<rect class="a" x="5" y="6" width="22" height="20" rx="3"/><circle class="b" cx="12" cy="13" r="2.5"/><path d="M7 24l7-7 5 5 3-3 5 5"/>',
 {accept:'img',multi:true,min:1,btn:'Create PDF',hint:'Add images, then set the order with the arrows.',
  opts:[{k:'size',label:'Page size',type:'select',def:'fit',choices:[['fit','Same as image'],['a4','A4']]},{k:'margin',label:'Margin (mm, A4 only)',type:'number',def:10,min:0,max:40,show:o=>o.size==='a4'}],
  async run(c){
    const out=await PDFLib.PDFDocument.create();
    for(let i=0;i<c.files.length;i++){
      const f=c.files[i];c.check();c.progress(i/c.files.length,'Adding '+f.name);await tick();
      let bytes=await c.read(f),img;const isJ=/jpe?g/i.test(f.type||f.name),isP=/png/i.test(f.type||f.name);
      if(isJ)img=await out.embedJpg(bytes);else if(isP)img=await out.embedPng(bytes);
      else{
        let bmp;try{bmp=await createImageBitmap(f.file)}catch(e){throw new Error('This browser cannot read '+f.name+'.')}
        const cv=document.createElement('canvas');cv.width=bmp.width;cv.height=bmp.height;const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.drawImage(bmp,0,0);
        img=await out.embedJpg(await(await toBlob(cv,'image/jpeg',.92)).arrayBuffer());
      }
      if(c.opts.size==='fit'){const k=Math.min(1,842/Math.max(img.width,img.height))*.75,w=img.width*k,h=img.height*k,p=out.addPage([w,h]);p.drawImage(img,{x:0,y:0,width:w,height:h})}
      else{
        const land=img.width>img.height,W=land?841.89:595.28,H=land?595.28:841.89,m=(+c.opts.margin||0)*2.83465,s=Math.min((W-2*m)/img.width,(H-2*m)/img.height),w=img.width*s,h=img.height*s,p=out.addPage([W,H]);
        p.drawImage(img,{x:(W-w)/2,y:(H-h)/2,width:w,height:h});
      }
    }
    return[outPdf('images.pdf',await out.save())];
  }});

T('pdf2jpg','PDF to JPG / PNG','Convert','Turn every page into an image.',
 '<rect class="a" x="5" y="5" width="22" height="22" rx="3"/><circle cx="12" cy="12" r="2.5"/><path d="M7 23l6-6 4 4 3-3 5 5"/>',
 {accept:'pdf',multi:false,min:1,btn:'Convert to images',
  opts:[{k:'fmt',label:'Format',type:'select',def:'jpg',choices:[['jpg','JPG'],['png','PNG']]},{k:'dpi',label:'Resolution',type:'select',def:'150',choices:[['72','72 dpi (screen)'],['150','150 dpi'],['200','200 dpi'],['300','300 dpi (print)']]},PAGES_OPT('Pages')],
  async run(c){
    const f=c.files[0],doc=await openPdfjs(await c.read(f)),idx=parseRanges(c.opts.pages,doc.numPages)||Array.from({length:doc.numPages},(_,i)=>i),outs=[],jpg=c.opts.fmt==='jpg';
    for(let k=0;k<idx.length;k++){
      c.check();c.progress(k/idx.length,'Rendering page '+(idx[k]+1));
      const cv=await renderCanvas(doc,idx[k]+1,+c.opts.dpi/72),b=await toBlob(cv,jpg?'image/jpeg':'image/png',.92);cv.width=cv.height=1;
      outs.push({name:baseName(f.name)+'_page'+(idx[k]+1)+(jpg?'.jpg':'.png'),data:b,type:b.type});
    }
    return outs;
  }});

/* ---- edit ---- */

