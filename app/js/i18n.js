/* ---------- English / Hindi ---------- */
let LANG='en';try{LANG=localStorage.getItem('pdfknight.lang')||'en'}catch(e){}
const HI={
 'Every':'हर','PDF':'PDF','tool,':'टूल,','privately.':'पूरी निजता के साथ।','Runs 100% on your device':'100% आपके डिवाइस पर चलता है',
 'Choose a tool':'टूल चुनें','Open full editor':'पूरा एडिटर खोलें','Workflow builder':'वर्कफ़्लो बिल्डर','All tools':'सभी टूल',
 'All':'सभी','Organize':'व्यवस्थित करें','Optimize':'छोटा करें','Convert':'बदलें','Edit':'संपादित करें','Security':'सुरक्षा','Advanced':'उन्नत',
 'Not available offline':'ऑफ़लाइन उपलब्ध नहीं','These need online services or engines too large to ship. They are listed so nothing pretends to work.':'इनके लिए ऑनलाइन सेवा या बहुत बड़े इंजन चाहिए। इन्हें इसलिए दिखाया गया है कि कुछ भी झूठा न लगे।',
 'Search tools  (Ctrl+K)':'टूल खोजें (Ctrl+K)','Workflow':'वर्कफ़्लो','Merge PDF':'PDF जोड़ें','Split PDF':'PDF बाँटें','Compress PDF':'PDF छोटा करें','Rotate PDF':'PDF घुमाएँ','Protect PDF':'PDF पासवर्ड लगाएँ','Unlock PDF':'PDF अनलॉक करें','Scan to PDF':'स्कैन से PDF','OCR PDF':'OCR PDF','Compare PDFs':'PDF की तुलना','Redact PDF':'PDF छिपाएँ (रेडैक्ट)','Remove pages':'पेज हटाएँ','Extract pages':'पेज निकालें','Repair PDF':'PDF ठीक करें',
 '&larr; All tools':'← सभी टूल','Our privacy promise':'हमारा निजता वादा','Everything runs inside this page. No uploads, no accounts, no watermarks, no ads, no tracking of your files. Close the tab and the files are gone.':'सब कुछ इसी पेज में चलता है। कोई अपलोड नहीं, कोई अकाउंट नहीं, कोई वॉटरमार्क या विज्ञापन नहीं। टैब बंद करते ही फ़ाइलें गायब।'
};
function tr(s){return LANG==='hi'&&HI[s]?HI[s]:s}
function trTool(t,k){return LANG==='hi'&&k==='name'&&HI[t.name]?HI[t.name]:t[k]}
function setLang(l){LANG=l;try{localStorage.setItem('pdfknight.lang',l)}catch(e){}document.documentElement.lang=l;const b=$('#langBtn');if(b)b.textContent=l==='hi'?'EN':'हि';const q=$('#q');if(q)q.placeholder=tr('Search tools  (Ctrl+K)');const w=$('#wfNav');if(w)w.textContent=tr('Workflow');route()}
