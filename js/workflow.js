/* ---------- Workflow builder: chain PDF tools, run on many files ---------- */
const WF_OK=['remove','extract','nup','rotate','compress','pagenum','watermark','crop','protect','unlock','repair','flatten','metadata','blank','booklet','redact'];
const WF_KEY='pdfknight.workflows';
const wfLoad=()=>{try{return JSON.parse(localStorage.getItem(WF_KEY)||'{}')}catch(e){return{}}};
const wfSave=o=>{try{localStorage.setItem(WF_KEY,JSON.stringify(o))}catch(e){}};
function wfOptUI(t,vals,box){
  box.innerHTML='';
  t.opts.forEach(o=>{
    const w=el('div','opt'+(o.type==='check'?' row':''));let inp;
    if(o.type==='select'){inp=el('select');o.choices.forEach(([v,l])=>{const e=el('option');e.value=v;e.textContent=l;inp.appendChild(e)});inp.value=vals[o.k]}
    else{inp=el('input');inp.type=o.type==='check'?'checkbox':o.type;if(o.type==='check')inp.checked=!!vals[o.k];else inp.value=vals[o.k]??''}
    const sync=()=>{vals[o.k]=o.type==='check'?inp.checked:o.type==='number'||o.type==='range'?parseFloat(inp.value):inp.value};
    inp.addEventListener('input',sync);inp.addEventListener('change',sync);
    w.append(el('label','',esc(o.label)),inp);box.appendChild(w);
  });
  if(!t.opts.length)box.innerHTML='<small style="color:var(--mu)">No options.</small>';
}
function renderWorkflow(){
  destroyScene();
  const v=$('#view');let steps=[],files=[];
  const defs=id=>{const t=TOOLS.find(x=>x.id===id),o={};t.opts.forEach(x=>o[x.k]=x.def);return o};
  v.innerHTML='<div class="gap"><div><a class="btn back" href="'+backHref()+'">&larr; '+tr('All tools')+'</a><div class="th"><div><h1>Workflow builder</h1><p>Chain several PDF tools and run them on many files in one go.</p></div></div></div>'+
   '<div class="tp"><section class="card"><h2 style="margin:0 0 12px;font-size:1.15rem">1. Steps</h2><div id="steps" class="flist"></div>'+
   '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><select id="addsel" class="sel"></select><button id="addbtn">+ Add step</button></div>'+
   '<h2 style="margin:22px 0 10px;font-size:1.15rem">Saved workflows</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="wname" type="text" placeholder="Name this workflow" class="sel" style="flex:1;min-width:120px"><button id="wsave">Save</button></div><div id="wsaved" class="flist"></div>'+
   '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button id="wexp">Export JSON</button><label class="btn" for="wimp">Import JSON<input id="wimp" class="vh" type="file" accept=".json,application/json"></label></div></section>'+
   '<section class="card"><h2 style="margin:0 0 12px;font-size:1.15rem">2. Files</h2><label id="dz" for="wfin"><b>Drop PDFs here or tap to choose</b><small>Each file goes through every step &middot; stays on your device</small><input id="wfin" class="vh" type="file" accept=".pdf,application/pdf" multiple></label><p id="msg" class="err"></p><div class="flist" id="flist"></div></section></div></div>';
  const bar=el('div','bar card','<span class="info" id="binfo"></span><button class="pri" id="go" disabled>Run workflow</button>');$('#layer').appendChild(bar);
  const sel=$('#addsel');sel.innerHTML=WF_OK.map(id=>{const t=TOOLS.find(x=>x.id===id);return t?'<option value="'+id+'">'+esc(t.name)+'</option>':''}).join('');
  function status(){const ok=files.length&&steps.length;$('#go').disabled=!ok;$('#binfo').textContent=steps.length+' step(s) · '+files.length+' file(s)'}
  function drawSteps(){
    const L=$('#steps');L.innerHTML='';
    steps.forEach((s,i)=>{
      const t=TOOLS.find(x=>x.id===s.id),row=el('div','fi');row.style.flexWrap='wrap';
      row.innerHTML='<div class="meta"><b>'+(i+1)+'. '+esc(t.name)+'</b></div>';
      const up=el('button','','&uarr;'),dn=el('button','','&darr;'),x=el('button','','&#10005;'),cf=el('button','','Options');
      up.disabled=!i;dn.disabled=i===steps.length-1;
      up.onclick=()=>{[steps[i-1],steps[i]]=[steps[i],steps[i-1]];drawSteps()};dn.onclick=()=>{[steps[i+1],steps[i]]=[steps[i],steps[i+1]];drawSteps()};x.onclick=()=>{steps.splice(i,1);drawSteps()};
      const ob=el('div','');ob.style.cssText='width:100%;display:none;padding-top:8px';cf.onclick=()=>{const on=ob.style.display==='none';ob.style.display=on?'block':'none';if(on)wfOptUI(t,s.o,ob)};
      row.append(cf,up,dn,x,ob);L.appendChild(row);
    });
    if(!steps.length)L.innerHTML='<small style="color:var(--mu)">No steps yet. Pick a tool and press Add step.</small>';
    status();
  }
  function drawSaved(){
    const all=wfLoad(),L=$('#wsaved');L.innerHTML='';
    Object.keys(all).forEach(n=>{const r=el('div','fi','<div class="meta"><b>'+esc(n)+'</b><small>'+all[n].length+' step(s)</small></div>');const l=el('button','','Load'),d=el('button','','&#10005;');
      l.onclick=()=>{steps=JSON.parse(JSON.stringify(all[n]));drawSteps()};d.onclick=()=>{delete all[n];wfSave(all);drawSaved()};r.append(l,d);L.appendChild(r)});
  }
  function drawFiles(){
    const L=$('#flist');L.innerHTML='';
    files.forEach((f,i)=>{const r=el('div','fi');r.appendChild(f.thumb||el('canvas'));r.appendChild(el('div','meta','<b>'+esc(f.name)+'</b><small>'+fmt(f.size)+'</small>'));const x=el('button','','&#10005;');x.onclick=()=>{files.splice(i,1);drawFiles()};r.appendChild(x);L.appendChild(r)});status();
  }
  $('#addbtn').onclick=()=>{steps.push({id:sel.value,o:defs(sel.value)});drawSteps()};
  $('#wsave').onclick=()=>{const n=$('#wname').value.trim();if(!n||!steps.length)return;const a=wfLoad();a[n]=steps;wfSave(a);drawSaved()};
  $('#wexp').onclick=()=>dl(new Blob([JSON.stringify(wfLoad(),null,1)],{type:'application/json'}),'pdf-knight-workflows.json');
  $('#wimp').onchange=async e=>{try{const j=JSON.parse(await e.target.files[0].text());wfSave(Object.assign(wfLoad(),j));drawSaved()}catch(x){$('#msg').textContent='That file is not a workflow export.'}e.target.value=''};
  $('#wfin').onchange=async e=>{
    for(const file of [...e.target.files].filter(isPdfFile)){const f={file,name:file.name,size:file.size};files.push(f);try{f.thumb=await renderCanvas(await openPdfjs(new Uint8Array(await file.arrayBuffer())),1,.25)}catch(x){}drawFiles()}e.target.value='';
  };
  $('#go').onclick=async()=>{
    const cancel={v:false},ovl=el('div','ov','<div class="card"><div class="pages-anim"><i></i><i></i><i></i></div><b class="disp">Running workflow&hellip;</b><div class="prog"><i id="pbar"></i></div><small id="ppct" style="color:var(--mu)">0%</small><div style="margin-top:14px"><button id="pcan">Cancel</button></div></div>');
    $('#layer').appendChild(ovl);$('#pcan').onclick=()=>cancel.v=true;
    const out=[],notes=[],total=files.length*steps.length;let done=0;
    try{
      for(const f of files){
        let name=f.name,bytes=new Uint8Array(await f.file.arrayBuffer());
        for(const s of steps){
          const t=TOOLS.find(x=>x.id===s.id);if(cancel.v)throw new Error('__cancel');
          const file=new File([bytes],name,{type:PDF_T}),ctx={files:[{file,name,size:bytes.length}],opts:Object.assign(defs(s.id),s.o),note:'',read:async q=>new Uint8Array(await q.file.arrayBuffer()),check:()=>{if(cancel.v)throw new Error('__cancel')},
            progress:(p,m)=>{const q=(done+clamp(p,0,1))/total;$('#pbar').style.width=Math.round(q*100)+'%';$('#ppct').textContent=Math.round(q*100)+'%  '+f.name+' - '+t.name}};
          let r=await t.run(ctx);r=Array.isArray(r)?r:r.files;if(t.id!=='protect')r=await slimResults(t,r,ctx);
          if(r.length!==1||r[0].type!==PDF_T)throw new Error(t.name+' did not give a single PDF, so it cannot be chained.');
          bytes=r[0].data instanceof Uint8Array?r[0].data:new Uint8Array(await new Blob([r[0].data]).arrayBuffer());name=r[0].name;done++;
          if(ctx.note)notes.push(f.name+': '+ctx.note);
        }
        out.push({name:baseName(f.name)+'_workflow.pdf',type:PDF_T,data:bytes,blob:new Blob([bytes],{type:PDF_T})});
      }
      ovl.remove();showResult({id:'workflow',name:'Workflow'},files,out,notes.join(' '),0);
    }catch(e){if(e.message==='__cancel'){ovl.remove();return}console.error(e);ovl.querySelector('.card').innerHTML='<h3 class="err" style="margin-top:0">Workflow stopped</h3><p>'+esc(e.message)+'</p><button id="pclose" class="pri">Close</button>';$('#pclose').onclick=()=>ovl.remove()}
  };
  drawSteps();drawSaved();
}
