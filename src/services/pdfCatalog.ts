import type { ToolCategory, ToolDefinition } from '../types/tools';

export const TOOL_CATEGORIES: { id: ToolCategory; label: string; description: string }[] = [
  { id: 'organise', label: 'Organise PDF', description: 'Merge, split, reorder, rotate, crop and structure pages' },
  { id: 'optimise', label: 'Optimise PDF', description: 'Compress, repair and prepare documents for web or print' },
  { id: 'convert-to', label: 'Convert to PDF', description: 'Turn Office files, images, HTML and text into clean PDFs' },
  { id: 'convert-from', label: 'Convert from PDF', description: 'Export PDFs to Word, Excel, PowerPoint, images, HTML & Markdown' },
  { id: 'ocr', label: 'OCR & Extraction', description: 'Recognise scanned text, build searchable PDFs and extract tables' },
  { id: 'security', label: 'Security & Sign', description: 'Encrypt, unlock, redact permanently, sign and sanitize PDFs' },
  { id: 'edit', label: 'Edit & Enhance', description: 'Watermarks, headers, footers, Bates numbering, forms & metadata' },
  { id: 'compare', label: 'Compare & Audit', description: 'Find differences between versions and inspect accessibility' },
  { id: 'image', label: 'Image Toolbox', description: 'Compress, resize and convert images directly in the browser' },
];

