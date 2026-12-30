/* __BASE is set in each page's <head>: '' on the home page, '../' inside tool folders */
const ROOT=window.__BASE||'';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;return e};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';
const baseName=n=>n.replace(/\.[^.]+$/,'');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tick=()=>new Promise(r=>requestAnimationFrame(()=>r()));

/* ---------- theme ---------- */
function setTheme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('ps-theme',t)}catch(e){}$('#themeBtn').innerHTML=t==='dark'?'&#9790;':'&#9788;';dotsDirty()}
(function(){let t=null;try{t=localStorage.getItem('ps-theme')}catch(e){}document.documentElement.dataset.theme=t==='dark'?'dark':'light'})();

