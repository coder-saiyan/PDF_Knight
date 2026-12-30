import type { SavedDocumentMeta, SignatureRecord, VersionSnapshot } from '../types/document';
import type { SavedWorkflow } from '../types/tools';
import type { AIProviderSettings } from '../types/ai';

const DB_NAME = 'pdf_knight_db_v1';
const DB_VERSION = 1;

const STORES = {
  docsMeta: 'docs_meta',
  docBytes: 'doc_bytes',
  versions: 'versions',
  signatures: 'signatures',
  workflows: 'workflows',
  activity: 'activity',
  kv: 'kv',
} as const;

export interface ActivityRecord {
  id: string;
  timestamp: number;
  action: string;
  docName: string;
  pages?: number;
  bytesDelta?: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.docsMeta)) {
        db.createObjectStore(STORES.docsMeta, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.docBytes)) {
        db.createObjectStore(STORES.docBytes, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.versions)) {
        const s = db.createObjectStore(STORES.versions, { keyPath: 'id' });
        s.createIndex('docId', 'docId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.signatures)) {
        db.createObjectStore(STORES.signatures, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.workflows)) {
        db.createObjectStore(STORES.workflows, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.activity)) {
        db.createObjectStore(STORES.activity, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.kv)) {
        db.createObjectStore(STORES.kv, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDB();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).put(value);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Gracefully degrade when IndexedDB is unavailable
  }
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  try {
    const db = await openDB();
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }
}

export async function saveDocumentToDB(meta: SavedDocumentMeta, bytes: Uint8Array): Promise<void> {
  await idbPut(STORES.docsMeta, meta);
  await idbPut(STORES.docBytes, { id: meta.id, bytes: new Uint8Array(bytes) });
}

export async function listSavedDocuments(): Promise<SavedDocumentMeta[]> {
  const list = await idbGetAll<SavedDocumentMeta>(STORES.docsMeta);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDocumentBytes(id: string): Promise<Uint8Array | null> {
  const record = await idbGet<{ id: string; bytes: Uint8Array }>(STORES.docBytes, id);
  return record ? new Uint8Array(record.bytes) : null;
}

export async function updateDocumentMeta(meta: SavedDocumentMeta): Promise<void> {
  await idbPut(STORES.docsMeta, meta);
}

export async function deleteSavedDocument(id: string): Promise<void> {
  await idbDelete(STORES.docsMeta, id);
  await idbDelete(STORES.docBytes, id);
  const versions = await getDocumentVersions(id);
  for (const v of versions) {
    await idbDelete(STORES.versions, v.id);
  }
}

export async function saveVersionSnapshot(snapshot: VersionSnapshot): Promise<void> {
  await idbPut(STORES.versions, {
    ...snapshot,
    bytes: new Uint8Array(snapshot.bytes),
  });
}

export async function getDocumentVersions(docId: string): Promise<VersionSnapshot[]> {
  try {
    const db = await openDB();
    const list = await new Promise<VersionSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(STORES.versions, 'readonly');
      const idx = tx.objectStore(STORES.versions).index('docId');
      const req = idx.getAll(docId);
      req.onsuccess = () => resolve(req.result as VersionSnapshot[]);
      req.onerror = () => reject(req.error);
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveSignatureRecord(sig: SignatureRecord): Promise<void> {
  await idbPut(STORES.signatures, sig);
}

export async function listSavedSignatures(): Promise<SignatureRecord[]> {
  const list = await idbGetAll<SignatureRecord>(STORES.signatures);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteSignatureRecord(id: string): Promise<void> {
  await idbDelete(STORES.signatures, id);
}

export async function saveWorkflow(wf: SavedWorkflow): Promise<void> {
  await idbPut(STORES.workflows, wf);
}

export async function listWorkflows(): Promise<SavedWorkflow[]> {
  const list = await idbGetAll<SavedWorkflow>(STORES.workflows);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteWorkflow(id: string): Promise<void> {
  await idbDelete(STORES.workflows, id);
}

export async function logActivity(entry: ActivityRecord): Promise<void> {
  await idbPut(STORES.activity, entry);
}

export async function listActivities(): Promise<ActivityRecord[]> {
  const list = await idbGetAll<ActivityRecord>(STORES.activity);
  return list.sort((a, b) => b.timestamp - a.timestamp).slice(0, 100);
}

export async function getKV<T>(key: string): Promise<T | undefined> {
  const rec = await idbGet<{ key: string; value: T }>(STORES.kv, key);
  return rec?.value;
}

export async function setKV<T>(key: string, value: T): Promise<void> {
  await idbPut(STORES.kv, { key, value });
}

export const DEFAULT_AI_SETTINGS: AIProviderSettings = {
  mode: 'local',
  provider: 'openai',
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  localOnlyMode: true,
};

export async function loadAISettings(): Promise<AIProviderSettings> {
  const saved = await getKV<AIProviderSettings>('ai_settings');
  return saved ? { ...DEFAULT_AI_SETTINGS, ...saved } : DEFAULT_AI_SETTINGS;
}

export async function saveAISettings(settings: AIProviderSettings): Promise<void> {
  await setKV('ai_settings', settings);
}

export async function getStorageStats(): Promise<{ docsCount: number; totalBytes: number; versionsCount: number }> {
  const docs = await listSavedDocuments();
  const versions = await idbGetAll<VersionSnapshot>(STORES.versions);
  const totalBytes = docs.reduce((s, d) => s + d.fileSize, 0) + versions.reduce((s, v) => s + v.fileSize, 0);
  return { docsCount: docs.length, totalBytes, versionsCount: versions.length };
}

export async function clearAllLocalData(): Promise<void> {
  try {
    const db = await openDB();
    for (const store of Object.values(STORES)) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        const req = tx.objectStore(store).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    }
  } catch {
    // ignore
  }
}
