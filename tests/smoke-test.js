const {chromium}=require('/opt/npm-tools/node_modules/playwright');
const url=process.argv[2];
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const ctx=await b.newContext({acceptDownloads:true,viewport:{width:1280,height:900}});const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push('PE '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CE '+m.text())});
 await p.goto(url);await p.waitForTimeout(1200);
 const ids=await p.evaluate(()=>TOOLS.filter(t=>t.run).map(t=>t.id));console.log('tools',ids.length,ids.join(','));
 await p.screenshot({path:'home.png'});
 const T={merge:['a.pdf','b.pdf'],split:['a.pdf'],remove:['a.pdf'],extract:['a.pdf'],nup:['a.pdf'],rotate:['a.pdf'],compress:['a.pdf'],img2pdf:['i.jpg'],pdf2jpg:['a.pdf'],pagenum:['a.pdf'],watermark:['a.pdf'],crop:['a.pdf'],
  docx2pdf:['x.docx'],text2pdf:['x.txt'],xlsx2pdf:['x.xlsx'],pdf2txt:['a.pdf'],pdf2docx:['a.pdf'],pdf2xlsx:['a.pdf'],pdf2pptx:['a.pdf'],protect:['a.pdf'],unlock:['a.pdf'],repair:['a.pdf'],
  compare:['a.pdf','b.pdf'],redact:['a.pdf'],flatten:['a.pdf'],metadata:['a.pdf'],blank:['a.pdf'],booklet:['a.pdf'],scan:['i.jpg'],ocr:['a.pdf']};
 const only=process.argv[3]?process.argv[3].split(','):Object.keys(T);
 for(const id of only){
  const f=T[id];if(!f)continue;
  await p.goto(url+'#/tool/'+id);await p.waitForTimeout(300);
  try{
   await p.setInputFiles('#fin',f.map(x=>'/tmp/t/'+x));await p.waitForTimeout(500);
   if(id==='protect'){await p.fill('#o_pw','abc123').catch(()=>{});}
   if(id==='extract'||id==='remove'){await p.fill('#o_pages','1,2').catch(()=>{})}
   if(id==='redact'){}
   await p.click('#go');
   await p.waitForSelector('.res, .ov h3.err',{timeout:90000});
   const err=await p.$('.ov h3.err');
   if(err){console.log(id,'ERROR',await p.innerText('.ov .card'));continue}
   const rows=await p.$$eval('.res .row b',e=>e.map(x=>x.textContent));const note=await p.$eval('.res p',e=>e.textContent).catch(()=>'');
   const [d]=await Promise.all([p.waitForEvent('download'),p.click('.res .row button')]);await d.saveAs('/tmp/t/out_'+id+'_'+rows[0]);
   console.log(id,'OK',rows.join('|'),note.slice(0,110));
  }catch(e){console.log(id,'FAIL',e.message.split('\n')[0])}
 }
 console.log('errors',errs.slice(0,8));await b.close();
})();
