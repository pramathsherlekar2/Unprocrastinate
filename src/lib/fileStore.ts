import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  detectImageSignature,
  MAX_PDF_BYTES,
  sanitizeAndCompressImage,
  validateAndReadPdf,
} from './fileSecurity';
import { db } from './firebase';

/**
 * Small-file storage in Firestore.
 *
 * AI Studio "Starter tier" Firebase projects don't include Cloud Storage, so
 * profile photos and certificates are saved as compressed data URLs in
 * users/{uid}/files/{fileId}. A Firestore document is capped at ~1 MB.
 */

export const MAX_STORED_FILE_CHARS = 950_000;
export const FILE_REF_PREFIX = 'file:';

type StoredContentType = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
const SAFE_DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,/i;

/** Re-encodes an image as EXIF-stripped JPEG, shrinking it until it fits in a Firestore doc. */
export async function compressImageToDataUrl(blob: Blob, maxDim: number): Promise<string> {
  const bytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  if (!detectImageSignature(bytes)) {
    throw new Error('Use a valid JPEG, PNG, or WebP image.');
  }
  const { dataUrl } = await sanitizeAndCompressImage(blob, {
    maxDim,
    maxDataUrlChars: MAX_STORED_FILE_CHARS,
    preferQuality: 0.85,
  });
  return dataUrl;
}

export async function saveUserFile(
  uid: string,
  fileId: string,
  dataUrl: string,
  name: string
): Promise<string> {
  if (!SAFE_DATA_URL_RE.test(dataUrl)) {
    throw new Error('Unsupported file format.');
  }
  if (dataUrl.length > MAX_STORED_FILE_CHARS) {
    throw new Error('That file is too large to save (max 650 KB for PDFs).');
  }
  const contentType = dataUrl.slice(5, dataUrl.indexOf(';')) as StoredContentType;
  await setDoc(doc(db, 'users', uid, 'files', fileId), {
    dataUrl,
    name: name.slice(0, 200),
    contentType,
    size: dataUrl.length,
    createdAt: serverTimestamp(),
  });
  return fileId;
}

/** Validates real file magic bytes and turns an uploaded image or PDF (<= 650 KB) into a data URL for Firestore. */
export async function prepareFileForStore(file: File): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error('PDFs must be at most 650 KB. Try a photo or screenshot instead.');
    }
    const { dataUrl } = await validateAndReadPdf(file);
    if (dataUrl.length > MAX_STORED_FILE_CHARS) {
      throw new Error('PDFs must be at most 650 KB. Try a photo or screenshot instead.');
    }
    return dataUrl;
  }
  if (
    file.type === 'image/jpeg' ||
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    file.type.startsWith('image/')
  ) {
    return compressImageToDataUrl(file, 1600);
  }
  throw new Error('Use an image (JPG, PNG, WebP) or a PDF (max 650 KB).');
}

export async function deleteUserFile(uid: string, fileId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'files', fileId));
}

export function isStoredFileRef(url: string | null | undefined): url is string {
  return typeof url === 'string' && url.startsWith(FILE_REF_PREFIX);
}

/** Opens a stored file (or a safe https/http URL) in a new tab. */
export async function openStoredFile(uid: string, url: string): Promise<void> {
  if (!url.startsWith(FILE_REF_PREFIX)) {
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      throw new Error('Blocked unsafe file URL.');
    }
    window.open(trimmed, '_blank', 'noopener,noreferrer');
    return;
  }
  const fileId = url.slice(FILE_REF_PREFIX.length);
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(fileId)) {
    throw new Error('Invalid file reference.');
  }
  // Open the tab first so pop-up blockers allow it, then fill it in
  const tab = window.open('', '_blank', 'noopener,noreferrer');
  const snap = await getDoc(doc(db, 'users', uid, 'files', fileId));
  const dataUrl = snap.exists() ? (snap.data().dataUrl as string) : null;
  if (!dataUrl || !SAFE_DATA_URL_RE.test(dataUrl)) {
    tab?.close();
    throw new Error('That file could not be found or is invalid.');
  }
  const blob = await (await fetch(dataUrl)).blob();
  const blobUrl = URL.createObjectURL(blob);
  if (tab) tab.location.href = blobUrl;
  else window.open(blobUrl, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}
