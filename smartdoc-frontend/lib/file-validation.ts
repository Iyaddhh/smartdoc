import { formatBytes } from "./format";

export const IMAGE_EXTS = [".jpg", ".jpeg", ".png"];
export const MAX_IMAGE_MB = 12;
export const MAX_DOC_MB = 35;
export const MAX_PPTX_MB = 100;
export const MAX_IMAGE_DIM_PX = 10000;

/** FR-12: batas per proses. User = tools privat; Guest = tools publik tanpa riwayat. */
export type UploadLimits = { doc: number; image: number; pptx: number; total: number };
export const USER_LIMITS: UploadLimits = { doc: MAX_DOC_MB, image: MAX_IMAGE_MB, pptx: MAX_PPTX_MB, total: MAX_DOC_MB };
export const GUEST_LIMITS: UploadLimits = { doc: 10, image: 5, pptx: 25, total: 10 };

export function uploadLimits(guest = false): UploadLimits {
  return guest ? GUEST_LIMITS : USER_LIMITS;
}
export const MAX_MULTI_IMAGES = 50;

export function getExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot < 0 ? "" : filename.slice(dot).toLowerCase();
}

export function isImageFile(filename: string): boolean {
  return IMAGE_EXTS.includes(getExtension(filename));
}

export async function validateUpload(file: File, options: { accept?: string; maxSizeMB?: number; allowLargePptx?: boolean; guest?: boolean } = {}): Promise<{ valid: boolean; error?: string }> {
  const ext = getExtension(file.name);
  const invalid = (error: string) => ({ valid: false, error });
  if (!file.size) return invalid(`Berkas "${file.name}" kosong (0 bytes).`);
  if (options.accept && !options.accept.split(",").map((value) => value.trim().toLowerCase()).includes(ext)) {
    return invalid(`Format file "${ext}" tidak didukung. Format yang diterima: ${options.accept.split(",").join(", ")}`);
  }
  const limits = uploadLimits(options.guest);
  const categoryLimit = isImageFile(file.name) ? limits.image : ext === ".pptx" && options.allowLargePptx ? limits.pptx : [".pdf", ".docx", ".xlsx", ".pptx"].includes(ext) ? limits.doc : Infinity;
  const limit = Math.min(options.maxSizeMB ?? Infinity, categoryLimit);
  if (file.size > limit * 1024 * 1024) return invalid(`Ukuran "${file.name}" (${formatBytes(file.size)}) melebihi batas maksimal ${limit} MB.`);
  if (!isImageFile(file.name)) return { valid: true };
  return new Promise((resolve) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image.width > MAX_IMAGE_DIM_PX || image.height > MAX_IMAGE_DIM_PX
        ? invalid(`Dimensi gambar (${image.width}x${image.height}px) melebihi batas maksimum ${MAX_IMAGE_DIM_PX}px.`)
        : { valid: true });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(invalid(`Berkas "${file.name}" tidak dapat dibaca atau corrupt.`));
    };
    image.src = url;
  });
}


export function totalSize(files: readonly File[]): number {
  return files.reduce((sum, file) => sum + file.size, 0);
}

/** Limits for a set of files; each file has already passed validateUpload. */
export function fileSetError(files: readonly File[], guest: boolean): string {
  const { total } = uploadLimits(guest);
  if (files.length > MAX_MULTI_IMAGES) return `Paling banyak ${MAX_MULTI_IMAGES} berkas dalam satu proses.`;
  if (files.length > 1 && totalSize(files) > total * 1024 * 1024) return `Total berkas ${formatBytes(totalSize(files))}. Batas satu proses ${total} MB.`;
  return "";
}
