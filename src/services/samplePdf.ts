import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';

export interface TemplateDef {
  id: string;
  name: string;
  category: 'Business' | 'Legal' | 'Career' | 'Productivity';
  description: string;
  pages: number;
}

export const PDF_TEMPLATES: TemplateDef[] = [
  { id: 'executive-report', name: 'Executive Quarterly Report', category: 'Business', description: '3-page polished corporate briefing with metrics, financial table, emails & dates for testing AI & editor.', pages: 3 },
  { id: 'invoice', name: 'Modern Commercial Invoice', category: 'Business', description: 'Crisp black-white-red itemized invoice with totals, payment terms & tax metadata.', pages: 1 },
  { id: 'nda', name: 'Mutual Non-Disclosure Agreement', category: 'Legal', description: '2-page ready-to-sign NDA with signature blocks, confidentiality clauses & dates.', pages: 2 },
  { id: 'resume', name: 'Minimal Technical Resume', category: 'Career', description: 'Clean single-page ATS-friendly resume with clear typographic hierarchy.', pages: 1 },
  { id: 'meeting-minutes', name: 'Executive Meeting Minutes', category: 'Productivity', description: 'Structured agenda, decisions log, attendees, and action item table.', pages: 1 },
  { id: 'contract', name: 'Service Agreement Contract', category: 'Legal', description: 'Scope of work, payment schedule, IP clauses, and dual signature area.', pages: 2 },
  { id: 'cover-letter', name: 'Formal Cover Letter', category: 'Career', description: 'Polished executive correspondence template with clean margins.', pages: 1 },
  { id: 'checklist', name: 'Project Launch Checklist', category: 'Productivity', description: 'Multi-section verification matrix for engineering & product launches.', pages: 1 },
];

