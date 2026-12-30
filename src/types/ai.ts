export interface AICitation {
  pageNumber: number;
  snippet: string;
  score: number;
}

export interface AIEditProposal {
  id: string;
  type: 'replace' | 'highlight' | 'redact' | 'note' | 'extract-download';
  title: string;
  description: string;
  targetText?: string;
  replacementText?: string;
  matches: {
    pageIndex: number;
    text: string;
    x: number;
    y: number;
    width: number;
    height: number;
    baselineY: number;
    fontSize: number;
    fontFamily: 'Helvetica' | 'Times' | 'Courier';
    isBold: boolean;
    isItalic: boolean;
    color: string;
    originalFontName: string;
  }[];
  applied?: boolean;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: number;
  citations?: AICitation[];
  proposal?: AIEditProposal;
  engine?: 'local-nlp' | 'llm-api';
  isStreaming?: boolean;
}

export interface AIProviderSettings {
  mode: 'local' | 'api';
  provider: 'openai' | 'gemini' | 'anthropic' | 'custom';
  apiKey: string;
  baseUrl: string;
  model: string;
  localOnlyMode: boolean;
}

export interface ConfidentialFinding {
  id: string;
  type: 'Email' | 'Phone' | 'SSN' | 'Credit Card' | 'API Key' | 'IBAN' | 'IP Address' | 'Date of Birth';
  value: string;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  severity: 'high' | 'medium';
}

export interface ExtractedEntities {
  dates: string[];
  amounts: string[];
  emails: string[];
  phones: string[];
  urls: string[];
  names: string[];
  headings: { page: number; text: string }[];
}
