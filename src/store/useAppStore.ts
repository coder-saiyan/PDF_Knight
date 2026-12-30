import { create } from 'zustand';
import type {
  AnyOverlay,
  AppRoute,
  EditorTool,
  LeftSidebarTab,
  OpenDocumentTab,
  SavedDocumentMeta,
  TextEditOp,
  ViewMode,
} from '../types/document';
import type { AIProviderSettings } from '../types/ai';
import type { ToolId } from '../types/tools';
import {
  DEFAULT_AI_SETTINGS,
  listSavedDocuments,
  loadAISettings,
  logActivity,
  saveAISettings,
  saveDocumentToDB,
  saveVersionSnapshot,
} from '../services/storage';
import {
  extractAttachmentsInfo,
  extractBookmarks,
  extractPagesInfo,
  extractPdfMetadata,
  loadPdfDocument,
  renderPageThumbnail,
} from '../services/pdfRenderer';
import { exportEditedPdf } from '../services/pdfEngine';
import { cloneBytes, uid } from '../services/pdfUtils';

export interface ToastItem {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
}

export interface LoadingState {
  active: boolean;
  label: string;
  detail?: string;
  progress?: number; // real 0..100 when known, undefined for indeterminate scan
}

export interface UserProfile {
  signedIn: boolean;
  name: string;
  email: string;
  role: 'Guest Mode' | 'Pro Local Workspace';
}

interface AppState {
  route: AppRoute;
  setRoute: (route: AppRoute) => void;

  // Open document tabs
  tabs: OpenDocumentTab[];
  activeTabId: string | null;
  getActiveTab: () => OpenDocumentTab | null;

  // Saved library metadata
  savedDocs: SavedDocumentMeta[];
  refreshSavedDocs: () => Promise<void>;

  // Editor state
  activeTool: EditorTool;
  setActiveTool: (tool: EditorTool) => void;
  leftSidebarTab: LeftSidebarTab;
  setLeftSidebarTab: (tab: LeftSidebarTab) => void;
  leftSidebarOpen: boolean;
  setLeftSidebarOpen: (open: boolean) => void;
  rightInspectorOpen: boolean;
  setRightInspectorOpen: (open: boolean) => void;
  aiPanelOpen: boolean;
  setAiPanelOpen: (open: boolean) => void;

  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  zoom: number;
  setZoom: (z: number) => void;
  rotationOffset: number;
  setRotationOffset: (deg: number) => void;
  showAnnotations: boolean;
  setShowAnnotations: (show: boolean) => void;

  selectedOverlayId: string | null;
  setSelectedOverlayId: (id: string | null) => void;
  selectedPageIndices: number[];
  setSelectedPageIndices: (indices: number[]) => void;

  // Tool styling defaults
  drawColor: string;
  setDrawColor: (c: string) => void;
  drawWidth: number;
  setDrawWidth: (w: number) => void;
  highlightColor: string;
  setHighlightColor: (c: string) => void;
  stampLabel: string;
  setStampLabel: (s: string) => void;

  // Modals & Overlays
  uploadModalOpen: boolean;
  setUploadModalOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  activeToolModal: ToolId | null;
  setActiveToolModal: (id: ToolId | null) => void;
  signatureModalOpen: boolean;
  setSignatureModalOpen: (open: boolean) => void;
  versionHistoryOpen: boolean;
  setVersionHistoryOpen: (open: boolean) => void;
  docPropertiesOpen: boolean;
  setDocPropertiesOpen: (open: boolean) => void;
  compareModalOpen: boolean;
  setCompareModalOpen: (open: boolean) => void;
  findReplaceOpen: boolean;
  setFindReplaceOpen: (open: boolean) => void;
  pageToolsOpen: boolean;
  setPageToolsOpen: (open: boolean) => void;

