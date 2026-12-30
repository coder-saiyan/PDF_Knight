export type ToolCategory =
  | 'organise'
  | 'optimise'
  | 'convert-to'
  | 'convert-from'
  | 'ocr'
  | 'security'
  | 'edit'
  | 'compare'
  | 'image';

export type ToolId =
  | 'merge'
  | 'split'
  | 'remove-pages'
  | 'extract-pages'
  | 'reorder-pages'
  | 'rotate'
  | 'page-numbers'
  | 'crop'
  | 'replace-pages'
  | 'duplicate-pages'
  | 'insert-pages'
  | 'delete-blank-pages'
  | 'pdf-to-pdfa'
  | 'compress'
  | 'repair'
  | 'optimise'
  | 'optimise-images'
  | 'web-optimise'
  | 'print-optimise'
  | 'word-to-pdf'
  | 'excel-to-pdf'
  | 'ppt-to-pdf'
  | 'jpg-to-pdf'
  | 'png-to-pdf'
  | 'images-to-pdf'
  | 'html-to-pdf'
  | 'text-to-pdf'
  | 'pdf-to-word'
  | 'pdf-to-excel'
  | 'pdf-to-ppt'
  | 'pdf-to-jpg'
  | 'pdf-to-png'
  | 'pdf-to-html'
  | 'pdf-to-text'
  | 'pdf-to-markdown'
  | 'pdf-to-csv'
  | 'ocr-pdf'
  | 'extract-text'
  | 'searchable-pdf'
  | 'table-extraction'
  | 'protect'
  | 'unlock'
  | 'redact'
  | 'sign'
  | 'validate-signatures'
  | 'remove-metadata'
  | 'sanitize'
  | 'edit-pdf'
  | 'watermark'
  | 'header-footer'
  | 'bates-numbering'
  | 'create-forms'
  | 'edit-metadata'
  | 'compare-pdf'
  | 'compare-text'
  | 'accessibility-check'
  | 'image-compress'
  | 'image-resize'
  | 'image-convert';

export interface ToolDefinition {
  id: ToolId;
  name: string;
  description: string;
  category: ToolCategory;
  acceptsMultiple?: boolean;
  acceptTypes?: string;
  opensEditor?: boolean;
  badge?: string;
  iconName: string;
}

export interface WorkflowStep {
  id: string;
  type:
    | 'ocr'
    | 'watermark'
    | 'page-numbers'
    | 'rotate'
    | 'compress'
    | 'remove-metadata'
    | 'delete-blank-pages'
    | 'protect'
    | 'extract-first-page'
    | 'pdf-to-text';
  label: string;
  config: Record<string, string | number | boolean>;
}

export interface SavedWorkflow {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
  createdAt: number;
  lastRunAt?: number;
}
