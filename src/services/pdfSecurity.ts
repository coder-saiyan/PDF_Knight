import { PDFDocument } from '@cantoo/pdf-lib';
import { bytesToHex } from './pdfUtils';

export interface PDFPermissionOptions {
  printing: boolean;
  modifying: boolean;
  copying: boolean;
  annotating: boolean;
  fillingForms: boolean;
  contentAccessibility: boolean;
  documentAssembly: boolean;
}

export const DEFAULT_PERMISSIONS: PDFPermissionOptions = {
  printing: true,
  modifying: false,
  copying: false,
  annotating: true,
  fillingForms: true,
  contentAccessibility: true,
  documentAssembly: false,
};

/**
 * Encrypts a PDF with a real standard PDF security handler (RC4-128 / V2 via @cantoo/pdf-lib).
 * Verified readable by PDF.js / Adobe Acrobat / Preview with the userPassword.
 */
export async function protectPdf(
  bytes: Uint8Array,
  userPassword: string,
  ownerPassword: string,
  permissions: Partial<PDFPermissionOptions> = DEFAULT_PERMISSIONS
): Promise<Uint8Array> {
  if (!userPassword && !ownerPassword) {
    throw new Error('Please provide at least a user password or owner password.');
  }
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  doc.encrypt({
    userPassword: userPassword || ownerPassword,
    ownerPassword: ownerPassword || userPassword,
    permissions: {
      printing: permissions.printing === false ? false : 'highResolution',
      modifying: Boolean(permissions.modifying),
      copying: Boolean(permissions.copying),
      annotating: permissions.annotating !== false,
      fillingForms: permissions.fillingForms !== false,
      contentAccessibility: permissions.contentAccessibility !== false,
      documentAssembly: Boolean(permissions.documentAssembly),
    },
  });
  return new Uint8Array(await doc.save({ useObjectStreams: false }));
}

/**
 * Unlocks an encrypted PDF when the authorized password is supplied, producing an unencrypted copy.
 */
export async function unlockPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { password });
  // Copy all pages into a fresh unencrypted document
  const clean = await PDFDocument.create();
  const copied = await clean.copyPages(doc, doc.getPageIndices());
  for (const p of copied) clean.addPage(p);
  const title = doc.getTitle();
  if (title) clean.setTitle(title);
  clean.setProducer('PDF Knight');
  return new Uint8Array(await clean.save({ useObjectStreams: true }));
}

export async function isPdfEncrypted(bytes: Uint8Array): Promise<boolean> {
  try {
    await PDFDocument.load(bytes, { ignoreEncryption: false });
    return false;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return /encrypt|password/i.test(msg);
  }
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.slice());
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer as ArrayBuffer);
  return bytesToHex(new Uint8Array(digest));
}

export interface CertificateSignatureReceipt {
  signer: string;
  fingerprint: string;
  signedAt: number;
  algorithm: string;
  signatureHex: string;
  documentHashHex: string;
  publicKeyJwk: JsonWebKey;
}

/**
 * Creates a real cryptographic ECDSA P-256 SHA-256 digital signature receipt over the PDF bytes
 * using the browser WebCrypto API. Clearly distinguished from visual electronic signatures.
 */
export async function createCryptographicSignature(
  bytes: Uint8Array,
  signerName: string
): Promise<CertificateSignatureReceipt> {
  const documentHashHex = await computeSha256Hex(bytes);
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const copy = new Uint8Array(bytes.slice());
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keyPair.privateKey,
    copy.buffer as ArrayBuffer
  );
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const spki = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  const fpDigest = await crypto.subtle.digest('SHA-256', spki);
  const fingerprint = bytesToHex(new Uint8Array(fpDigest)).slice(0, 24).toUpperCase().replace(/(.{4})/g, '$1:').slice(0, -1);

  return {
    signer: signerName || 'PDF Knight Signer',
    fingerprint,
    signedAt: Date.now(),
    algorithm: 'ECDSA-P256-SHA256',
    signatureHex: bytesToHex(new Uint8Array(sigBuf)),
    documentHashHex,
    publicKeyJwk,
  };
}

export async function verifyCryptographicSignature(
  bytes: Uint8Array,
  receipt: { signatureHex: string; publicKeyJwk?: JsonWebKey; documentHashHex: string }
): Promise<{ valid: boolean; currentHashHex: string; hashMatch: boolean }> {
  const currentHashHex = await computeSha256Hex(bytes);
  const hashMatch = currentHashHex === receipt.documentHashHex;
  if (!receipt.publicKeyJwk) {
    return { valid: hashMatch, currentHashHex, hashMatch };
  }
  try {
    const pubKey = await crypto.subtle.importKey(
      'jwk',
      receipt.publicKeyJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const sigBytes = new Uint8Array(
      receipt.signatureHex.match(/.{1,2}/g)?.map((b) => parseInt(b, 16)) || []
    );
    const copy = new Uint8Array(bytes.slice());
    const verified = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sigBytes,
      copy.buffer as ArrayBuffer
    );
    return { valid: verified && hashMatch, currentHashHex, hashMatch };
  } catch {
    return { valid: false, currentHashHex, hashMatch };
  }
}