  // Feedback & Loader
  loading: LoadingState;
  setLoading: (l: LoadingState) => void;
  toasts: ToastItem[];
  pushToast: (t: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // AI & User settings
  aiSettings: AIProviderSettings;
  updateAISettings: (patch: Partial<AIProviderSettings>) => Promise<void>;
  initApp: () => Promise<void>;
  user: UserProfile;
  setUser: (u: UserProfile) => void;

  // Document actions
  openPdfBytes: (bytes: Uint8Array, name: string, existingId?: string, password?: string) => Promise<OpenDocumentTab | null>;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  setCurrentPage: (pageNum: number) => void;
  replaceActiveTabBytes: (bytes: Uint8Array, reason: string, newName?: string) => Promise<void>;

  // Overlays & Genuine Text Edits with Undo/Redo
  addOverlay: (overlay: AnyOverlay) => void;
  updateOverlay: (id: string, patch: Partial<AnyOverlay>, commitHistory?: boolean) => void;
  deleteOverlay: (id: string) => void;
  addTextEdit: (edit: TextEditOp) => void;
  removeTextEdit: (id: string) => void;
  undo: () => void;
  redo: () => void;

  // Save, Compile & Version Snapshot
  saveActiveDocument: (label?: string) => Promise<Uint8Array | null>;
  revertActiveDocument: () => Promise<void>;
  addBookmark: (title: string, pageNumber: number) => void;
  removeBookmark: (id: string) => void;
  addAuditEntry: (action: string, details: string) => void;
}

function pushHistory(tab: OpenDocumentTab, overlays: AnyOverlay[], textEdits: TextEditOp[]) {
  const sliced = tab.history.slice(0, tab.historyIndex + 1);
  sliced.push({
    overlays: structuredClone(overlays),
    textEdits: structuredClone(textEdits),
  });
  const capped = sliced.slice(-40);
  return { history: capped, historyIndex: capped.length - 1 };
}

export const useAppStore = create<AppState>((set, get) => ({
  route: 'home',
  setRoute: (route) => set({ route }),

  tabs: [],
  activeTabId: null,
  getActiveTab: () => {
    const { tabs, activeTabId } = get();
    return tabs.find((t) => t.id === activeTabId) || tabs[0] || null;
  },

  savedDocs: [],
  refreshSavedDocs: async () => {
    const list = await listSavedDocuments();
    set({ savedDocs: list });
  },

  activeTool: 'select',
  setActiveTool: (activeTool) => set({ activeTool }),
  leftSidebarTab: 'thumbnails',
  setLeftSidebarTab: (leftSidebarTab) => set({ leftSidebarTab }),
  leftSidebarOpen: true,
  setLeftSidebarOpen: (leftSidebarOpen) => set({ leftSidebarOpen }),
  rightInspectorOpen: true,
  setRightInspectorOpen: (rightInspectorOpen) => set({ rightInspectorOpen }),
  aiPanelOpen: false,
  setAiPanelOpen: (aiPanelOpen) => set({ aiPanelOpen }),

  viewMode: 'continuous',
  setViewMode: (viewMode) => set({ viewMode }),
  zoom: 1.0,
  setZoom: (z) => set({ zoom: Math.max(0.35, Math.min(3.5, Number(z.toFixed(2)))) }),
  rotationOffset: 0,
  setRotationOffset: (deg) => set({ rotationOffset: ((deg % 360) + 360) % 360 }),
  showAnnotations: true,
  setShowAnnotations: (showAnnotations) => set({ showAnnotations }),

  selectedOverlayId: null,
  setSelectedOverlayId: (selectedOverlayId) => set({ selectedOverlayId }),
  selectedPageIndices: [],
  setSelectedPageIndices: (selectedPageIndices) => set({ selectedPageIndices }),

  drawColor: '#E50925',
  setDrawColor: (drawColor) => set({ drawColor }),
  drawWidth: 2.5,
  setDrawWidth: (drawWidth) => set({ drawWidth }),
  highlightColor: '#FFEB3B',
  setHighlightColor: (highlightColor) => set({ highlightColor }),
  stampLabel: 'APPROVED',
  setStampLabel: (stampLabel) => set({ stampLabel }),

  uploadModalOpen: false,
  setUploadModalOpen: (uploadModalOpen) => set({ uploadModalOpen }),
  commandPaletteOpen: false,
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  activeToolModal: null,
  setActiveToolModal: (activeToolModal) => set({ activeToolModal }),
  signatureModalOpen: false,
  setSignatureModalOpen: (signatureModalOpen) => set({ signatureModalOpen }),
  versionHistoryOpen: false,
  setVersionHistoryOpen: (versionHistoryOpen) => set({ versionHistoryOpen }),
  docPropertiesOpen: false,
  setDocPropertiesOpen: (docPropertiesOpen) => set({ docPropertiesOpen }),
  compareModalOpen: false,
  setCompareModalOpen: (compareModalOpen) => set({ compareModalOpen }),
  findReplaceOpen: false,
  setFindReplaceOpen: (findReplaceOpen) => set({ findReplaceOpen }),
  pageToolsOpen: false,
  setPageToolsOpen: (pageToolsOpen) => set({ pageToolsOpen }),

  loading: { active: false, label: '' },
  setLoading: (loading) => set({ loading }),

  toasts: [],
  pushToast: (t) => {
    const id = uid('toast');
    set((s) => ({ toasts: [...s.toasts.slice(-4), { ...t, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),

  aiSettings: DEFAULT_AI_SETTINGS,
  updateAISettings: async (patch) => {
    const next = { ...get().aiSettings, ...patch };
    set({ aiSettings: next });
    await saveAISettings(next);
  },

  initApp: async () => {
    const [docs, ai] = await Promise.all([listSavedDocuments(), loadAISettings()]);
    set({ savedDocs: docs, aiSettings: ai });
  },

  user: {
    signedIn: false,
    name: 'Guest Workspace',
    email: 'local@pdfknight.app',
    role: 'Guest Mode',
  },
  setUser: (user) => set({ user }),

  openPdfBytes: async (bytes, name, existingId, password) => {
    set({ loading: { active: true, label: 'Loading document', detail: name, progress: 20 } });
    try {
      const safeBytes = cloneBytes(bytes);
      const pdf = await loadPdfDocument(safeBytes, password);
      set({ loading: { active: true, label: 'Rendering pages', detail: `${pdf.numPages} page(s) detected`, progress: 55 } });
      const [pages, metadata, bookmarks, attachments, thumbnailUrl] = await Promise.all([
        extractPagesInfo(pdf),
        extractPdfMetadata(pdf, safeBytes.byteLength, Boolean(password)),
        extractBookmarks(pdf),
        extractAttachmentsInfo(pdf),
        renderPageThumbnail(pdf, 1, 180).catch(() => ''),
      ]);
      await pdf.destroy();

      const id = existingId || uid('doc');
      const now = Date.now();
      const tab: OpenDocumentTab = {
        id,
        name,
        bytes: safeBytes,
        originalBytes: cloneBytes(safeBytes),
        pageCount: pages.length,
        pages,
        metadata,
        bookmarks,
        attachments,
        overlays: [],
        textEdits: [],
        history: [{ overlays: [], textEdits: [] }],
        historyIndex: 0,
        dirty: false,
        lastSavedAt: now,
        currentPage: 1,
        password,
        fontSubstitutions: [],
        auditTrail: [
          {
            id: uid('aud'),
            timestamp: now,
            action: 'OPENED',
            actor: get().user.name,
            details: `Opened ${name} (${pages.length} page${pages.length === 1 ? '' : 's'})`,
          },
        ],
        certificateSignatures: [],
      };

      // Persist in IndexedDB for instant recent-docs recovery
      const meta: SavedDocumentMeta = {
        id,
        name,
        fileSize: safeBytes.byteLength,
        pageCount: pages.length,
        createdAt: now,
        updatedAt: now,
        favorite: false,
        signed: false,
        tags: [],
        folder: 'My Documents',
        status: 'active',
        thumbnailUrl,
      };
      await saveDocumentToDB(meta, safeBytes);
      await saveVersionSnapshot({
        id: uid('ver'),
        docId: id,
        label: 'Original',
        createdAt: now,
        author: get().user.name,
        pageCount: pages.length,
        fileSize: safeBytes.byteLength,
        bytes: safeBytes,
        summary: 'Initial document upload',
      });
      await logActivity({ id: uid('act'), timestamp: now, action: 'Opened Document', docName: name, pages: pages.length });
      await get().refreshSavedDocs();

      set((s) => {
        const exists = s.tabs.some((t) => t.id === id);
        return {
          tabs: exists ? s.tabs.map((t) => (t.id === id ? tab : t)) : [...s.tabs, tab],
          activeTabId: id,
          route: 'editor',
          selectedOverlayId: null,
          selectedPageIndices: [],
          uploadModalOpen: false,
          rotationOffset: 0,
          loading: { active: false, label: '' },
        };
      });

      get().pushToast({
        type: 'success',
        title: `Opened ${name}`,
        message: `${pages.length} page${pages.length === 1 ? '' : 's'} ready in local workspace`,
      });
      return tab;
    } catch (err) {
      set({ loading: { active: false, label: '' } });
      const msg = err instanceof Error ? err.message : String(err);
      get().pushToast({
        type: 'error',
        title: /password/i.test(msg) ? 'Password required' : 'Could not open PDF',
        message: msg,
      });
      return null;
    }
  },

  closeTab: (id) => {
    set((s) => {
      const next = s.tabs.filter((t) => t.id !== id);
      const nextActive = s.activeTabId === id ? (next[next.length - 1]?.id || null) : s.activeTabId;
      return {
        tabs: next,
        activeTabId: nextActive,
        route: next.length === 0 ? 'home' : s.route,
        selectedOverlayId: null,
      };
    });
  },

  setActiveTab: (id) => set({ activeTabId: id, selectedOverlayId: null, selectedPageIndices: [] }),

  setCurrentPage: (pageNum) =>
    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.id === s.activeTabId
          ? { ...t, currentPage: Math.max(1, Math.min(pageNum, t.pageCount)) }
          : t
      ),
    })),

  replaceActiveTabBytes: async (bytes, reason, newName) => {
    const active = get().getActiveTab();
    if (!active) return;
    set({ loading: { active: true, label: 'Updating document', detail: reason } });
    try {
      const safeBytes = cloneBytes(bytes);
      const pdf = await loadPdfDocument(safeBytes, active.password);
      const [pages, metadata, thumbnailUrl] = await Promise.all([
        extractPagesInfo(pdf),
        extractPdfMetadata(pdf, safeBytes.byteLength, Boolean(active.password)),
        renderPageThumbnail(pdf, 1, 180).catch(() => ''),
      ]);
      await pdf.destroy();

      const now = Date.now();
      const docName = newName || active.name;
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === active.id
            ? {
                ...t,
                name: docName,
                bytes: safeBytes,
                pageCount: pages.length,
                pages,
                metadata,
                overlays: [],
                textEdits: [],
                history: [{ overlays: [], textEdits: [] }],
                historyIndex: 0,
                dirty: false,
                lastSavedAt: now,
                currentPage: Math.min(t.currentPage, pages.length),
                auditTrail: [
                  ...t.auditTrail,
                  { id: uid('aud'), timestamp: now, action: 'UPDATED', actor: s.user.name, details: reason },
                ],
              }
            : t
        ),
        selectedOverlayId: null,
        selectedPageIndices: [],
        loading: { active: false, label: '' },
      }));

      await saveVersionSnapshot({
        id: uid('ver'),
        docId: active.id,
        label: reason,
        createdAt: now,
        author: get().user.name,
        pageCount: pages.length,
        fileSize: safeBytes.byteLength,
        bytes: safeBytes,
        summary: reason,
      });

      const existingMeta = get().savedDocs.find((d) => d.id === active.id);
      await saveDocumentToDB(
        {
          id: active.id,
          name: docName,
          fileSize: safeBytes.byteLength,
          pageCount: pages.length,
          createdAt: existingMeta?.createdAt || now,
          updatedAt: now,
          favorite: existingMeta?.favorite || false,
          signed: existingMeta?.signed || /sign/i.test(reason),
          tags: existingMeta?.tags || [],
          folder: existingMeta?.folder || 'My Documents',
          status: /sign/i.test(reason) ? 'signed' : 'active',
          thumbnailUrl: thumbnailUrl || existingMeta?.thumbnailUrl,
        },
        safeBytes
      );
      await logActivity({ id: uid('act'), timestamp: now, action: reason, docName, pages: pages.length });
      await get().refreshSavedDocs();
      get().pushToast({ type: 'success', title: reason, message: `${pages.length} page(s) updated` });
    } catch (err) {
      set({ loading: { active: false, label: '' } });
      get().pushToast({ type: 'error', title: 'Operation failed', message: err instanceof Error ? err.message : String(err) });
    }
  },

