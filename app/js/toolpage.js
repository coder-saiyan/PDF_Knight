/* ---------- tool page ---------- */
function dl(blobOrUrl,name){const a=document.createElement('a');a.href=typeof blobOrUrl==='string'?blobOrUrl:URL.createObjectURL(blobOrUrl);a.download=name;document.body.appendChild(a);a.click();a.remove();if(typeof blobOrUrl!=='string')setTimeout(()=>URL.revokeObjectURL(a.href),20000)}
const ACCEPT={
 pdf:{test:isPdfFile,attr:'.pdf,application/pdf',label:'PDF files',bad:'Please choose PDF files.'},
 img:{test:isImgFile,attr:'image/*',label:'JPG, PNG, WebP, BMP, GIF',bad:'Please choose image files.'},
 docx:{test:f=>/\.docx$/i.test(f.name),attr:'.docx',label:'Word (.docx) files',bad:'Please choose a .docx file.'},
 text:{test:f=>/\.(txt|md|markdown|html?)$/i.test(f.name)||/^text\//.test(f.type),attr:'.txt,.md,.markdown,.html,.htm,text/*',label:'TXT, Markdown or HTML files',bad:'Please choose .txt, .md or .html files.'},
 sheet:{test:f=>/\.(xlsx|xls|csv)$/i.test(f.name),attr:'.xlsx,.xls,.csv',label:'Excel or CSV files',bad:'Please choose .xlsx, .xls or .csv files.'}};
const FILE_ICON=ext=>{const c=document.createElement('canvas');c.width=96;c.height=124;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,96,124);x.fillStyle='#2a6df4';x.fillRect(0,0,96,34);x.fillStyle='#fff';x.font='bold 20px sans-serif';x.textAlign='center';x.fillText(ext.toUpperCase().slice(0,5),48,24);x.fillStyle='#c9d2ea';for(let i=0;i<5;i++)x.fillRect(12,50+i*14,i%2?50:72,6);return c};
function renderTool(t){
  destroyScene();
  const v=$('#view');v.innerHTML='';
  const files=[],ov={};t.opts.forEach(o=>ov[o.k]=o.def);
  const col=CAT_COL[t.cat]||'#2a6df4',AC=ACCEPT[t.accept]||ACCEPT.pdf,acc=AC.attr;
  v.innerHTML='<div class="gap"><div><a class="btn back" href="'+backHref()+'">&larr; All tools</a>'+
   '<div class="th"><span class="ico t-'+t.id+'" style="--c:'+col+';flex:none;width:52px;height:52px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,'+col+' 15%,transparent);color:'+col+'"><svg viewBox="0 0 32 32" style="width:32px;height:32px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round">'+t.icon+'</svg></span><div><h1>'+esc(t.name)+'</h1><p>'+esc(t.desc)+'</p></div></div></div>'+
   '<div class="tp"><section class="card"><label id="dz" for="fin"><b>'+(t.multi?'Drop files here or tap to choose':'Drop a file here or tap to choose')+'</b><small>'+AC.label+' &middot; stays on your device</small>'+
   '<input id="fin" class="vh" type="file" accept="'+acc+'"'+(t.multi?' multiple':'')+'></label>'+(t.camera?'<label class="btn cam" for="cam" style="margin-top:12px;width:100%">&#128247; Take a photo<input id="cam" class="vh" type="file" accept="image/*" capture="environment"></label>':'')+'<p id="msg" class="err" style="margin:10px 0 0"></p><div class="flist" id="flist"></div></section>'+
   '<section class="card"><h2 style="margin:0 0 14px;font-size:1.15rem">Options</h2><div id="opts"></div>'+(t.hint?'<small style="color:var(--mu)">'+esc(t.hint)+'</small>':'')+'</section></div></div>';
  const bar=el('div','bar card','<span class="info" id="binfo"></span><button class="pri" id="go" disabled>'+esc(t.btn)+'</button>');
  $('#layer').appendChild(bar);
  const dz=$('#dz');
  ['dragenter','dragover'].forEach(n=>dz.addEventListener(n,e=>{e.preventDefault();dz.classList.add('over')}));
  ['dragleave','drop'].forEach(n=>dz.addEventListener(n,e=>{e.preventDefault();dz.classList.remove('over')}));
  dz.addEventListener('drop',e=>add([...e.dataTransfer.files]));
  $('#fin').addEventListener('change',e=>{add([...e.target.files]);e.target.value=''});
  if($('#cam'))$('#cam').addEventListener('change',e=>{add([...e.target.files],true);e.target.value=''});
  if(t.needsHttp&&location.protocol==='file:')$('#msg').textContent='This tool needs the app to be served over http. Run start.bat / start.sh (see README) and open the address it shows.';
  function status(){
    const ok=files.length>=t.min;$('#go').disabled=!ok;
    $('#binfo').textContent=files.length?files.length+' file'+(files.length>1?'s':'')+' ready':(t.multi?'Add files to begin':'Add a file to begin');
  }
  function draw(){
    const L=$('#flist');L.innerHTML='';
    files.forEach((f,i)=>{
      const row=el('div','fi');row.appendChild(f.thumb||el('canvas'));
      const m=el('div','meta','<b>'+esc(f.name)+'</b><small>'+(f.pages?f.pages+' pages &middot; ':'')+fmt(f.size)+'</small>');row.appendChild(m);
      if(t.multi&&files.length>1){
        const up=el('button','','&uarr;'),dn=el('button','','&darr;');up.title='Move up';dn.title='Move down';up.disabled=i===0;dn.disabled=i===files.length-1;
        up.onclick=()=>{[files[i-1],files[i]]=[files[i],files[i-1]];draw()};dn.onclick=()=>{[files[i+1],files[i]]=[files[i],files[i+1]];draw()};row.append(up,dn);
      }
      const x=el('button','','&#10005;');x.title='Remove';x.onclick=()=>{files.splice(i,1);draw()};row.appendChild(x);L.appendChild(row);
    });
    status();
  }
  async function add(list,keep){
    $('#msg').textContent='';
    let okf=list.filter(AC.test);
    if(!okf.length&&list.length){$('#msg').textContent=AC.bad;return}
    if(t.max&&files.length+okf.length>t.max){okf=okf.slice(0,Math.max(0,t.max-files.length));$('#msg').textContent='This tool takes at most '+t.max+' files.'}
    if(okf.length<list.length&&!t.max)$('#msg').textContent='Some files were skipped (wrong type).';
    if(!t.multi)files.length=0;if(t.camera&&keep){}
    for(const file of (t.multi?okf:okf.slice(0,1))){
      const f={file,name:file.name,size:file.size,thumb:null,pages:0};files.push(f);draw();
      try{
        if(t.accept==='img'){const im=new Image();im.src=URL.createObjectURL(file);f.thumb=im}
        else if(t.accept!=='pdf'){f.thumb=FILE_ICON((file.name.split('.').pop()||'file'))}
        else{
          const doc=await openPdfjs(new Uint8Array(await file.arrayBuffer()));f.pages=doc.numPages;
          f.thumb=await renderCanvas(doc,1,.25);
        }
      }catch(e){files.splice(files.indexOf(f),1);$('#msg').textContent=file.name+': '+e.message}
      draw();
    }
  }
  /* options */
  const op=$('#opts');
  function showOpts(){t.opts.forEach(o=>{const n=op.querySelector('[data-k="'+o.k+'"]');if(n)n.hidden=o.show?!o.show(ov):false})}
  t.opts.forEach(o=>{
    const w=el('div','opt'+(o.type==='check'?' row':''));w.dataset.k=o.k;
    let inp;
    if(o.type==='select'){inp=el('select');o.choices.forEach(([val,lab])=>{const op2=el('option');op2.value=val;op2.textContent=lab;inp.appendChild(op2)});inp.value=o.def}
    else{inp=el('input');inp.type=o.type==='check'?'checkbox':o.type;if(o.type==='check')inp.checked=!!o.def;else inp.value=o.def;
      if(o.min!==undefined)inp.min=o.min;if(o.max!==undefined)inp.max=o.max;if(o.step)inp.step=o.step}
    const lab=el('label','',esc(o.label));lab.htmlFor='o_'+o.k;inp.id='o_'+o.k;
    const sync=()=>{ov[o.k]=o.type==='check'?inp.checked:o.type==='number'||o.type==='range'?parseFloat(inp.value):inp.value;showOpts()};
    inp.addEventListener('input',sync);inp.addEventListener('change',sync);
    if(o.type==='check'){w.append(lab,inp)}else{w.append(lab,inp)}
    if(o.hint)w.appendChild(el('small','',esc(o.hint)));
    op.appendChild(w);
  });
  if(!t.opts.length)op.innerHTML='<p style="color:var(--mu);margin:0">No options needed. Just add your files.</p>';
  showOpts();
  $('#go').onclick=()=>run();
  if(pending){const p=pending;pending=null;add(p.map(x=>new File([x.data],x.name,{type:x.type})))}
  status();

  /* run */
  async function run(){
    const cancel={v:false};
    const ctx={files,opts:Object.assign({},ov),note:'',
      read:async f=>new Uint8Array(await f.file.arrayBuffer()),
      check:()=>{if(cancel.v)throw new Error('__cancel')},
      progress:(p,m)=>{const b=$('#pbar');if(b){b.style.width=Math.round(clamp(p,0,1)*100)+'%';$('#ppct').textContent=Math.round(clamp(p,0,1)*100)+'%  '+(m||'')}}};
    const ovl=el('div','ov','<div class="card"><div class="pages-anim"><i></i><i></i><i></i></div><b class="disp">Working on your files&hellip;</b><div class="prog"><i id="pbar"></i></div><small id="ppct" style="color:var(--mu)">0%</small><div style="margin-top:14px"><button id="pcan">Cancel</button></div></div>');
    $('#layer').appendChild(ovl);$('#pcan').onclick=()=>{cancel.v=true;$('#pcan').disabled=true};
    const t0=performance.now();
    try{
      await tick();let res=await t.run(ctx);ctx.check();res=await slimResults(t,res,ctx);ctx.check();
      res=(Array.isArray(res)?res:res.files).map(r=>({name:r.name,type:r.type,blob:r.data instanceof Blob?r.data:new Blob([r.data],{type:r.type}),data:r.data}));
      ovl.remove();showResult(t,files,res,ctx.note,performance.now()-t0);
    }catch(e){
      if(e.message==='__cancel'){ovl.remove();return}
      console.error(e);ovl.querySelector('.card').innerHTML='<h3 class="err" style="margin-top:0">Something went wrong</h3><p>'+esc(e.message||'Unknown error')+'</p><button id="pclose" class="pri">Close</button>';$('#pclose').onclick=()=>ovl.remove();
    }
  }
}

