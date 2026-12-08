/**
 * Client-side binary file signature (magic bytes) verification, PDF size enforcement
 * (<= 650 KB), and canvas EXIF-stripping image re-encoding.
 *
 * Server endpoints re-verify magic bytes independently; client checks catch bad files
 * immediately before transmitting payloads or writing to Firestore.
 */

export const MAX_PDF_BYTES = 665_600; // 650 KB strict ceiling
export const MAX_IMAGE_INPUT_BYTES = 6 * 1024 * 1024;
export const MAX_OFFICE_DOC_BYTES = 9 * 1024 * 1024;
export const MAX_TEXT_DOC_BYTES = 2 * 1024 * 1024;

export type SafeImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type SafeStudyMime =
  | SafeImageMime
  | 'application/pdf'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  | 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  | 'text/plain'
  | 'text/markdown';

const SAFE_IMAGE_MIMES = new Set<string>(['image/jpeg', 'image/png', 'image/webp']);

async function readHeadBytes(blob: Blob, length = 32): Promise<Uint8Array> {
  const slice = blob.slice(0, length);
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

export function detectImageSignature(bytes: Uint8Array): SafeImageMime | null {
  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function isPdfSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

export function isZipSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 && // P
    bytes[1] === 0x4b && // K
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

function loadBitmapFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('that image could not be decoded. try a valid JPG, PNG, or WebP.'));
    };
    img.src = url;
  });
}

/**
 * Verifies real image magic bytes (JPEG/PNG/WebP), strips EXIF/camera metadata
 * by redrawing on an offscreen canvas, and re-encodes within target size.
 */
export async function sanitizeAndCompressImage(
  file: Blob,
  options?: {
    maxInputBytes?: number;
    maxDim?: number;
    maxDataUrlChars?: number;
    fillHex?: string;
    preferQuality?: number;
  }
): Promise<{ dataUrl: string; base64: string; mimeType: SafeImageMime }> {
  const maxInputBytes = options?.maxInputBytes ?? MAX_IMAGE_INPUT_BYTES;
  if (file.size === 0 || file.size > maxInputBytes) {
    throw new Error(
      `image must be under ${Math.round(maxInputBytes / (1024 * 1024))} MB.`
    );
  }
  if (file.type && !SAFE_IMAGE_MIMES.has(file.type)) {
    throw new Error('only JPEG, PNG, or WebP images are allowed.');
  }

  const head = await readHeadBytes(file, 16);
  const detectedMime = detectImageSignature(head);
  if (!detectedMime) {
    throw new Error('file content does not match a valid JPEG, PNG, or WebP image.');
  }

  const img = await loadBitmapFromBlob(file);
  const maxDataUrlChars = options?.maxDataUrlChars ?? 2_800_000;
  let dim = options?.maxDim ?? 1600;
  const fillHex = options?.fillHex ?? '#FFFFFF';

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const scale = Math.min(1, dim / Math.max(img.naturalWidth, img.naturalHeight, 1));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('image processing is unavailable in this browser.');

    ctx.fillStyle = fillHex;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const startQ = options?.preferQuality ?? 0.85;
    const quality = Math.max(0.5, startQ - attempt * 0.08);
    // Canvas toDataURL strips all EXIF, GPS, XMP, and embedded metadata
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= maxDataUrlChars) {
      const commaIdx = dataUrl.indexOf(',');
      return {
        dataUrl,
        base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
        mimeType: 'image/jpeg',
      };
    }
    dim = Math.round(dim * 0.75);
  }

  throw new Error('image is still too large after compressing — try a smaller photo.');
}

/**
 * Validates that a file is a genuine PDF (magic bytes %PDF-) and <= 650 KB,
 * then returns its raw base64 payload and data URL.
 */
export async function validateAndReadPdf(
  file: File
): Promise<{ dataUrl: string; base64: string; mimeType: 'application/pdf' }> {
  if (file.size === 0) {
    throw new Error('the selected PDF file is empty.');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error('PDFs must be at most 650 KB — try compressing the PDF or uploading an image.');
  }
  const head = await readHeadBytes(file, 8);
  if (!isPdfSignature(head)) {
    throw new Error('this file is not a valid PDF (%PDF signature missing).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('could not read the PDF file.'));
    reader.readAsDataURL(file);
  });
  const commaIdx = dataUrl.indexOf(',');
  return {
    dataUrl,
    base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
    mimeType: 'application/pdf',
  };
}

/**
 * Validates Study Lab uploads (Syllabus & PYQ papers):
 * - JPEG / PNG / WebP images (magic-byte verified + EXIF-stripped JPEG output)
 * - PDF (magic-byte verified + <= 650 KB)
 * - DOCX / PPTX (ZIP PK signature + extension verified)
 * - TXT / MD (UTF-8 without binary NUL bytes)
 */
export async function validateAndPrepareStudyFile(file: File): Promise<{
  name: string;
  mimeType: SafeStudyMime;
  dataBase64: string;
}> {
  const lowerName = file.name.toLowerCase();
  const head = await readHeadBytes(file, 32);

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const pdf = await validateAndReadPdf(file);
    return {
      name: file.name,
      mimeType: 'application/pdf',
      dataBase64: pdf.base64,
    };
  }

  if (
    lowerName.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    if (file.size === 0 || file.size > MAX_OFFICE_DOC_BYTES) {
      throw new Error('DOCX file must be under 9 MB.');
    }
    if (!isZipSignature(head)) {
      throw new Error('that .docx file failed signature verification.');
    }
    const base64 = await readFileAsBase64Raw(file);
    return {
      name: file.name,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      dataBase64: base64,
    };
  }

  if (
    lowerName.endsWith('.pptx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    if (file.size === 0 || file.size > MAX_OFFICE_DOC_BYTES) {
      throw new Error('PPTX file must be under 9 MB.');
    }
    if (!isZipSignature(head)) {
      throw new Error('that .pptx file failed signature verification.');
    }
    const base64 = await readFileAsBase64Raw(file);
    return {
      name: file.name,
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      dataBase64: base64,
    };
  }

  if (
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.md') ||
    file.type === 'text/plain' ||
    file.type === 'text/markdown'
  ) {
    if (file.size === 0 || file.size > MAX_TEXT_DOC_BYTES) {
      throw new Error('text or markdown files must be under 2 MB.');
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    if (buf.includes(0x00)) {
      throw new Error('binary content is not allowed in text uploads.');
    }
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch {
      throw new Error('text file must be valid UTF-8.');
    }
    const base64 = await readFileAsBase64Raw(file);
    return {
      name: file.name,
      mimeType: lowerName.endsWith('.md') ? 'text/markdown' : 'text/plain',
      dataBase64: base64,
    };
  }

  // Otherwise must be a verified JPEG, PNG, or WebP image (GIF/SVG rejected)
  if (detectImageSignature(head)) {
    const img = await sanitizeAndCompressImage(file, {
      maxInputBytes: MAX_IMAGE_INPUT_BYTES,
      maxDim: 1800,
      maxDataUrlChars: 3_500_000,
    });
    return {
      name: file.name,
      mimeType: img.mimeType,
      dataBase64: img.base64,
    };
  }

  throw new Error('unsupported or mismatched file. use JPEG, PNG, WebP, PDF (<= 650 KB), DOCX, PPTX, TXT, or MD.');
}

function readFileAsBase64Raw(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}
