import { getExtension, isImageFile } from "./file-validation";

export interface FileThumbnail { src: string; pages: number }

const PAGE_LIMIT = 50;
const thumbnails = new WeakMap<File, Promise<FileThumbnail | null>>();
let queue: Promise<unknown> = Promise.resolve();
let engine: Promise<typeof import("pdfjs-dist")> | undefined;

/** PDF.js is large, so it is only downloaded when a PDF has to be shown. */
function loadEngine() {
  engine ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
    return pdfjs;
  }).catch((error) => { engine = undefined; throw error; });
  return engine;
}

async function openPdf(file: File) {
  const pdfjs = await loadEngine();
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
}

type Task = Awaited<ReturnType<typeof openPdf>>;

async function drawPage(document: Awaited<Task["promise"]>, number: number, width: number) {
  const page = await document.getPage(number);
  const size = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / size.width });
  const canvas = window.document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  const src = canvas.toDataURL("image/jpeg", 0.8);
  canvas.width = canvas.height = 0;
  page.cleanup();
  return src;
}

async function createThumbnail(file: File): Promise<FileThumbnail | null> {
  if (isImageFile(file.name)) {
    const picture = await createImageBitmap(file, { resizeWidth: 180, resizeQuality: "medium" });
    const canvas = document.createElement("canvas");
    canvas.width = picture.width; canvas.height = picture.height;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0); picture.close();
    return { src: canvas.toDataURL("image/jpeg", 0.8), pages: 1 };
  }
  if (getExtension(file.name) !== ".pdf") return null;
  const task = await openPdf(file);
  try {
    const document = await task.promise;
    return { src: await drawPage(document, 1, 180), pages: document.numPages };
  } finally { void task.destroy(); }
}

/** First page of a chosen file, made on this device. Null when it has no preview here, such as Office or locked PDFs. */
export function fileThumbnail(file: File): Promise<FileThumbnail | null> {
  const known = thumbnails.get(file);
  if (known) return known;
  // One at a time, so choosing many large files does not load them all into memory together.
  const result = queue.then(() => createThumbnail(file)).catch(() => null);
  queue = result;
  thumbnails.set(file, result);
  return result;
}

/** Every page at reading size, reported one by one. */
export async function readFilePages(file: File, onPage: (src: string) => void, isCancelled: () => boolean) {
  if (isImageFile(file.name)) {
    const reader = new FileReader();
    const src = await new Promise<string>((resolve, reject) => { reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
    if (!isCancelled()) onPage(src);
    return;
  }
  const task = await openPdf(file);
  try {
    const document = await task.promise;
    for (let number = 1; number <= Math.min(document.numPages, PAGE_LIMIT) && !isCancelled(); number += 1) {
      const src = await drawPage(document, number, 1000);
      if (!isCancelled()) onPage(src);
    }
  } finally { void task.destroy(); }
}
