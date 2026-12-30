/* ---------- tool registry (filled in h3_tools.js) ---------- */
const TOOLS=[];
const CATS=['All','Organize','Optimize','Convert','Edit','Security','Advanced'];
const CAT_COL={Organize:'#b3121b',Optimize:'#111111',Convert:'#b3121b',Edit:'#111111',Security:'#b3121b',Advanced:'#111111'};
const SOON=[['PowerPoint to PDF','Needs a full Office rendering engine.'],['PDF/A conversion','Needs a certified archival validator.'],['Translate PDF','Needs an online translation service.'],['Word-perfect PDF to Word','We rebuild text only; exact layout is not possible offline.']];

/* ---------- router ---------- */
let filterCat='All',pending=null;
const toolHref=t=>ROOT+(SLUGS[t.id]?SLUGS[t.id]+(location.protocol==='file:'?'/index.html':'/'):'index.html#/tool/'+t.id);
const homeHref=()=>ROOT?ROOT+(location.protocol==='file:'?'index.html':''):'./';
function route(){
  const h=location.hash||'#/';const m=h.match(/^#\/tool\/([\w-]+)/);
  $('#layer').innerHTML='';
  window.scrollTo(0,0);
  const pt=window.__TOOL;
  if(pt&&(h==='#/'||h==='#')){
    if(pt==='workflow'){renderWorkflow();return}
    const t=TOOLS.find(x=>x.id===pt);if(t&&t.run){renderTool(t);return}if(t&&t.href){renderEditorCta(t);return}
  }
  if(h==='#/workflow'){renderWorkflow();return}
  if(m){const t=TOOLS.find(x=>x.id===m[1]);if(t&&t.run){renderTool(t);return}}
  renderHome();
}
function navTo(h){location.hash=h}
