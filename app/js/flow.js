/* ===== Text-flow PDF engine + text extraction helpers (used by converters) ===== */
const FLOW={W:595.28,H:841.89};
/* blocks: {t:'h1'|'h2'|'h3'|'p'|'li'|'pre'|'hr'|'table', runs:[{s,b,i}], bullet, rows}  */
async function flowToPdf(blocks,o){
  o=o||{};const{PDFDocument,StandardFonts,rgb}=PDFLib,d=await PDFDocument.create();
  const F={r:await d.embedFont(StandardFonts.Helvetica),b:await d.embedFont(StandardFonts.HelveticaBold),i:await d.embedFont(StandardFonts.HelveticaOblique),bi:await d.embedFont(StandardFonts.HelveticaBoldOblique),m:await d.embedFont(StandardFonts.Courier)};
  const W=o.landscape?FLOW.H:FLOW.W,H=o.landscape?FLOW.W:FLOW.H,M=o.margin||56,cw=W-2*M;let page=d.addPage([W,H]),y=H-M,bad=0;
  const okc={};
  const clean=s=>{let out='';for(const ch of s.replace(/\t/g,'    ').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/\u00a0/g,' ')){
    if(ch==='\n'){out+=' ';continue}
    let ok=okc[ch];if(ok===undefined){try{F.r.encodeText(ch);ok=true}catch(e){ok=false}okc[ch]=ok}
    if(ok)out+=ch;else{out+='?';bad++}}return out};
  const fnt=r=>r.m?F.m:r.b&&r.i?F.bi:r.b?F.b:r.i?F.i:F.r;
  const newPage=()=>{page=d.addPage([W,H]);y=H-M};
  const STY={h1:[22,12,6,1],h2:[17,10,5,1],h3:[14,8,4,1],h4:[12,6,3,1],p:[11,0,6,0],li:[11,0,3,0],pre:[9,0,6,0]};
  for(const b of blocks){
    if(b.t==='hr'){if(y-14<M)newPage();y-=6;page.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:.7,color:rgb(.7,.7,.7)});y-=8;continue}
    if(b.t==='table'){y=drawTable(b.rows);continue}
    const[size,mt,mb,bold]=STY[b.t]||STY.p,ind=b.t==='li'?(b.level||0)*16+16:0,lh=size*1.35;
    const runs=(b.runs||[]).map(r=>({s:clean(r.s||''),b:r.b||bold,i:r.i,m:b.t==='pre'}));
    // tokens
    const toks=[];for(const r of runs){const f=fnt(r);if(b.t==='pre'){r.s.split('').forEach(c=>toks.push({s:c,f,w:f.widthOfTextAtSize(c,size)}))}else r.s.split(/(\s+)/).forEach(w=>{if(w)toks.push({s:w,f,w:f.widthOfTextAtSize(w,size),sp:/^\s+$/.test(w)})})}
    const lines=[];let cur=[],cwid=0;
    for(const tk of toks){
      if(cwid+tk.w>cw-ind&&!tk.sp&&cur.length){lines.push(cur);cur=[];cwid=0}
      if(tk.sp&&!cur.length)continue;cur.push(tk);cwid+=tk.w;
    }
    if(cur.length)lines.push(cur);if(!lines.length)lines.push([]);
    y-=mt;if(y-lh<M)newPage();
    lines.forEach((ln,li)=>{
      if(y-lh<M)newPage();y-=lh;let x=M+ind;
      if(li===0&&b.bullet){page.drawText(b.bullet,{x:M+ind-14,y:y+size*.22,size,font:F.r,color:rgb(.15,.15,.2)})}
      for(const tk of ln){if(!tk.sp||x>M+ind)page.drawText(tk.s,{x,y:y+size*.22,size,font:tk.f,color:rgb(.1,.1,.15)});x+=tk.w}
    });
    y-=mb;
  }
  function drawTable(rows){
    if(!rows.length)return y;const size=rows[0].length>8?7:9,pad=3,n=Math.max(...rows.map(r=>r.length)),f=F.r,fb=F.b;
    const wd=Array(n).fill(30);rows.forEach(r=>r.forEach((c,i)=>{wd[i]=Math.max(wd[i],Math.min(220,f.widthOfTextAtSize(clean(String(c==null?'':c)),size)+2*pad))}));
    const tot=wd.reduce((a,b)=>a+b,0),k=tot>cw?cw/tot:1,cols=wd.map(w=>w*k),rh=size*1.6;
    rows.forEach((r,ri)=>{
      if(y-rh<M)newPage();y-=rh;let x=M;
      r.forEach((c,i)=>{
        let t=clean(String(c==null?'':c)),fo=ri===0?fb:f;
        while(t.length>1&&fo.widthOfTextAtSize(t,size)>cols[i]-2*pad)t=t.slice(0,-1);
        if(ri===0)page.drawRectangle({x,y,width:cols[i],height:rh,color:rgb(.93,.95,.99)});
        page.drawRectangle({x,y,width:cols[i],height:rh,borderColor:rgb(.8,.82,.88),borderWidth:.4});
        page.drawText(t,{x:x+pad,y:y+size*.45,size,font:fo,color:rgb(.1,.1,.15)});x+=cols[i];
      });
    });
    return y-8;
  }
  return{bytes:await d.save(),bad};
}
/* ---- HTML -> blocks ---- */
function htmlToBlocks(html){
  const doc=new DOMParser().parseFromString(html,'text/html'),blocks=[];
  const runsOf=(n,st,out)=>{n.childNodes.forEach(c=>{
    if(c.nodeType===3){const s=c.nodeValue.replace(/\s+/g,' ');if(s.trim()||s===' ')out.push({s,b:st.b,i:st.i})}
    else if(c.nodeType===1){const tg=c.tagName.toLowerCase();if(tg==='br'){out.push({s:'\n'});return}if(['script','style','img','svg'].includes(tg))return;
      runsOf(c,{b:st.b||/^(b|strong|th)$/.test(tg),i:st.i||/^(i|em)$/.test(tg)},out)}})};
  const walk=(n,lvl,ord)=>{n.childNodes.forEach(c=>{
    if(c.nodeType!==1)return;const tg=c.tagName.toLowerCase();
    if(/^h[1-6]$/.test(tg)){const r=[];runsOf(c,{},r);if(r.length)blocks.push({t:'h'+Math.min(+tg[1],4),runs:r})}
    else if(tg==='p'||tg==='blockquote'){const r=[];runsOf(c,{i:tg==='blockquote'},r);if(r.some(x=>x.s.trim()))blocks.push({t:'p',runs:r})}
    else if(tg==='pre'){blocks.push({t:'pre',runs:[{s:c.textContent.replace(/\n$/,'')}]})}
    else if(tg==='ul'||tg==='ol'){let k=0;c.childNodes.forEach(li=>{if(li.nodeType===1&&li.tagName.toLowerCase()==='li'){k++;const r=[];li.childNodes.forEach(x=>{if(x.nodeType===1&&/^(ul|ol)$/i.test(x.tagName))return;runsOf({childNodes:[x]},{},r)});blocks.push({t:'li',runs:r,level:lvl,bullet:tg==='ol'?k+'.':'\u2022'});li.childNodes.forEach(x=>{if(x.nodeType===1&&/^(ul|ol)$/i.test(x.tagName))walk({childNodes:[x]},lvl+1)})}})}
    else if(tg==='table'){const rows=[];c.querySelectorAll('tr').forEach(tr=>rows.push([...tr.children].map(td=>td.textContent.trim())));if(rows.length)blocks.push({t:'table',rows})}
    else if(tg==='hr')blocks.push({t:'hr'});
    else if(tg==='div'||tg==='section'||tg==='article'||tg==='body'||tg==='main'||tg==='span'||tg==='a'){
      const hasBlock=[...c.children].some(x=>/^(div|p|h[1-6]|ul|ol|table|pre|section|blockquote|hr)$/i.test(x.tagName));
      if(hasBlock)walk(c,lvl);else{const r=[];runsOf(c,{},r);if(r.some(x=>x.s.trim()))blocks.push({t:'p',runs:r})}}
  })};
  walk(doc.body,0);return blocks;
}
/* ---- tiny Markdown -> blocks ---- */
function mdToBlocks(md){
  const blocks=[],lines=md.replace(/\r/g,'').split('\n');let para=[],inCode=false,code=[];
  const inline=s=>{const out=[];const re=/(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|`[^`]+`)/g;let last=0,m;
    while((m=re.exec(s))){if(m.index>last)out.push({s:s.slice(last,m.index)});const t=m[0];
      if(t[0]==='`')out.push({s:t.slice(1,-1)});else if(t[1]==='*'||t[1]==='_')out.push({s:t.slice(2,-2),b:true});else out.push({s:t.slice(1,-1),i:true});last=m.index+t.length}
    if(last<s.length)out.push({s:s.slice(last)});return out};
  const flush=()=>{if(para.length){blocks.push({t:'p',runs:inline(para.join(' '))});para=[]}};
  for(const ln of lines){
    if(/^```/.test(ln)){if(inCode){blocks.push({t:'pre',runs:[{s:code.join('\n')}]});code=[];inCode=false}else{flush();inCode=true}continue}
    if(inCode){code.push(ln);continue}
    let m;
    if((m=ln.match(/^(#{1,6})\s+(.*)$/))){flush();blocks.push({t:'h'+Math.min(m[1].length,4),runs:inline(m[2])})}
    else if(/^\s*([-*_])\1{2,}\s*$/.test(ln)){flush();blocks.push({t:'hr'})}
    else if((m=ln.match(/^(\s*)[-*+]\s+(.*)$/))){flush();blocks.push({t:'li',runs:inline(m[2]),level:Math.floor(m[1].length/2),bullet:'\u2022'})}
    else if((m=ln.match(/^(\s*)(\d+)[.)]\s+(.*)$/))){flush();blocks.push({t:'li',runs:inline(m[3]),level:Math.floor(m[1].length/2),bullet:m[2]+'.'})}
    else if(!ln.trim())flush();else para.push(ln.trim());
  }
  flush();if(inCode&&code.length)blocks.push({t:'pre',runs:[{s:code.join('\n')}]});return blocks;
}
/* ---- PDF text extraction: lines top->bottom with positions (points, top-left origin) ---- */
async function pageLines(doc,n){
  const p=await doc.getPage(n),vp=p.getViewport({scale:1}),tc=await p.getTextContent(),items=[];
  tc.items.forEach(it=>{if(!it.str||!it.str.trim()&&it.str!==' ')return;const tr=it.transform,size=Math.hypot(tr[2],tr[3])||it.height||10;
    items.push({str:it.str,x:tr[4],y:vp.height-tr[5],w:it.width,size,bold:/bold|black|heavy/i.test((tc.styles[it.fontName]||{}).fontFamily||'')||/bold/i.test(it.fontName||'')})});
  items.sort((a,b)=>a.y-b.y||a.x-b.x);
  const lines=[];
  for(const it of items){const L=lines.find(l=>Math.abs(l.y-it.y)<Math.max(2,it.size*.45));if(L){L.items.push(it);L.y=(L.y*(L.items.length-1)+it.y)/L.items.length}else lines.push({y:it.y,items:[it]})}
  lines.sort((a,b)=>a.y-b.y);
  lines.forEach(l=>{l.items.sort((a,b)=>a.x-b.x);let t='',px=null;l.items.forEach(it=>{if(px!==null){const gap=it.x-px;if(gap>it.size*.18)t+=' '.repeat(gap>it.size*2.5?3:1)}t+=it.str;px=it.x+it.w});
    l.text=t.replace(/ {4,}/g,'   ').trim();l.size=Math.max(...l.items.map(i=>i.size));l.x=l.items[0].x;l.bold=l.items.every(i=>i.bold)});
  return{lines:lines.filter(l=>l.text),w:vp.width,h:vp.height,items};
}