  addOverlay: (overlay) =>
    set((s) => ({
      selectedOverlayId: overlay.id,
      tabs: s.tabs.map((t) => {
        if (t.id !== s.activeTabId) return t;
        const overlays = [...t.overlays, overlay];
        const h = pushHistory(t, overlays, t.textEdits);
        return { ...t, overlays, ...h, dirty: true };
      }),
    })),

  updateOverlay: (id, patch, commitHistory = false) =>
    set((s) => ({
      tabs: s.tabs.map((t) => {
        if (t.id !== s.activeTabId) return t;
        const overlays = t.overlays.map((o) => (o.id === id ? ({ ...o, ...patch } as AnyOverlay) : o));
        const h = commitHistory ? pushHistory(t, overlays, t.textEdits) : {};
        return { ...t, overlays, ...h, dirty: true };
      }),
    })),

  deleteOverlay: (id) =>
    set((s) => ({
      selectedOverlayId: s.selectedOverlayId === id ? null : s.selectedOverlayId,
      tabs: s.tabs.map((t) => {
        if (t.id !== s.activeTabId) return t;
        const overlays = t.overlays.filter((o) => o.id !== id);
        const h = pushHistory(t, overlays, t.textEdits);
        return { ...t, overlays, ...h, dirty: true };
      }),
    })),

