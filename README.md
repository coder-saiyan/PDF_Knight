# PDF_Knight

An all-in-one PDF website. Everything runs inside your browser: no uploads, no accounts, no watermarks.
White theme, fixed dot-matrix background, floating shadowed cards, 3D hero, smooth animation. English and Hindi.

## Run it
- **Quickest:** double-click `index.html`. Every tool works except OCR.
- **Everything (incl. OCR, offline install):** run `start.bat` (Windows) or `./start.sh` (Mac/Linux), or `python serve.py`, then open http://localhost:8080 (or the address shown).
- **Host it:** upload the whole folder to any static host (GitHub Pages, Netlify, your own server). No build step.

## Tools (30)
Organize: Merge, Split, Remove pages, Extract pages, 2-up / 4-up, Organize pages (editor)
Optimize: Compress (structure / shrink as images / target size)
Convert: Images to PDF, PDF to JPG, Word to PDF, Text/Markdown/HTML to PDF, Excel/CSV to PDF, PDF to Text, PDF to Word, PDF to Excel, PDF to PowerPoint, Scan to PDF (camera)
Edit: Full editor (text, pen, highlighter, shapes, whiteout, images, signature), Rotate, Page numbers, Watermark, Crop
Security: Protect (AES-256), Unlock, Redact (permanent), Repair
Advanced: Compare, Flatten forms, Edit metadata, Remove blank pages, Booklet maker, OCR (English), Workflow builder (chain tools, batch, save/import/export)

## SEO: one page per tool
Every tool has its own crawlable page with a clean URL: `/merge-pdf/`, `/image-to-pdf/`, `/compress-pdf/`, `/pdf-to-word/` and so on (34 pages, see `sitemap.xml`). Each page has its own title, meta description, canonical URL, Open Graph card, H1, intro, how-to steps, FAQ, related-tool links and structured data (WebApplication, FAQPage, HowTo, BreadcrumbList). The home page links to all of them, and every page links to every other tool in the footer.

1. Set your real domain and rebuild (needs Python 3): `python app/seo/build.py --site https://your-domain.com` (or `app\seo\build-seo.bat https://your-domain.com`). This rewrites the pages, `sitemap.xml`, `robots.txt` and all canonical URLs. **Do this before publishing**, otherwise the canonical tags point to a placeholder.
2. Upload the whole folder to your host over https. Apache users get `.htaccess`; Netlify and Cloudflare Pages use `_headers`; nginx needs `index index.html;` and `error_page 404 /404.html;`.
3. In Google Search Console add your site, verify it, and submit `https://your-domain.com/sitemap.xml`. Use "URL inspection" then "Request indexing" for the home page and your top tool pages.
4. To change page text, edit `app/seo/content.py` (titles, descriptions, steps, FAQ) and run the build again. Add a new tool by adding an entry there and the tool code in `js/tools/`.

Good practice: keep titles under about 60 characters and descriptions under 155, keep one clear topic per page, and earn links from other sites. Rankings depend on competition and time; this setup gives search engines the right structure, it cannot guarantee positions.

## Before you publish
- Edit `terms.html`: fill in `[Your country / state]`, `[Your city]` and `[your-email@example.com]`, and have it reviewed by a lawyer.
- Put your logo in `app/assets/logo/` (see the README.txt there).
- Serve over https. Footer links and the cookie/terms popup are in `js/consent.js` and `css/consent.css`.

## File size
Page-layout tools (2-up/4-up, booklet) share fonts and images instead of copying them per page, and every PDF result gets a final clean-up pass, so output stays close to the input size. Compress has a fast "Smart" mode that shrinks only the pictures and keeps text sharp.

## Folder layout
```
index.html          home page      editor.html   full PDF editor (css/editor.css + js/editor/*.js; opens straight to a file picker, lazy page rendering for large files)
<tool-slug>/index.html  one generated page per tool (seo/build.py)
app/                css, js, vendor (libraries), assets (logo), seo (build tooling)
app/seo/                content.py (page text), template.html, build.py
sitemap.xml, robots.txt, 404.html, .htaccess, _headers
css/                main.css, polish.css (white theme finish)
js/                 core, dots (background), pdfutil, registry (router), home, toolpage, workflow, i18n, app
js/tools/           one file per tool group
vendor/             bundled libraries (pdf.js, pdf-lib, JSZip, three.js, qpdf wasm, tesseract + English data, mammoth, SheetJS, pptxgenjs)
sw.js, manifest.webmanifest   installable offline app (needs http)
tests/smoke-test.js Playwright script used to test every tool
```
Add a tool: call `T(id,name,category,description,svgIcon,{accept,multi,min,btn,opts,run})` in any `js/tools/*.js` file and list the file in `index.html`.

## Honest limits
- Not available offline: PowerPoint to PDF, PDF/A, Translate. PDF to Word/PowerPoint rebuild text only, not exact layout.
- Word/Excel to PDF are simplified (no images or custom fonts).
- OCR is English only and needs http hosting (not file://).
- Redact flattens affected pages into pictures so the hidden text is really gone.
- Tested in desktop Chrome (file:// and http). Phones were checked at phone size only, not on real devices.
