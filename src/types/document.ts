export type AppRoute =
  | 'home'
  | 'editor'
  | 'tools'
  | 'ai'
  | 'batch'
  | 'documents'
  | 'templates'
  | 'workflows'
  | 'settings'
  | 'help';

export type EditorTool =
  | 'select'
  | 'hand'
  | 'edit-text'
  | 'add-text'
  | 'image'
  | 'shape-rect'
  | 'shape-circle'
  | 'shape-line'
  | 'shape-arrow'
  | 'shape-callout'
  | 'draw'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'note'
  | 'stamp'
  | 'link'
  | 'form-text'
  | 'form-multiline'
  | 'form-checkbox'
  | 'form-radio'
  | 'form-dropdown'
  | 'form-date'
  | 'form-signature'
  | 'form-button'
  | 'signature'
  | 'redact'
  | 'eraser';

export type ViewMode = 'continuous' | 'single' | 'two-page' | 'two-page-cover';

export type LeftSidebarTab =
  | 'thumbnails'
  | 'bookmarks'
  | 'toc'
  | 'attachments'
  | 'layers'
  | 'outline'
  | 'tools';

export interface PDFTextItem {
  id: string;
  pageIndex: number; // 0-based
  text: string;
  x: number; // PDF pt from left
  y: number; // PDF pt from bottom
  width: number;
  height: number;
  fontSize: number;
  fontName: string;
  fontFamily: 'Helvetica' | 'Times' | 'Courier';
  isBold: boolean;
  isItalic: boolean;
  color: string;
  baselineY: number;
  transform: number[];
  hasSubstitutedFont?: boolean;
}

export interface TextEditOp {
  id: string;
  pageIndex: number;
  originalText: string;
  newText: string;
  x: number;
  y: number;
  baselineY: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: 'Helvetica' | 'Times' | 'Courier';
  isBold: boolean;
  isItalic: boolean;
  color: string;
  originalFontName: string;
  deleted?: boolean;
}

export type OverlayType =
  | 'text'
  | 'image'
  | 'shape'
  | 'draw'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'note'
  | 'stamp'
  | 'signature'
  | 'link'
  | 'redact'
  | 'form';

export interface BaseOverlay {
  id: string;
  type: OverlayType;
  pageIndex: number;
  x: number; // PDF pts from left
  y: number; // PDF pts from top (for easy DOM/UI positioning; converted to bottom-up on PDF export)
  width: number;
  height: number;
  rotation: number; // degrees
  opacity: number; // 0..1
  layer: number;
  locked?: boolean;
}

export interface TextOverlay extends BaseOverlay {
  type: 'text';
  text: string;
  fontFamily: 'Helvetica' | 'Times' | 'Courier';
  fontSize: number;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
  letterSpacing: number;
  backgroundColor?: string;
}

export interface ImageOverlay extends BaseOverlay {
  type: 'image';
  dataUrl: string;
  mimeType: string;
  altText: string;
  flipX: boolean;
  flipY: boolean;
  cropTop?: number;
  cropRight?: number;
  cropBottom?: number;
  cropLeft?: number;
}

export interface ShapeOverlay extends BaseOverlay {
  type: 'shape';
  shape: 'rect' | 'circle' | 'line' | 'arrow' | 'callout';
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  text?: string;
}

export interface DrawOverlay extends BaseOverlay {
  type: 'draw';
  points: { x: number; y: number }[];
  strokeColor: string;
  strokeWidth: number;
}

export interface AnnotationOverlay extends BaseOverlay {
  type: 'highlight' | 'underline' | 'strikethrough';
  color: string;
  comment?: string;
  author?: string;
  createdAt: number;
  resolved?: boolean;
  replies?: { id: string; author: string; text: string; createdAt: number }[];
}

export interface NoteOverlay extends BaseOverlay {
  type: 'note';
  text: string;
  author: string;
  color: string;
  createdAt: number;
  resolved?: boolean;
  isOpen?: boolean;
  replies?: { id: string; author: string; text: string; createdAt: number }[];
}