  addTextEdit: (edit) =>
    set((s) => ({
      tabs: s.tabs.map((t) => {
        if (t.id !== s.activeTabId) return t;
        const existingIdx = t.textEdits.findIndex(
          (e) => e.pageIndex === edit.pageIndex && e.id === edit.id
        );
        const textEdits =
          existingIdx >= 0
            ? t.textEdits.map((e, i) => (i === existingIdx ? edit : e))
            : [...t.textEdits, edit];
        const h = pushHistory(t, t.overlays, textEdits);
        return { ...t, textEdits, ...h, dirty: true };
      }),
    })),

  removeTextEdit: (id) =>
    set((s) => ({
      tabs: s.tabs.map((t) => {
        if (t.id !== s.activeTabId) return t;
        const textEdits = t.textEdits.filter((e) => e.id !== id);
        const h = pushHistory(t, t.overlays, textEdits);
        return { ...t, textEdits, ...h, dirty: true };
      }),
    })),

  undo: () =>
    set((s) => ({
      tabs: s.tabs.map((t) => {
        if (t.id !== s.activeTabId || t.historyIndex <= 0) return t;
        const nextIdx = t.historyIndex - 1;
        const snap = t.history[nextIdx];
        return {
          ...t,
          historyIndex: nextIdx,
          overlays: structuredClone(snap.overlays),
          textEdits: structuredClone(snap.textEdits),
          dirty: nextIdx > 0,
        };
      }),
    })),

