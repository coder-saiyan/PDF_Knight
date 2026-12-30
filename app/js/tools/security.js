/* ===== Security tools powered by qpdf (WebAssembly, bundled; works offline) ===== */
async function runQpdf(bytes,args,onlyCheck){
  await loadScript('app/vendor/qpdf.wasm.js');await loadScript('app/vendor/qpdf.js');
  const log=[];
  const q=await Module({locateFile:()=>'data:application/octet-stream;base64,'+window.__QPDF_WASM_B64__,print:s=>log.push(s),printErr:s=>log.push(s)});
  q.FS.writeFile('/in.pdf',bytes);
  let code=0;try{code=q.callMain(args.map(a=>a==='$IN'?'/in.pdf':a==='$OUT'?'/out.pdf':a))}catch(e){code=typeof e.status==='number'?e.status:2}
  let out=null;try{out=q.FS.readFile('/out.pdf')}catch(e){}
  return{code,out,log:log.join('\n')};
}
T('protect','Protect PDF','Security','Lock a PDF with a password (AES-256) and set permissions.',
 '<rect class="a" x="7" y="14" width="18" height="13" rx="2"/><path class="b" d="M11 14v-3a5 5 0 0 1 10 0v3"/>',
 {accept:'pdf',multi:false,min:1,btn:'Protect PDF',
  opts:[{k:'pw',label:'Open password',type:'password',def:'',hint:'Needed to open the file.'},{k:'owner',label:'Owner password (optional)',type:'password',def:'',hint:'Needed to change the permissions below.'},
   {k:'print',label:'Printing',type:'select',def:'full',choices:[['full','Allowed'],['low','Low quality only'],['none','Not allowed']]},{k:'copy',label:'Allow copying text',type:'check',def:true},{k:'edit',label:'Allow editing',type:'check',def:false}],
  async run(c){
    const o=c.opts;if(!o.pw)throw new Error('Enter an open password.');
    const f=c.files[0];c.progress(.3,'Encrypting');
    const r=await runQpdf(await c.read(f),['--encrypt',o.pw,o.owner||o.pw+'\u00b7owner','256','--print='+o.print,'--extract='+(o.copy?'y':'n'),'--modify='+(o.edit?'all':'none'),'--','$IN','$OUT']);
    if(!r.out||r.code>=2)throw new Error('Could not encrypt this file. '+r.log.slice(0,160));
    return[outPdf(baseName(f.name)+'_protected.pdf',r.out)];
  }});
T('unlock','Unlock PDF','Security','Remove the password from a PDF you have the password for.',
 '<rect class="a" x="7" y="14" width="18" height="13" rx="2"/><path class="b" d="M11 14v-3a5 5 0 0 1 9-3"/>',
 {accept:'pdf',multi:false,min:1,btn:'Unlock PDF',hint:'You must know the password. This does not break unknown passwords.',
  opts:[{k:'pw',label:'Password (leave empty if only restrictions are set)',type:'password',def:''}],
  async run(c){
    const f=c.files[0];c.progress(.3,'Decrypting');
    const r=await runQpdf(await c.read(f),['--password='+(c.opts.pw||''),'--decrypt','$IN','$OUT']);
    if(!r.out||r.code>=2)throw new Error(/password/i.test(r.log)?'Wrong password.':'Could not unlock this file. '+r.log.slice(0,160));
    return[outPdf(baseName(f.name)+'_unlocked.pdf',r.out)];
  }});
T('repair','Repair PDF','Security','Rebuild a damaged PDF so it opens again.',
 '<rect class="a" x="7" y="4" width="18" height="24" rx="2"/><path class="b" d="M12 20l8-8M12 12l8 8"/>',
 {accept:'pdf',multi:false,min:1,btn:'Repair PDF',
  opts:[{k:'lin',label:'Optimize for fast web view',type:'check',def:false}],
  async run(c){
    const f=c.files[0],bytes=await c.read(f);c.progress(.3,'Rebuilding');
    const a=['$IN','$OUT'];if(c.opts.lin)a.unshift('--linearize');
    const r=await runQpdf(bytes,a);
    if(r.out&&r.code<2){if(r.code===3)c.note='Repaired with warnings: some damaged parts were skipped.';return[outPdf(baseName(f.name)+'_repaired.pdf',r.out)]}
    try{const d=await PDFLib.PDFDocument.load(bytes,{ignoreEncryption:true,throwOnInvalidObject:false});c.note='Rebuilt with the fallback engine.';return[outPdf(baseName(f.name)+'_repaired.pdf',await d.save())]}
    catch(e){throw new Error('This file is too damaged to repair.')}
  }});

/* Final pass for every PDF the app produces: drops unreferenced objects and packs the rest,
   so edits never leave the file bigger than it needs to be. Never makes a file larger. */
async function slimPdf(bytes){
  try{
    if(bytes.length<1500)return bytes;
    const r=await runQpdf(bytes,['--object-streams=generate','--compress-streams=y','$IN','$OUT']);
    if(r.out&&r.code<2&&r.out.length<bytes.length)return r.out;
  }catch(e){console.warn('slim skipped',e)}
  return bytes;
}