export const ALL_TOOLS: ToolDefinition[] = [
  // ORGANISE
  { id: 'merge', name: 'Merge PDF', description: 'Combine multiple PDF documents into one ordered file.', category: 'organise', acceptsMultiple: true, acceptTypes: '.pdf', badge: 'Popular', iconName: 'Combine' },
  { id: 'split', name: 'Split PDF', description: 'Split a PDF by page ranges or into individual single-page PDFs (ZIP).', category: 'organise', acceptTypes: '.pdf', badge: 'Popular', iconName: 'Scissors' },
  { id: 'remove-pages', name: 'Remove PDF Pages', description: 'Delete unwanted pages cleanly by number or range.', category: 'organise', acceptTypes: '.pdf', iconName: 'Trash2' },
  { id: 'extract-pages', name: 'Extract PDF Pages', description: 'Export selected pages into a new standalone PDF document.', category: 'organise', acceptTypes: '.pdf', iconName: 'FileOutput' },
  { id: 'reorder-pages', name: 'Reorder PDF Pages', description: 'Rearrange page sequence inside the visual editor.', category: 'organise', acceptTypes: '.pdf', opensEditor: true, iconName: 'ArrowUpDown' },
  { id: 'rotate', name: 'Rotate PDF', description: 'Rotate all or selected pages by 90°, 180°, or 270°.', category: 'organise', acceptTypes: '.pdf', iconName: 'RotateCw' },
  { id: 'page-numbers', name: 'Add Page Numbers', description: 'Insert customizable page numbering in headers or footers.', category: 'organise', acceptTypes: '.pdf', iconName: 'Hash' },
  { id: 'crop', name: 'Crop PDF', description: 'Trim page margins uniformly across selected or all pages.', category: 'organise', acceptTypes: '.pdf', iconName: 'Crop' },
  { id: 'replace-pages', name: 'Replace PDF Pages', description: 'Swap a specific page with a page from another PDF.', category: 'organise', acceptsMultiple: true, acceptTypes: '.pdf', iconName: 'Replace' },
  { id: 'duplicate-pages', name: 'Duplicate PDF Pages', description: 'Clone selected pages within the same document.', category: 'organise', acceptTypes: '.pdf', iconName: 'Copy' },
  { id: 'insert-pages', name: 'Insert Pages', description: 'Insert blank pages or pages from another PDF at any position.', category: 'organise', acceptsMultiple: true, acceptTypes: '.pdf', iconName: 'FilePlus2' },
  { id: 'delete-blank-pages', name: 'Delete Blank Pages', description: 'Automatically detect and remove empty scanned pages.', category: 'organise', acceptTypes: '.pdf', badge: 'Smart', iconName: 'Eraser' },
  { id: 'pdf-to-pdfa', name: 'PDF to PDF/A', description: 'Embed archival PDF/A-1b XMP metadata and flatten forms.', category: 'organise', acceptTypes: '.pdf', iconName: 'Archive' },

  // OPTIMISE
  { id: 'compress', name: 'Compress PDF', description: 'Reduce file size using real image downsampling & stream compression.', category: 'optimise', acceptTypes: '.pdf', badge: 'Popular', iconName: 'Minimize2' },
  { id: 'repair', name: 'Repair PDF', description: 'Rebuild xref tables and normalize corrupted document structure.', category: 'optimise', acceptTypes: '.pdf', iconName: 'Wrench' },
  { id: 'optimise', name: 'Optimise PDF', description: 'Clean redundant objects, metadata and optimize object streams.', category: 'optimise', acceptTypes: '.pdf', iconName: 'Zap' },
  { id: 'optimise-images', name: 'Optimise Images', description: 'Re-encode embedded page imagery to balanced JPEG quality.', category: 'optimise', acceptTypes: '.pdf', iconName: 'ImageDown' },
  { id: 'web-optimise', name: 'Web Optimisation', description: 'Optimize PDFs to compact 120 DPI resolution for fast sharing.', category: 'optimise', acceptTypes: '.pdf', iconName: 'Globe' },
  { id: 'print-optimise', name: 'Print Optimisation', description: 'Preserve crisp 220 DPI output with clean page geometry.', category: 'optimise', acceptTypes: '.pdf', iconName: 'Printer' },

  // CONVERT TO PDF
  { id: 'word-to-pdf', name: 'Word to PDF', description: 'Convert .docx Word documents into paginated PDF files.', category: 'convert-to', acceptTypes: '.docx', badge: 'DOCX', iconName: 'FileText' },
  { id: 'excel-to-pdf', name: 'Excel to PDF', description: 'Convert .xlsx spreadsheets and .csv files into formatted PDF tables.', category: 'convert-to', acceptTypes: '.xlsx,.xls,.csv', iconName: 'Sheet' },
  { id: 'ppt-to-pdf', name: 'PowerPoint to PDF', description: 'Extract slide text/structure from .pptx decks into landscape PDF slides.', category: 'convert-to', acceptTypes: '.pptx', iconName: 'Presentation' },
  { id: 'jpg-to-pdf', name: 'JPG to PDF', description: 'Combine one or more JPG images into a crisp PDF document.', category: 'convert-to', acceptsMultiple: true, acceptTypes: '.jpg,.jpeg', iconName: 'Image' },
  { id: 'png-to-pdf', name: 'PNG to PDF', description: 'Convert PNG graphics with transparency onto white PDF sheets.', category: 'convert-to', acceptsMultiple: true, acceptTypes: '.png', iconName: 'ImagePlus' },
  { id: 'images-to-pdf', name: 'Images to PDF', description: 'Batch JPG, PNG, WEBP and GIF images into one ordered PDF.', category: 'convert-to', acceptsMultiple: true, acceptTypes: 'image/*', iconName: 'Images' },
  { id: 'html-to-pdf', name: 'HTML to PDF', description: 'Parse HTML markup into clean paginated PDF documents.', category: 'convert-to', acceptTypes: '.html,.htm', iconName: 'Code2' },
  { id: 'text-to-pdf', name: 'Text / Markdown to PDF', description: 'Convert plain text or Markdown notes into styled PDFs.', category: 'convert-to', acceptTypes: '.txt,.md', iconName: 'FileCode' },

  // CONVERT FROM PDF
  { id: 'pdf-to-word', name: 'PDF to Word', description: 'Export extracted structure and paragraphs to real .docx format.', category: 'convert-from', acceptTypes: '.pdf', badge: 'DOCX', iconName: 'FileType' },
  { id: 'pdf-to-excel', name: 'PDF to Excel', description: 'Detect columns & rows into a real multi-sheet .xlsx workbook.', category: 'convert-from', acceptTypes: '.pdf', iconName: 'Table' },
  { id: 'pdf-to-ppt', name: 'PDF to PowerPoint', description: 'Convert each PDF page into a real .pptx slide deck.', category: 'convert-from', acceptTypes: '.pdf', iconName: 'Presentation' },
  { id: 'pdf-to-jpg', name: 'PDF to JPG', description: 'Render every page to high-DPI JPG images packaged in a ZIP.', category: 'convert-from', acceptTypes: '.pdf', iconName: 'Image' },
  { id: 'pdf-to-png', name: 'PDF to PNG', description: 'Export lossless PNG renders for every page as a ZIP download.', category: 'convert-from', acceptTypes: '.pdf', iconName: 'FileImage' },
  { id: 'pdf-to-html', name: 'PDF to HTML', description: 'Generate clean standalone semantic HTML from PDF pages.', category: 'convert-from', acceptTypes: '.pdf', iconName: 'Globe' },
  { id: 'pdf-to-text', name: 'PDF to Text', description: 'Extract all readable UTF-8 text page by page.', category: 'convert-from', acceptTypes: '.pdf', iconName: 'AlignLeft' },
  { id: 'pdf-to-markdown', name: 'PDF to Markdown', description: 'Export headings, paragraphs and page dividers as Markdown.', category: 'convert-from', acceptTypes: '.pdf', iconName: 'FileCode2' },
  { id: 'pdf-to-csv', name: 'PDF to CSV', description: 'Extract tabular rows detected by horizontal coordinate alignment.', category: 'convert-from', acceptTypes: '.pdf', iconName: 'Sheet' },

  // OCR
  { id: 'ocr-pdf', name: 'OCR PDF', description: 'Run real Tesseract OCR locally to read scanned PDF pages.', category: 'ocr', acceptTypes: '.pdf', badge: 'Local AI', iconName: 'ScanText' },
  { id: 'extract-text', name: 'Extract Text', description: 'Extract selectable text or OCR text from scanned documents.', category: 'ocr', acceptTypes: '.pdf', iconName: 'Type' },
  { id: 'searchable-pdf', name: 'Searchable PDF', description: 'Embed an invisible selectable OCR text layer onto scanned pages.', category: 'ocr', acceptTypes: '.pdf', badge: 'Pro', iconName: 'SearchCode' },
  { id: 'table-extraction', name: 'Table Extraction', description: 'Reconstruct structured tables from PDF coordinates to CSV/XLSX.', category: 'ocr', acceptTypes: '.pdf', iconName: 'Table2' },

  // SECURITY
  { id: 'protect', name: 'Protect PDF', description: 'Encrypt with password & enforce print/copy/edit restrictions.', category: 'security', acceptTypes: '.pdf', badge: 'Encrypted', iconName: 'Lock' },
  { id: 'unlock', name: 'Unlock PDF', description: 'Remove password protection when you provide the authorized password.', category: 'security', acceptTypes: '.pdf', iconName: 'Unlock' },
  { id: 'redact', name: 'Redact PDF', description: 'Permanently strip underlying text/content inside redaction areas.', category: 'security', acceptTypes: '.pdf', opensEditor: true, iconName: 'EyeOff' },
  { id: 'sign', name: 'Sign PDF', description: 'Draw, type or upload signatures or apply WebCrypto digital digest.', category: 'security', acceptTypes: '.pdf', opensEditor: true, iconName: 'PenTool' },
  { id: 'validate-signatures', name: 'Validate Signatures', description: 'Inspect SHA-256 document hash and embedded signature fields.', category: 'security', acceptTypes: '.pdf', iconName: 'ShieldCheck' },
  { id: 'remove-metadata', name: 'Remove Metadata', description: 'Strip author, creator, producer, subject and hidden keywords.', category: 'security', acceptTypes: '.pdf', iconName: 'FileX' },
  { id: 'sanitize', name: 'Sanitize PDF', description: 'Remove metadata, flatten forms and clean hidden document info.', category: 'security', acceptTypes: '.pdf', iconName: 'ShieldAlert' },

  // EDIT
  { id: 'edit-pdf', name: 'Edit PDF', description: 'Open directly in the full workspace for genuine text & object editing.', category: 'edit', acceptTypes: '.pdf', opensEditor: true, badge: 'Core', iconName: 'Edit3' },
  { id: 'watermark', name: 'Add Watermark', description: 'Stamp diagonal or centered text watermarks with custom opacity.', category: 'edit', acceptTypes: '.pdf', iconName: 'Stamp' },
  { id: 'header-footer', name: 'Add Header & Footer', description: 'Apply running headers, footers, dates and filenames across pages.', category: 'edit', acceptTypes: '.pdf', iconName: 'PanelTop' },
  { id: 'bates-numbering', name: 'Bates Numbering', description: 'Apply sequential legal Bates identifiers (e.g. EX-0001).', category: 'edit', acceptTypes: '.pdf', iconName: 'ListOrdered' },
  { id: 'create-forms', name: 'Create Forms', description: 'Design interactive AcroForm fields, checkboxes and signatures.', category: 'edit', acceptTypes: '.pdf', opensEditor: true, iconName: 'FormInput' },
  { id: 'edit-metadata', name: 'Edit Metadata', description: 'Update Title, Author, Subject, Keywords and Producer fields.', category: 'edit', acceptTypes: '.pdf', iconName: 'Info' },

  // COMPARE
  { id: 'compare-pdf', name: 'Compare PDF', description: 'Side-by-side text and visual pixel diff between two PDF versions.', category: 'compare', acceptsMultiple: true, acceptTypes: '.pdf', iconName: 'GitCompare' },
  { id: 'compare-text', name: 'Compare Text', description: 'Highlight added, removed and changed words across two PDFs.', category: 'compare', acceptsMultiple: true, acceptTypes: '.pdf', iconName: 'Diff' },
  { id: 'accessibility-check', name: 'Accessibility Check', description: 'Audit OCR status, headings, bookmarks, metadata and alt text.', category: 'compare', acceptTypes: '.pdf', iconName: 'Accessibility' },

  // IMAGE TOOLBOX
  { id: 'image-compress', name: 'Compress Image', description: 'Reduce JPG/PNG/WEBP file size with live quality preview.', category: 'image', acceptTypes: 'image/*', iconName: 'Minimize2' },
  { id: 'image-resize', name: 'Resize Image', description: 'Resize images to exact pixel dimensions with aspect ratio lock.', category: 'image', acceptTypes: 'image/*', iconName: 'Maximize2' },
  { id: 'image-convert', name: 'Convert Image Format', description: 'Convert between PNG, JPG and WEBP right in your browser.', category: 'image', acceptTypes: 'image/*', iconName: 'RefreshCw' },
];