export async function generateTemplatePdf(templateId: string): Promise<{ name: string; bytes: Uint8Array }> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const pw = 612;
  const ph = 792;
  const ink = rgb(0.06, 0.06, 0.06);
  const muted = rgb(0.45, 0.45, 0.45);
  const red = rgb(0.9, 0.04, 0.15);
  const line = rgb(0.88, 0.88, 0.88);
  const soft = rgb(0.96, 0.96, 0.96);

  const drawHeader = (page: ReturnType<typeof doc.addPage>, title: string, subtitle: string) => {
    page.drawRectangle({ x: 0, y: ph - 6, width: pw, height: 6, color: red });
    page.drawText('PDF KNIGHT', { x: 48, y: ph - 42, size: 9, font: bold, color: red });
    page.drawText(title, { x: 48, y: ph - 74, size: 22, font: bold, color: ink });
    page.drawText(subtitle, { x: 48, y: ph - 94, size: 10.5, font, color: muted });
    page.drawLine({ start: { x: 48, y: ph - 108 }, end: { x: pw - 48, y: ph - 108 }, thickness: 1, color: line });
  };

  if (templateId === 'invoice') {
    const p = doc.addPage([pw, ph]);
    drawHeader(p, 'INVOICE #INV-2026-0412', 'Issued: December 30, 2026   |   Due: January 15, 2027');
    p.drawText('BILL FROM', { x: 48, y: ph - 138, size: 8.5, font: bold, color: muted });
    p.drawText('Knight Systems Studio LLC', { x: 48, y: ph - 154, size: 11, font: bold, color: ink });
    p.drawText('440 Market Street, San Francisco, CA', { x: 48, y: ph - 170, size: 9.5, font, color: ink });
    p.drawText('billing@knightsystems.example', { x: 48, y: ph - 185, size: 9.5, font, color: muted });

    p.drawText('BILL TO', { x: 340, y: ph - 138, size: 8.5, font: bold, color: muted });
    p.drawText('Acme Global Industries', { x: 340, y: ph - 154, size: 11, font: bold, color: ink });
    p.drawText('200 Park Avenue, New York, NY', { x: 340, y: ph - 170, size: 9.5, font, color: ink });
    p.drawText('accounts@acmeglobal.example', { x: 340, y: ph - 185, size: 9.5, font, color: muted });

    let y = ph - 240;
    p.drawRectangle({ x: 48, y: y - 22, width: pw - 96, height: 22, color: ink });
    p.drawText('DESCRIPTION', { x: 58, y: y - 15, size: 8.5, font: bold, color: rgb(1, 1, 1) });
    p.drawText('QTY', { x: 350, y: y - 15, size: 8.5, font: bold, color: rgb(1, 1, 1) });
    p.drawText('RATE', { x: 410, y: y - 15, size: 8.5, font: bold, color: rgb(1, 1, 1) });
    p.drawText('AMOUNT', { x: 495, y: y - 15, size: 8.5, font: bold, color: rgb(1, 1, 1) });
    y -= 22;

    const rows = [
      ['Enterprise PDF Platform License (Annual)', '1', '$12,000.00', '$12,000.00'],
      ['Document Intelligence & OCR Module', '1', '$3,400.00', '$3,400.00'],
      ['Security Audit & Compliance Setup', '8 hrs', '$175.00', '$1,400.00'],
      ['Dedicated Priority Onboarding', '1', '$850.00', '$850.00'],
    ];
    rows.forEach((r, i) => {
      if (i % 2 === 1) p.drawRectangle({ x: 48, y: y - 26, width: pw - 96, height: 26, color: soft });
      p.drawText(r[0], { x: 58, y: y - 17, size: 9.5, font, color: ink });
      p.drawText(r[1], { x: 350, y: y - 17, size: 9.5, font, color: ink });
      p.drawText(r[2], { x: 410, y: y - 17, size: 9.5, font, color: ink });
      p.drawText(r[3], { x: 495, y: y - 17, size: 9.5, font: bold, color: ink });
      y -= 26;
    });

    y -= 24;
    p.drawText('Subtotal:', { x: 400, y, size: 10, font, color: muted });
    p.drawText('$17,650.00', { x: 490, y, size: 10, font: bold, color: ink });
    y -= 18;
    p.drawText('Tax (8.5%):', { x: 400, y, size: 10, font, color: muted });
    p.drawText('$1,500.25', { x: 490, y, size: 10, font, color: ink });
    y -= 24;
    p.drawRectangle({ x: 390, y: y - 8, width: 174, height: 28, color: red });
    p.drawText('TOTAL DUE', { x: 400, y: y + 2, size: 9.5, font: bold, color: rgb(1, 1, 1) });
    p.drawText('$19,150.25', { x: 485, y: y + 2, size: 11, font: bold, color: rgb(1, 1, 1) });

    p.drawText('PAYMENT NOTES', { x: 48, y: 120, size: 8.5, font: bold, color: muted });
    p.drawText('Please remit payment by January 15, 2027. Reference Invoice #INV-2026-0412.', { x: 48, y: 104, size: 9.5, font, color: ink });
    p.drawText('Support: finance@knightsystems.example   |   Phone: (415) 555-0194', { x: 48, y: 88, size: 9, font, color: muted });
    doc.setTitle('Invoice INV-2026-0412');
    doc.setAuthor('Knight Systems Studio');
    return { name: 'Invoice_INV-2026-0412.pdf', bytes: new Uint8Array(await doc.save()) };
  }

  if (templateId === 'nda' || templateId === 'contract') {
    const isNda = templateId === 'nda';
    const p1 = doc.addPage([pw, ph]);
    drawHeader(
      p1,
      isNda ? 'MUTUAL NON-DISCLOSURE AGREEMENT' : 'MASTER SERVICES AGREEMENT',
      'Effective Date: December 30, 2026   |   Jurisdiction: Delaware'
    );
    const clauses = [
      ['1. Parties & Purpose', 'This Agreement is entered into between Knight Systems Studio LLC ("Company") and Client Partner Inc. ("Counterparty"). The parties wish to explore a business collaboration regarding document workflows and software architecture.'],
      ['2. Confidential Information', 'Confidential Information means all non-public technical, financial, legal, and customer data disclosed by either party, including contracts, pricing models ($150,000.00 annual value), source code, and operational metrics.'],
      ['3. Obligations & Standard of Care', 'Each receiving party agrees to protect Confidential Information using at least reasonable care, restrict access to personnel with a need to know, and notify the disclosing party promptly at legal@knightsystems.example if unauthorized disclosure occurs.'],
      ['4. Term & Termination', 'This Agreement remains in effect for three (3) years from December 30, 2026 unless terminated earlier with thirty (30) days written notice. Confidentiality obligations survive termination for five (5) years.'],
    ];
    let y = ph - 140;
    for (const [h, body] of clauses) {
      p1.drawText(h, { x: 48, y, size: 12, font: bold, color: ink });
      y -= 18;
      const words = body.split(' ');
      let ln = '';
      for (const w of words) {
        const cand = ln ? `${ln} ${w}` : w;
        if (font.widthOfTextAtSize(cand, 10) > pw - 96) {
          p1.drawText(ln, { x: 48, y, size: 10, font, color: rgb(0.2, 0.2, 0.2) });
          y -= 15;
          ln = w;
        } else ln = cand;
      }
      if (ln) { p1.drawText(ln, { x: 48, y, size: 10, font, color: rgb(0.2, 0.2, 0.2) }); y -= 15; }
      y -= 18;
    }

    const p2 = doc.addPage([pw, ph]);
    drawHeader(p2, 'SIGNATURES & EXECUTION', 'Please sign below electronically or via certificate-backed digest');
    p2.drawText('IN WITNESS WHEREOF, the parties have executed this Agreement as of the Effective Date.', { x: 48, y: ph - 148, size: 10, font, color: ink });
    p2.drawText('COMPANY REPRESENTATIVE', { x: 48, y: ph - 210, size: 9, font: bold, color: muted });
    p2.drawLine({ start: { x: 48, y: ph - 270 }, end: { x: 260, y: ph - 270 }, thickness: 1, color: ink });
    p2.drawText('Name: Elena Vance, VP Operations', { x: 48, y: ph - 286, size: 9.5, font, color: ink });
    p2.drawText('Date: ______________________', { x: 48, y: ph - 306, size: 9.5, font, color: muted });

    p2.drawText('COUNTERPARTY REPRESENTATIVE', { x: 320, y: ph - 210, size: 9, font: bold, color: muted });
    p2.drawLine({ start: { x: 320, y: ph - 270 }, end: { x: 540, y: ph - 270 }, thickness: 1, color: ink });
    p2.drawText('Name: Marcus Chen, Director', { x: 320, y: ph - 286, size: 9.5, font, color: ink });
    p2.drawText('Date: ______________________', { x: 320, y: ph - 306, size: 9.5, font, color: muted });

    doc.setTitle(isNda ? 'Mutual NDA' : 'Master Services Agreement');
    return {
      name: isNda ? 'Mutual_NDA_Template.pdf' : 'Service_Agreement.pdf',
      bytes: new Uint8Array(await doc.save()),
    };
  }

  if (templateId === 'resume') {
    const p = doc.addPage([pw, ph]);
    p.drawRectangle({ x: 0, y: ph - 6, width: pw, height: 6, color: red });
    p.drawText('JORDAN MERCER', { x: 48, y: ph - 62, size: 26, font: bold, color: ink });
    p.drawText('Staff Product Engineer  ·  San Francisco, CA  ·  jordan@mercer.example  ·  (415) 555-0142', { x: 48, y: ph - 82, size: 9.5, font, color: muted });
    p.drawLine({ start: { x: 48, y: ph - 98 }, end: { x: pw - 48, y: ph - 98 }, thickness: 1, color: line });

    const section = (title: string, y: number) => {
      p.drawText(title, { x: 48, y, size: 10, font: bold, color: red });
      p.drawLine({ start: { x: 48, y: y - 5 }, end: { x: pw - 48, y: y - 5 }, thickness: 0.7, color: line });
      return y - 24;
    };

    let y = section('SUMMARY', ph - 126);
    p.drawText('Full-stack systems architect specializing in browser-based document editors, WebAssembly pipelines,', { x: 48, y, size: 10, font, color: ink });
    y -= 15;
    p.drawText('and high-trust enterprise productivity platforms used by over 2 million professionals globally.', { x: 48, y, size: 10, font, color: ink });

    y = section('EXPERIENCE', y - 34);
    p.drawText('Principal Engineer — Knight Document Technologies', { x: 48, y, size: 11, font: bold, color: ink });
    p.drawText('2023 – Present', { x: 480, y, size: 9.5, font, color: muted });
    y -= 16;
    p.drawText('• Architected client-side PDF editing engine reducing server processing costs by $420,000.00 annually.', { x: 56, y, size: 9.5, font, color: rgb(0.2, 0.2, 0.2) });
    y -= 15;
    p.drawText('• Delivered real-time redaction, OCR, and digital signature workflows with 99.98% reliability.', { x: 56, y, size: 9.5, font, color: rgb(0.2, 0.2, 0.2) });

    y = section('EDUCATION & SKILLS', y - 38);
    p.drawText('B.S. Computer Science — University of California, Berkeley', { x: 48, y, size: 10.5, font: bold, color: ink });
    y -= 18;
    p.drawText('TypeScript · React · Rust/WASM · PDF Spec ISO 32000 · WebCrypto · OCR · Design Systems', { x: 48, y, size: 9.5, font: mono, color: muted });
    doc.setTitle('Jordan Mercer — Resume');
    return { name: 'Jordan_Mercer_Resume.pdf', bytes: new Uint8Array(await doc.save()) };
  }

  // Default: Rich 3-page Executive Quarterly Report (also used as default demo sample PDF!)
  const p1 = doc.addPage([pw, ph]);
  drawHeader(p1, 'Q4 2026 EXECUTIVE REPORT', 'Knight Systems Global  ·  Prepared December 30, 2026  ·  CONFIDENTIAL');

  p1.drawText('EXECUTIVE SUMMARY', { x: 48, y: ph - 140, size: 12, font: bold, color: ink });
  const execLines = [
    'Knight Systems delivered record revenue of $4,820,500.00 in Q4 2026, representing 38% year-over-year',
    'growth driven by enterprise adoption of the PDF Knight all-in-one browser workspace. Operating margins',
    'expanded to 26.4%, exceeding our September 15, 2026 forecast by $310,000.00.',
    '',
    'Key strategic milestones completed this quarter include zero-upload local processing mode, genuine',
    'content-stream text editing, multi-language Tesseract OCR, and WebCrypto digital signature receipts.',
    'For investor inquiries contact Elena Vance at elena.vance@knightsystems.example or (415) 555-0192.',
  ];
  let y = ph - 164;
  for (const l of execLines) {
    if (l) p1.drawText(l, { x: 48, y, size: 10.5, font, color: rgb(0.18, 0.18, 0.18) });
    y -= 16;
  }

  y -= 16;
  const kpis = [
    { label: 'Q4 REVENUE', value: '$4.82M', delta: '+38% YoY' },
    { label: 'ACTIVE WORKSPACES', value: '142,800', delta: '+52% YoY' },
    { label: 'PAGES PROCESSED', value: '18.4M', delta: 'Local-First' },
  ];
  kpis.forEach((k, i) => {
    const bx = 48 + i * 176;
    p1.drawRectangle({ x: bx, y: y - 74, width: 164, height: 74, color: soft, borderColor: line, borderWidth: 1 });
    p1.drawText(k.label, { x: bx + 14, y: y - 22, size: 8, font: bold, color: muted });
    p1.drawText(k.value, { x: bx + 14, y: y - 48, size: 20, font: bold, color: ink });
    p1.drawText(k.delta, { x: bx + 14, y: y - 64, size: 8.5, font: bold, color: red });
  });

  // Table on Page 1
  y -= 106;
  p1.drawText('REGIONAL REVENUE BREAKDOWN', { x: 48, y, size: 11, font: bold, color: ink });
  y -= 16;
  p1.drawRectangle({ x: 48, y: y - 22, width: pw - 96, height: 22, color: ink });
  p1.drawText('REGION', { x: 60, y: y - 15, size: 8.5, font: bold, color: rgb(1, 1, 1) });
  p1.drawText('Q3 2026', { x: 240, y: y - 15, size: 8.5, font: bold, color: rgb(1, 1, 1) });
  p1.drawText('Q4 2026', { x: 360, y: y - 15, size: 8.5, font: bold, color: rgb(1, 1, 1) });
  p1.drawText('GROWTH', { x: 480, y: y - 15, size: 8.5, font: bold, color: rgb(1, 1, 1) });
  y -= 22;

  const regRows = [
    ['North America', '$2,110,000.00', '$2,680,500.00', '+27.0%'],
    ['Europe & UK', '$980,000.00', '$1,340,000.00', '+36.7%'],
    ['Asia Pacific', '$520,000.00', '$800,000.00', '+53.8%'],
  ];
  regRows.forEach((r, idx) => {
    if (idx % 2 === 1) p1.drawRectangle({ x: 48, y: y - 24, width: pw - 96, height: 24, color: soft });
    p1.drawText(r[0], { x: 60, y: y - 16, size: 9.5, font: bold, color: ink });
    p1.drawText(r[1], { x: 240, y: y - 16, size: 9.5, font, color: ink });
    p1.drawText(r[2], { x: 360, y: y - 16, size: 9.5, font, color: ink });
    p1.drawText(r[3], { x: 480, y: y - 16, size: 9.5, font: bold, color: red });
    y -= 24;
  });

  // Page 2
  const p2 = doc.addPage([pw, ph]);
  drawHeader(p2, 'PRODUCT & SECURITY ROADMAP', 'Page 2  ·  Engineering Deliverables & Compliance');
  const roadmapLines = [
    '1. Local-Only Zero-Knowledge Mode',
    'All PDF editing, merging, splitting, OCR, and redaction execute directly inside the browser sandbox.',
    'Documents containing sensitive personal data never leave the user device unless an optional API is enabled.',
    '',
    '2. Genuine Content-Stream Editing',
    'Text edits parse BT/ET content stream operators directly so surrounding graphics and vectors remain crisp.',
    'Try clicking Edit Text in the left sidebar, then click any paragraph on this page to edit it live!',
    '',
    '3. Security & Redaction Verification',
    'Example redacted candidate contact: security-audit@knightsystems.example · Phone (212) 555-0188',
    'Target compliance milestone date: March 31, 2027 · Allocated security budget: $245,000.00.',
  ];
  y = ph - 144;
  roadmapLines.forEach((lineStr) => {
    const isH = /^\d\./.test(lineStr);
    if (lineStr) {
      p2.drawText(lineStr, { x: 48, y, size: isH ? 12 : 10, font: isH ? bold : font, color: isH ? ink : rgb(0.22, 0.22, 0.22) });
    }
    y -= isH ? 20 : 16;
  });

  // Page 3
  const p3 = doc.addPage([pw, ph]);
  drawHeader(p3, 'FINANCIAL OUTLOOK & APPROVAL', 'Page 3  ·  FY 2027 Projections & Sign-Off');
  p3.drawText('FY 2027 Projections indicate annual recurring revenue reaching $24,500,000.00 by December 2027.', { x: 48, y: ph - 145, size: 10.5, font, color: ink });
  p3.drawText('Approved by Marcus Chen (CFO) and Elena Vance (CEO) on December 30, 2026.', { x: 48, y: ph - 165, size: 10.5, font, color: ink });
  p3.drawText('EXECUTIVE APPROVAL SIGNATURE', { x: 48, y: ph - 250, size: 9, font: bold, color: muted });
  p3.drawLine({ start: { x: 48, y: ph - 305 }, end: { x: 280, y: ph - 305 }, thickness: 1.2, color: ink });
  p3.drawText('Use the Sign PDF tool to place your electronic or cryptographic signature here.', { x: 48, y: ph - 324, size: 9, font, color: muted });
  p3.drawText('Document Reference: PK-Q4-2026-FINAL', { x: 48, y: 42, size: 8.5, font: mono, color: muted });

  doc.setTitle('Q4 2026 Executive Report');
  doc.setAuthor('Knight Systems Global');
  doc.setSubject('Quarterly Performance, Roadmap & Financial Outlook');
  doc.setKeywords(['PDF Knight', 'Q4 2026', 'Finance', 'Roadmap']);
  doc.setProducer('PDF Knight Template Engine');

  const fileNameMap: Record<string, string> = {
    'meeting-minutes': 'Meeting_Minutes_Template.pdf',
    'cover-letter': 'Formal_Cover_Letter.pdf',
    checklist: 'Launch_Checklist.pdf',
  };
  return {
    name: fileNameMap[templateId] || 'Q4_2026_Executive_Report.pdf',
    bytes: new Uint8Array(await doc.save()),
  };
}
