/* PDF_Knight: footer links + cookie/terms notice. Used by index.html, editor.html and terms.html */
(function(){
  var R=window.__BASE||'',KEY='pdfknight.consent',mem=null;
  function get(){try{return localStorage.getItem(KEY)}catch(e){return mem}}
  function set(v){try{localStorage.setItem(KEY,v)}catch(e){mem=v}}
  function close(b){b.classList.add('out');setTimeout(function(){b.remove()},350)}
  function show(){
    if(document.getElementById('ckb'))return;
    var b=document.createElement('div');b.id='ckb';b.setAttribute('role','dialog');b.setAttribute('aria-label','Cookies and terms');
    b.innerHTML='<div class="ckt"><b>Cookies &amp; Terms</b><p>PDF_Knight processes your files only on your device. We use no advertising or tracking cookies. We store a few small settings (theme, language, saved workflows) in your browser so the site works as you left it. By continuing you agree to our <a href="'+R+'terms.html">Terms &amp; Conditions</a>, <a href="'+R+'terms.html#privacy">Privacy</a> and <a href="'+R+'terms.html#cookies">Cookie</a> notes.</p></div><div class="cka"><a class="ckl" href="'+R+'terms.html">Read terms</a><button id="ckok" type="button">Accept</button></div>';
    document.body.appendChild(b);
    document.getElementById('ckok').onclick=function(){set('accepted:'+new Date().toISOString().slice(0,10));close(b)};
  }
  function footer(){
    var ex=document.getElementById('foot');if(ex){var bt=document.getElementById('ckset');if(bt)bt.onclick=function(){set('');show()};return}
    if(!document.getElementById('view'))return;
    var f=document.createElement('footer');f.id='foot';
    f.innerHTML='<div class="fl"><a href="'+R+'terms.html">Terms &amp; Conditions</a><a href="'+R+'terms.html#privacy">Privacy</a><a href="'+R+'terms.html#cookies">Cookies</a><a href="'+R+'terms.html#licenses">Open-source licences</a><a href="'+R+'terms.html#contact">Contact</a><button type="button" id="ckset">Cookie settings</button></div><div class="fc">&copy; <span id="fy"></span> PDF_Knight &middot; Your files never leave your device</div>';
    var host=document.getElementById('app')||document.body;host.appendChild(f);
    document.getElementById('fy').textContent=new Date().getFullYear();
    document.getElementById('ckset').onclick=function(){set('');show()};
  }
  function go(){var l=document.createElement('link');l.rel='stylesheet';l.href=R+'app/css/consent.css';document.head.appendChild(l);footer();if(!/^accepted/.test(get()||''))setTimeout(show,500)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
/* Opened by double-click (file://)? Folder links have no server to serve index.html, so add it. */
if(location.protocol==='file:'){document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||a.target==='_blank')return;var u=a.href.split('#'),p=u[0].split('?');if(/\/$/.test(p[0])){e.preventDefault();location.href=p[0]+'index.html'+(p[1]?'?'+p[1]:'')+(u[1]?'#'+u[1]:'')}},true)}