/* ---------- result ---------- */
function showResult(t,inFiles,res,note,ms){
  const inSize=inFiles.reduce((s,f)=>s+f.size,0),outSize=res.reduce((s,r)=>s+r.blob.size,0),saved=inSize?Math.round((1-outSize/inSize)*100):0;
  const ovl=el('div','ov');const card=el('div','card res shim');card.style.maxWidth='520px';card.style.textAlign='left';ovl.appendChild(card);
  const allPdf=res.every(r=>r.type===PDF_T);
  card.innerHTML='<div style="text-align:center"><svg class="check" viewBox="0 0 54 54"><circle cx="27" cy="27" r="24"/><path d="M16 28l8 8 14-17"/></svg><h2 class="disp" style="margin:6px 0 2px">Done</h2><small style="color:var(--mu)">'+res.length+' file'+(res.length>1?'s':'')+' in '+(ms/1000).toFixed(1)+' s</small></div>'+
   '<div class="stats"><div><small>Before</small><b>'+fmt(inSize)+'</b></div><div><small>After</small><b>'+fmt(outSize)+'</b></div>'+(t.id==='compress'?'<div><small>Saved</small><b>'+(saved>0?saved+'%':'0%')+'</b></div>':'')+'</div>'+
   (note?'<p style="color:var(--mu);margin:0 0 8px">'+esc(note)+'</p>':'')+
   '<div id="rows" style="max-height:220px;overflow:auto"></div><div id="acts" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"></div>';
  const rows=card.querySelector('#rows'),acts=card.querySelector('#acts');
  res.forEach(r=>{const row=el('div','row','<b>'+esc(r.name)+'</b><small>'+fmt(r.blob.size)+'</small>');const b=el('button',res.length===1?'pri pulse':'','Download');b.onclick=()=>dl(r.blob,r.name);row.appendChild(b);rows.appendChild(row)});
  if(res.length>1){
    const z=el('button','pri pulse','Download all (ZIP)');
    z.onclick=async()=>{z.disabled=true;z.textContent='Zipping\u2026';const zip=new JSZip();res.forEach(r=>zip.file(r.name,r.blob));dl(await zip.generateAsync({type:'blob'}),baseName(res[0].name).replace(/_(part|page)\d+$/,'')+'_files.zip');z.disabled=false;z.textContent='Download all (ZIP)'};
    acts.appendChild(z);
  }
  try{
    const sf=res.map(r=>new File([r.blob],r.name,{type:r.type}));
    if(navigator.canShare&&navigator.canShare({files:sf})){const s=el('button','','Share');s.onclick=()=>navigator.share({files:sf}).catch(()=>{});acts.appendChild(s)}
  }catch(e){}
  if(allPdf){
    const sel=el('select');sel.style.cssText='height:42px;border-radius:12px;border:1px solid var(--bd);background:var(--card2);color:var(--tx);padding:0 10px;font:inherit';
    sel.innerHTML='<option value="">Send to another tool&hellip;</option>'+TOOLS.filter(x=>x.run&&x.accept==='pdf'&&x.id!==t.id).map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('');
    sel.onchange=()=>{if(!sel.value)return;pending=res.map(r=>({name:r.name,data:r.data,type:r.type}));ovl.remove();navTo('#/tool/'+sel.value)};acts.appendChild(sel);
  }
  const c=el('button','','Close');c.onclick=()=>ovl.remove();acts.appendChild(c);
  $('#layer').appendChild(ovl);
}


