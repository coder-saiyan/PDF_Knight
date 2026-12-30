import type {
  AICitation,
  AIEditProposal,
  AIMessage,
  AIProviderSettings,
  ConfidentialFinding,
  ExtractedEntities,
} from '../types/ai';
import type { PDFTextItem } from '../types/document';
import { isValidLuhn, uid } from './pdfUtils';

export interface IndexedPage {
  pageNumber: number;
  text: string;
  items: PDFTextItem[];
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'this', 'that', 'these',
  'those', 'it', 'its', 'as', 'if', 'not', 'no', 'we', 'you', 'they', 'he', 'she', 'what', 'which',
  'who', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'more', 'most', 'some', 'such',
  'about', 'into', 'than', 'then', 'there', 'their', 'pdf', 'document', 'page', 'please', 'find', 'me',
]);

function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9$€£₹.%-]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

function splitSentences(text: string): string[] {
  return (text || '')
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
}

/**
 * Genuine TF/IDF extractive summarizer over real document pages.
 */
export function generateLocalSummary(pages: IndexedPage[], maxSentences = 6): { summary: string; citations: AICitation[] } {
  const allSentences: { page: number; text: string; tokens: string[] }[] = [];
  const docFreq = new Map<string, number>();

  for (const p of pages) {
    for (const s of splitSentences(p.text)) {
      const toks = tokenize(s);
      if (toks.length < 3) continue;
      allSentences.push({ page: p.pageNumber, text: s, tokens: toks });
      const unique = new Set(toks);
      for (const t of unique) docFreq.set(t, (docFreq.get(t) || 0) + 1);
    }
  }

  if (!allSentences.length) {
    return {
      summary: 'No selectable text was found in this document to summarize. Run OCR first if this is a scanned PDF.',
      citations: [],
    };
  }

  const N = allSentences.length;
  const scored = allSentences.map((s, idx) => {
    let score = 0;
    for (const t of s.tokens) {
      const idf = Math.log(1 + N / (1 + (docFreq.get(t) || 1)));
      score += idf;
    }
    // Slight preference for early executive/intro sentences and moderate length
    const posBoost = idx < 3 ? 1.25 : 1.0;
    const lenNorm = Math.sqrt(Math.max(4, s.tokens.length));
    return { ...s, idx, score: (score / lenNorm) * posBoost };
  });

  const top = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx);

  const summary =
    `### Document Summary (${pages.length} page${pages.length === 1 ? '' : 's'})\n\n` +
    top.map((s) => `- **Page ${s.page}:** ${s.text}`).join('\n');

  return {
    summary,
    citations: top.map((s) => ({
      pageNumber: s.page,
      snippet: s.text.slice(0, 140),
      score: Number(s.score.toFixed(2)),
    })),
  };
}

export function extractEntities(pages: IndexedPage[]): ExtractedEntities {
  const fullText = pages.map((p) => p.text).join('\n');
  const uniq = (arr: string[]) => Array.from(new Set(arr.map((x) => x.trim()).filter(Boolean))).slice(0, 40);

  const dates = uniq(
    fullText.match(
      /\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})\b/gi
    ) || []
  );
  const amounts = uniq(
    fullText.match(
      /(?:[$€£₹]\s?\d{1,3}(?:[,\s]\d{3})*(?:\.\d{2})?|\b\d{1,3}(?:,\d{3})+(?:\.\d{2})\s?(?:USD|EUR|GBP|INR)?)/g
    ) || []
  );
  const emails = uniq(fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []);
  const phones = uniq(fullText.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g) || []);
  const urls = uniq(fullText.match(/https?:\/\/[^\s)>,;]+/gi) || []);
  const names = uniq(
    (fullText.match(/\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/g) || []).filter(
      (n) => !/^(Page|Table|Figure|Section|Total|Invoice|Terms|Date|Amount|Summary|Next|Dear|Best|Kind|Please)/i.test(n)
    )
  ).slice(0, 20);

  const headings: { page: number; text: string }[] = [];
  for (const p of pages) {
    const avg = p.items.length ? p.items.reduce((s, it) => s + it.fontSize, 0) / p.items.length : 11;
    const seen = new Set<string>();
    for (const it of p.items) {
      if (it.fontSize > avg * 1.28 && it.text.trim().length > 2 && it.text.trim().length < 90) {
        const t = it.text.trim();
        if (!seen.has(t)) {
          seen.add(t);
          headings.push({ page: p.pageNumber, text: t });
        }
      }
    }
  }

  return { dates, amounts, emails, phones, urls, names, headings: headings.slice(0, 30) };
}