export interface StampOverlay extends BaseOverlay {
  type: 'stamp';
  label: string;
  color: string;
  sublabel?: string;
}

export interface SignatureOverlay extends BaseOverlay {
  type: 'signature';
  dataUrl: string;
  signerName: string;
  method: 'draw' | 'type' | 'upload';
  kind: 'electronic' | 'certificate';
  dateStr?: string;
  certificateFingerprint?: string;
}

export interface LinkOverlay extends BaseOverlay {
  type: 'link';
  linkType: 'url' | 'page';
  url?: string;
  targetPage?: number; // 1-based
  label?: string;
}

export interface RedactOverlay extends BaseOverlay {
  type: 'redact';
  reason?: string;
  applied?: boolean;
  label?: string;
}

export interface FormFieldOverlay extends BaseOverlay {
  type: 'form';
  fieldType: 'text' | 'multiline' | 'checkbox' | 'radio' | 'dropdown' | 'date' | 'signature' | 'button';
  name: string;
  value: string;
  options?: string[];
  required?: boolean;
  placeholder?: string;
  fontSize?: number;
  checked?: boolean;
  readOnly?: boolean;
  calculation?: string;
  action?: 'reset' | 'submit';
}

export type AnyOverlay =
  | TextOverlay
  | ImageOverlay
  | ShapeOverlay
  | DrawOverlay
  | AnnotationOverlay
  | NoteOverlay
  | StampOverlay
  | SignatureOverlay
  | LinkOverlay
  | RedactOverlay
  | FormFieldOverlay;

export interface PDFBookmark {
  id: string;
  title: string;
  pageNumber: number; // 1-based
  children?: PDFBookmark[];
}

export interface PDFAttachment {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  bytes?: Uint8Array;
}

export interface PDFMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate?: string;
  modificationDate?: string;
  isEncrypted?: boolean;
  pdfVersion?: string;
  pageCount: number;
  fileSize: number;
}

export interface PageInfo {
  index: number; // 0-based
  width: number; // PDF pt
  height: number; // PDF pt
  rotation: number; // 0, 90, 180, 270
}

export interface VersionSnapshot {
  id: string;
  docId: string;
  label: string;
  createdAt: number;
  author: string;
  pageCount: number;
  fileSize: number;
  bytes: Uint8Array;
  summary: string;
}

export interface AuditEntry {
  id: string;
  timestamp: number;
  action: string;
  actor: string;
  details: string;
}

export interface SignatureRecord {
  id: string;
  name: string;
  dataUrl: string;
  method: 'draw' | 'type' | 'upload';
  isInitials?: boolean;
  createdAt: number;
}

export interface SavedDocumentMeta {
  id: string;
  name: string;
  fileSize: number;
  pageCount: number;
  createdAt: number;
  updatedAt: number;
  favorite: boolean;
  signed: boolean;
  tags: string[];
  folder: string;
  status: 'active' | 'signed' | 'draft';
  thumbnailUrl?: string;
  extractedPreview?: string;
}

export interface OpenDocumentTab {
  id: string;
  name: string;
  bytes: Uint8Array;
  originalBytes: Uint8Array;
  pageCount: number;
  pages: PageInfo[];
  metadata: PDFMetadata;
  bookmarks: PDFBookmark[];
  attachments: PDFAttachment[];
  overlays: AnyOverlay[];
  textEdits: TextEditOp[];
  history: {
    overlays: AnyOverlay[];
    textEdits: TextEditOp[];
  }[];
  historyIndex: number;
  dirty: boolean;
  lastSavedAt: number;
  currentPage: number; // 1-based
  password?: string;
  fontSubstitutions: string[];
  auditTrail: AuditEntry[];
  certificateSignatures: {
    signer: string;
    fingerprint: string;
    signedAt: number;
    algorithm: string;
    signatureHex: string;
    documentHashHex: string;
  }[];
}
