/* ---------- app init ---------- */
function init(){
  setTheme(document.documentElement.dataset.theme);
  $('#themeBtn').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
  $('#langBtn').onclick=()=>setLang(LANG==='hi'?'en':'hi');
  $('#q').addEventListener('input',e=>{query=e.target.value;if(!$('#tgrid')){clearTimeout(window.__qt);window.__qt=setTimeout(()=>{if(query.trim()&&!/^#\/tool/.test(location.hash)&&window.__TOOL)location.href=homeHref()+'?q='+encodeURIComponent(query)+'#tools';else if(/^#\/(tool|workflow)/.test(location.hash))navTo('#/')},500)}else renderGrid()});
  addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#q').focus();$('#q').select()}
    else if(e.key==='Escape'&&document.activeElement===$('#q'))$('#q').blur();
    else if(e.key==='Enter'&&document.activeElement===$('#q')){const l=visibleTools();if(l[0])location.href=toolHref(l[0])}
  });
  addEventListener('hashchange',route);
  document.documentElement.lang=LANG;$('#langBtn').textContent=LANG==='hi'?'EN':'हि';$('#q').placeholder=tr('Search tools  (Ctrl+K)');
  {const q0=new URLSearchParams(location.search).get('q');if(q0){query=q0;$('#q').value=q0}}
  route();
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register(ROOT+'sw.js').catch(()=>{});
}
init();