export function detectConfidentialInfo(pages: IndexedPage[]): ConfidentialFinding[] {
  const patterns: { type: ConfidentialFinding['type']; regex: RegExp; severity: 'high' | 'medium'; validate?: (m: string) => boolean }[] = [
    { type: 'SSN', regex: /\b\d{3}-\d{2}-\d{4}\b/g, severity: 'high' },
    { type: 'Credit Card', regex: /\b(?:\d[ -]*?){13,19}\b/g, severity: 'high', validate: (m) => isValidLuhn(m) },
    { type: 'API Key', regex: /\b(?:sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,})\b/g, severity: 'high' },
    { type: 'IBAN', regex: /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g, severity: 'high' },
    { type: 'Email', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, severity: 'medium' },
    { type: 'Phone', regex: /(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g, severity: 'medium' },
    { type: 'IP Address', regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, severity: 'medium' },
  ];

  const findings: ConfidentialFinding[] = [];
  const seen = new Set<string>();

  for (const p of pages) {
    for (const item of p.items) {
      for (const pat of patterns) {
        const matches = item.text.match(pat.regex) || [];
        for (const m of matches) {
          if (pat.validate && !pat.validate(m)) continue;
          const key = `${p.pageNumber}:${pat.type}:${m}`;
          if (seen.has(key)) continue;
          seen.add(key);
          findings.push({
            id: uid('pii'),
            type: pat.type,
            value: m,
            pageIndex: p.pageNumber - 1,
            x: item.x,
            y: item.y,
            width: Math.max(item.width, 32),
            height: Math.max(item.height, item.fontSize * 1.15),
            severity: pat.severity,
          });
        }
      }
    }
  }
  return findings;
}

export function classifyDocument(pages: IndexedPage[]): string {
  const full = pages.map((p) => p.text).join(' ').toLowerCase();
  if (/invoice|amount due|subtotal|bill to|tax id|due date/.test(full)) return 'Invoice / Financial Statement';
  if (/non-disclosure|nda|confidential information|receiving party|disclosing party/.test(full)) return 'Legal / NDA Agreement';
  if (/agreement|whereas|hereinafter|jurisdiction|indemnif|termination/.test(full)) return 'Contract / Legal Document';
  if (/experience|education|skills|resume|curriculum vitae/.test(full)) return 'Resume / CV';
  if (/meeting minutes|attendees|action items|agenda/.test(full)) return 'Meeting Minutes';
  if (/quarterly|revenue|ebitda|forecast|executive summary|kpi/.test(full)) return 'Business Report';
  if (/abstract|methodology|references|conclusion|et al/.test(full)) return 'Research Paper / Academic';
  return 'General Document';
}

export function generateFlashcardsAndQuiz(pages: IndexedPage[]): string {
  const lines: string[] = ['### Generated Study Quiz & Flashcards\n'];
  const candidates = pages.flatMap((p) =>
    splitSentences(p.text)
      .filter((s) => s.length >= 35 && s.length <= 200)
      .map((s) => ({ page: p.pageNumber, text: s }))
  );

  const defMatches = candidates.filter((c) => /\b(?:is|are|refers to|means|defined as|includes|provides)\b/i.test(c.text)).slice(0, 5);
  const pool = defMatches.length ? defMatches : candidates.slice(0, 5);

  if (!pool.length) return 'Not enough readable text to generate quiz questions.';

  pool.forEach((c, idx) => {
    const parts = c.text.split(/\b(?:is|are|refers to|means|defined as|includes|provides)\b/i);
    const topic = parts[0]?.trim().slice(0, 60) || `Point ${idx + 1}`;
    lines.push(`**Q${idx + 1}.** What does the document state about *"${topic}"*? *(Page ${c.page})*`);
    lines.push(`> **Answer:** ${c.text}\n`);
  });

  return lines.join('\n');
}