async function slimResults(t,res,ctx){
  res=Array.isArray(res)?res:res.files;
  if(t.id==='protect'||t.id==='pdf2jpg')return res;
  const out=[];let k=0;
  for(const r of res){
    k++;
    if(r.type===PDF_T){
      ctx.progress(.97,'Optimizing file size'+(res.length>1?' ('+k+'/'+res.length+')':''));await tick();
      const b=r.data instanceof Uint8Array?r.data:new Uint8Array(await new Blob([r.data]).arrayBuffer());
      out.push(Object.assign({},r,{data:await slimPdf(b)}));
    }else out.push(r);
  }
  return out;
}

const backHref=()=>window.__TOOL?homeHref():'#/';
function renderEditorCta(t){
  destroyScene();const v=$('#view');
  v.innerHTML='<div class="gap"><div><a class="btn back" href="'+homeHref()+'">&larr; All tools</a><div class="th"><div><h1>'+esc(t.name)+'</h1><p>'+esc(t.desc)+'</p></div></div></div>'+
   '<section class="card" style="text-align:center;padding:36px 20px"><p style="margin:0 0 18px;color:var(--mu)">The full editor opens in this browser tab. Your PDF stays on your device.</p><a class="btn pri" href="'+ROOT+'editor.html">Open the PDF editor</a></section></div>';
}