  redo: () =>
    set((s) => ({
      tabs: s.tabs.map((t) => {
        if (t.id !== s.activeTabId || t.historyIndex >= t.history.length - 1) return t;
        const nextIdx = t.historyIndex + 1;
        const snap = t.history[nextIdx];
        return {
          ...t,
          historyIndex: nextIdx,
          overlays: structuredClone(snap.overlays),
          textEdits: structuredClone(snap.textEdits),
          dirty: true,
        };
      }),
    })),

  saveActiveDocument: async (label = 'Saved changes') => {
    const active = get().getActiveTab();
    if (!active) return null;
    if (!active.dirty && active.overlays.length === 0 && active.textEdits.length === 0) {
      return active.bytes;
    }
    set({ loading: { active: true, label: 'Saving changes', detail: 'Writing genuine PDF structure...', progress: 50 } });
    try {
      const { bytes, fontNotices } = await exportEditedPdf(active.bytes, active.overlays, active.textEdits);
      await get().replaceActiveTabBytes(bytes, label);
      if (fontNotices.length > 0) {
        set((s) => ({
          tabs: s.tabs.map((t) =>
            t.id === active.id
              ? { ...t, fontSubstitutions: Array.from(new Set([...t.fontSubstitutions, ...fontNotices])) }
              : t
          ),
        }));
        get().pushToast({
          type: 'warning',
          title: 'Font substitution applied',
          message: fontNotices[0],
        });
      }
      return bytes;
    } catch (err) {
      set({ loading: { active: false, label: '' } });
      get().pushToast({
        type: 'error',
        title: 'Save failed',
        message: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  },

  revertActiveDocument: async () => {
    const active = get().getActiveTab();
    if (!active) return;
    await get().replaceActiveTabBytes(active.originalBytes, 'Reverted to original');
  },

  addBookmark: (title, pageNumber) =>
    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.id === s.activeTabId
          ? { ...t, bookmarks: [...t.bookmarks, { id: uid('bm'), title, pageNumber }] }
          : t
      ),
    })),

  removeBookmark: (id) =>
    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.id === s.activeTabId
          ? { ...t, bookmarks: t.bookmarks.filter((b) => b.id !== id) }
          : t
      ),
    })),

  addAuditEntry: (action, details) =>
    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.id === s.activeTabId
          ? {
              ...t,
              auditTrail: [
                ...t.auditTrail,
                { id: uid('aud'), timestamp: Date.now(), action, actor: s.user.name, details },
              ],
            }
          : t
      ),
    })),
}));