function findMatchingItems(pages: IndexedPage[], queryOrRegex: string | RegExp): AIEditProposal['matches'] {
  const out: AIEditProposal['matches'] = [];
  const regex = typeof queryOrRegex === 'string'
    ? new RegExp(queryOrRegex.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
    : queryOrRegex;

  for (const p of pages) {
    for (const item of p.items) {
      regex.lastIndex = 0;
      if (regex.test(item.text)) {
        out.push({
          pageIndex: item.pageIndex,
          text: item.text,
          x: item.x,
          y: item.y,
          width: Math.max(item.width, 16),
          height: Math.max(item.height, item.fontSize * 1.15),
          baselineY: item.baselineY,
          fontSize: item.fontSize,
          fontFamily: item.fontFamily,
          isBold: item.isBold,
          isItalic: item.isItalic,
          color: item.color,
          originalFontName: item.fontName,
        });
      }
    }
  }
  return out;
}

function retrieveRelevantChunks(pages: IndexedPage[], query: string, topK = 5): AICitation[] {
  const qTokens = tokenize(query);
  if (!qTokens.length) return [];

  const chunks: { page: number; text: string; tokens: string[] }[] = [];
  for (const p of pages) {
    for (const s of splitSentences(p.text)) {
      chunks.push({ page: p.pageNumber, text: s, tokens: tokenize(s) });
    }
  }

  return chunks
    .map((c) => {
      let score = 0;
      const lower = c.text.toLowerCase();
      for (const qt of qTokens) {
        if (lower.includes(qt)) score += 2.2;
        score += c.tokens.filter((t) => t === qt).length * 1.5;
      }
      return { pageNumber: c.page, snippet: c.text, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

/**
 * Optional real LLM API call (OpenAI-compatible / Gemini / Anthropic) when the user opts into API mode.
 */
async function callLiveLLM(
  prompt: string,
  contextText: string,
  settings: AIProviderSettings
): Promise<string> {
  if (!settings.apiKey?.trim()) {
    throw new Error('No API key configured. Switch to Local Intelligence mode or enter your API key in Settings.');
  }

  const systemPrompt =
    'You are PDF Knight AI, a precise document intelligence assistant. Answer strictly using the provided document text and ALWAYS cite page numbers (e.g., [Page 2]). Never invent facts not in the document.';
  const trimmedCtx = contextText.slice(0, 24000);

  if (settings.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.model || 'gemini-2.0-flash')}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nDOCUMENT:\n${trimmedCtx}\n\nQUESTION: ${prompt}` }] }],
      }),
    });
    if (!res.ok) throw new Error(`Gemini API error (${res.status})`);
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response returned.';
  }

  if (settings.provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: settings.model || 'claude-3-5-sonnet-latest',
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: `DOCUMENT:\n${trimmedCtx}\n\nQUESTION: ${prompt}` }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API error (${res.status})`);
    const data = await res.json();
    return data?.content?.[0]?.text || 'No response returned.';
  }

  // OpenAI or OpenAI-compatible custom endpoint
  const base = (settings.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `DOCUMENT:\n${trimmedCtx}\n\nQUESTION: ${prompt}` },
      ],
      temperature: 0.2,
    }),
  });
  if (!res.ok) throw new Error(`LLM API error (${res.status})`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || 'No response returned.';
}

