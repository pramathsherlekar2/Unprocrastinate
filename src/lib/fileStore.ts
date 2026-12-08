import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file.'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That image could not be opened.'));
    };
    img.src = url;
  });
}

/** Re-encodes an image as JPEG, shrinking it until it fits in a Firestore doc. */
export async function compressImageToDataUrl(blob: Blob, maxDim: number): Promise<string> {
  const img = await loadImage(blob);
  let dim = maxDim;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const scale = Math.min(1, dim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image compression is not supported in this browser.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const quality = attempt < 3 ? 0.85 - attempt * 0.1 : 0.6;
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= MAX_STORED_FILE_CHARS) return dataUrl;
    dim = Math.round(dim * 0.75);
  }
  throw new Error('That image is too large even after compressing. Try a smaller one.');
}

export async function saveUserFile(
  uid: string,
  fileId: string,
  dataUrl: string,
  name: string
): Promise<string> {
  if (dataUrl.length > MAX_STORED_FILE_CHARS) {
    throw new Error('That file is too large to save (max about 650 KB for PDFs).');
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

/** Turns an uploaded image or PDF into a data URL that fits in Firestore. */
export async function prepareFileForStore(file: File): Promise<string> {
  if (file.type.startsWith('image/')) {
    return compressImageToDataUrl(file, 1600);
  }
  if (file.type === 'application/pdf') {
    const dataUrl = await blobToDataUrl(file);
    if (dataUrl.length > MAX_STORED_FILE_CHARS) {
      throw new Error('PDFs must be under about 650 KB. Try a photo or screenshot of the certificate instead.');
    }
    return dataUrl;
  }
  throw new Error('Use an image (JPG, PNG, WebP) or a PDF.');
}

export async function deleteUserFile(uid: string, fileId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'files', fileId));
}

export function isStoredFileRef(url: string | null | undefined): url is string {
  return typeof url === 'string' && url.startsWith(FILE_REF_PREFIX);
}

/** Opens a stored file (or a normal https URL) in a new tab. */
export async function openStoredFile(uid: string, url: string): Promise<void> {
  if (!isStoredFileRef(url)) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  // Open the tab first so pop-up blockers allow it, then fill it in
  const tab = window.open('', '_blank');
  const snap = await getDoc(doc(db, 'users', uid, 'files', url.slice(FILE_REF_PREFIX.length)));
  const dataUrl = snap.exists() ? (snap.data().dataUrl as string) : null;
  if (!dataUrl) {
    tab?.close();
    throw new Error('That file could not be found.');
  }
  const blob = await (await fetch(dataUrl)).blob();
  const blobUrl = URL.createObjectURL(blob);
  if (tab) tab.location.href = blobUrl;
  else window.open(blobUrl, '_blank');
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}