export async function processAIPrompt(
  prompt: string,
  pages: IndexedPage[],
  settings: AIProviderSettings
): Promise<AIMessage> {
  const q = prompt.trim();
  const lower = q.toLowerCase();

  // Check if user requested an actionable edit command FIRST (works locally with real preview!)
  const replaceMatch = q.match(/replace\s+(?:all\s+(?:occurrences\s+of\s+)?)?["']?(.+?)["']?\s+with\s+["']?(.+?)["']?$/i);
  if (replaceMatch) {
    const target = replaceMatch[1].trim();
    const replacement = replaceMatch[2].trim();
    const matches = findMatchingItems(pages, target);
    const proposal: AIEditProposal = {
      id: uid('prop'),
      type: 'replace',
      title: `Replace "${target}" → "${replacement}"`,
      description: `Found ${matches.length} occurrence(s) across the document. Review and click Apply to write genuine content-stream edits.`,
      targetText: target,
      replacementText: replacement,
      matches,
    };
    return {
      id: uid('ai'),
      role: 'assistant',
      content: matches.length
        ? `I found **${matches.length}** occurrence(s) of **"${target}"**. Preview the proposed edit below before applying — your original file is never overwritten silently.`
        : `No exact matches for **"${target}"** were found in selectable PDF text.`,
      createdAt: Date.now(),
      engine: 'local-nlp',
      proposal: matches.length ? proposal : undefined,
      citations: matches.slice(0, 5).map((m) => ({ pageNumber: m.pageIndex + 1, snippet: m.text, score: 1 })),
    };
  }

  if (/highlight.*(?:amount|financial|money|price|currency|\$)/.test(lower)) {
    const matches = findMatchingItems(pages, /(?:[$€£₹]\s?\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/g);
    const proposal: AIEditProposal = {
      id: uid('prop'),
      type: 'highlight',
      title: `Highlight ${matches.length} financial amount(s)`,
      description: 'Adds non-destructive yellow highlight annotations over every detected currency figure.',
      matches,
    };
    return {
      id: uid('ai'),
      role: 'assistant',
      content: matches.length
        ? `Found **${matches.length}** financial amount(s). Click **Apply Proposal** below to highlight them all across your document.`
        : 'No currency amounts detected in this PDF.',
      createdAt: Date.now(),
      engine: 'local-nlp',
      proposal: matches.length ? proposal : undefined,
    };
  }

  if (/confidential|sensitive|pii|secret|ssn|credit card|redact/.test(lower)) {
    const findings = detectConfidentialInfo(pages);
    const proposal: AIEditProposal | undefined = findings.length
      ? {
          id: uid('prop'),
          type: 'redact',
          title: `Mark ${findings.length} confidential item(s) for redaction`,
          description: 'Places redaction boxes over detected sensitive items so you can permanently redact them when ready.',
          matches: findings.map((f) => ({
            pageIndex: f.pageIndex,
            text: `${f.type}: ${f.value}`,
            x: f.x,
            y: f.y,
            width: f.width,
            height: f.height,
            baselineY: f.y,
            fontSize: 10,
            fontFamily: 'Helvetica',
            isBold: false,
            isItalic: false,
            color: '#101010',
            originalFontName: 'Helvetica',
          })),
        }
      : undefined;
    return {
      id: uid('ai'),
      role: 'assistant',
      content: findings.length
        ? `### Confidential Information Scan\n\nDetected **${findings.length}** potentially sensitive item(s):\n` +
          findings
            .slice(0, 15)
            .map((f) => `- **${f.type}** (${f.severity.toUpperCase()}) on Page ${f.pageIndex + 1}: \`${f.value}\``)
            .join('\n')
        : 'No emails, phone numbers, SSNs, IBANs, API keys, or Luhn-valid credit cards were detected.',
      createdAt: Date.now(),
      engine: 'local-nlp',
      proposal,
    };
  }

  // If live LLM API is explicitly configured & local-only mode is disabled, use it!
  if (settings.mode === 'api' && !settings.localOnlyMode && settings.apiKey.trim()) {
    try {
      const ctx = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
      const reply = await callLiveLLM(q, ctx, settings);
      const citations = retrieveRelevantChunks(pages, q, 4);
      return {
        id: uid('ai'),
        role: 'assistant',
        content: reply,
        createdAt: Date.now(),
        engine: 'llm-api',
        citations,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        id: uid('ai'),
        role: 'assistant',
        content: `Live AI API request failed: ${msg}\n\nFalling back to **Local Document Intelligence** below.`,
        createdAt: Date.now(),
        engine: 'local-nlp',
        citations: retrieveRelevantChunks(pages, q, 4),
      };
    }
  }

  // Real Local Deterministic Document Intelligence (never fake!)
  if (/summar|overview|tldr|tl;dr|key points/.test(lower)) {
    const { summary, citations } = generateLocalSummary(pages, 6);
    const docType = classifyDocument(pages);
    return {
      id: uid('ai'),
      role: 'assistant',
      content: `**Detected Type:** ${docType}\n\n${summary}`,
      createdAt: Date.now(),
      engine: 'local-nlp',
      citations,
    };
  }

  if (/quiz|question|flashcard|test me/.test(lower)) {
    return {
      id: uid('ai'),
      role: 'assistant',
      content: generateFlashcardsAndQuiz(pages),
      createdAt: Date.now(),
      engine: 'local-nlp',
    };
  }

  if (/email|date|amount|financial|money|phone|url|name|extract|entit/.test(lower)) {
    const ent = extractEntities(pages);
    const sections: string[] = ['### Extracted Entities\n'];
    if (/date/.test(lower) || !/email|amount|financial|money|phone|url|name/.test(lower)) {
      sections.push(`**Dates (${ent.dates.length}):** ${ent.dates.length ? ent.dates.join(', ') : 'None found'}`);
    }
    if (/amount|financial|money/.test(lower) || !/email|date|phone|url|name/.test(lower)) {
      sections.push(`**Financial Figures (${ent.amounts.length}):** ${ent.amounts.length ? ent.amounts.join(', ') : 'None found'}`);
    }
    if (/email/.test(lower) || !/date|amount|financial|money|phone|url|name/.test(lower)) {
      sections.push(`**Emails (${ent.emails.length}):** ${ent.emails.length ? ent.emails.join(', ') : 'None found'}`);
    }
    if (/phone/.test(lower) || !/date|amount|financial|money|email|url|name/.test(lower)) {
      sections.push(`**Phone Numbers (${ent.phones.length}):** ${ent.phones.length ? ent.phones.join(', ') : 'None found'}`);
    }
    if (/url/.test(lower) || !/date|amount|financial|money|email|phone|name/.test(lower)) {
      sections.push(`**URLs (${ent.urls.length}):** ${ent.urls.length ? ent.urls.join(', ') : 'None found'}`);
    }
    if (/name/.test(lower) || !/date|amount|financial|money|email|phone|url/.test(lower)) {
      sections.push(`**Names / Entities (${ent.names.length}):** ${ent.names.length ? ent.names.join(', ') : 'None found'}`);
    }
    return {
      id: uid('ai'),
      role: 'assistant',
      content: sections.join('\n\n'),
      createdAt: Date.now(),
      engine: 'local-nlp',
    };
  }

  if (/outline|toc|heading|structure/.test(lower)) {
    const ent = extractEntities(pages);
    return {
      id: uid('ai'),
      role: 'assistant',
      content: ent.headings.length
        ? `### Document Outline\n\n${ent.headings.map((h) => `- **Page ${h.page}:** ${h.text}`).join('\n')}`
        : 'No distinct heading font sizes detected. Try viewing page thumbnails or running OCR.',
      createdAt: Date.now(),
      engine: 'local-nlp',
    };
  }

  // Specific page question ("explain page 2")
  const pageAsk = lower.match(/page\s+(\d+)/);
  if (pageAsk) {
    const pNum = parseInt(pageAsk[1], 10);
    const target = pages.find((p) => p.pageNumber === pNum);
    if (!target) {
      return {
        id: uid('ai'),
        role: 'assistant',
        content: `Page ${pNum} does not exist. This document has **${pages.length}** page(s).`,
        createdAt: Date.now(),
        engine: 'local-nlp',
      };
    }
    const { summary, citations } = generateLocalSummary([target], 4);
    return {
      id: uid('ai'),
      role: 'assistant',
      content: `### Page ${pNum} Analysis\n\n${summary}\n\n*Characters:* ${target.text.length} · *Text elements:* ${target.items.length}`,
      createdAt: Date.now(),
      engine: 'local-nlp',
      citations,
    };
  }

  // General BM25/keyword retrieval directly grounded in actual PDF text
  const hits = retrieveRelevantChunks(pages, q, 5);
  if (hits.length) {
    return {
      id: uid('ai'),
      role: 'assistant',
      content:
        `### Matching Passages *(Local Search)*\n\n` +
        hits.map((h) => `- **Page ${h.pageNumber}:** ${h.snippet}`).join('\n') +
        `\n\n*Tip: Connect an OpenAI / Gemini / Anthropic API key in Settings to enable deep generative Q&A and translation while keeping Local-Only mode available anytime.*`,
      createdAt: Date.now(),
      engine: 'local-nlp',
      citations: hits,
    };
  }

  return {
    id: uid('ai'),
    role: 'assistant',
    content:
      `No direct passages matched **"${q}"** in the ${pages.length}-page document.\n\nTry commands like:\n- *"Summarise this PDF"*\n- *"Extract all financial figures and emails"*\n- *"Find confidential information"*\n- *"Replace 2025 with 2026"*\n- *"Highlight all financial amounts"*\n- *"Generate a quiz from this PDF"*\n- *"Explain page 2"*`,
    createdAt: Date.now(),
    engine: 'local-nlp',
  };
}

export function speakTextSummary(text: string): { supported: boolean; stop: () => void } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { supported: false, stop: () => {} };
  }
  window.speechSynthesis.cancel();
  const clean = text.replace(/[#*`>_]/g, '').replace(/\n+/g, '. ');
  const utter = new SpeechSynthesisUtterance(clean);
  utter.rate = 1.02;
  window.speechSynthesis.speak(utter);
  return {
    supported: true,
    stop: () => window.speechSynthesis.cancel(),
  };
}
