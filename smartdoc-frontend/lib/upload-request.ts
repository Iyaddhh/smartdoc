export interface UploadProgress { loaded: number; total: number }
export interface UploadOptions { signal?: AbortSignal; onUploadProgress?: (progress: UploadProgress) => void }

export const UPLOAD_CANCELLED = "UPLOAD_CANCELLED";
export class UploadCancelled extends Error {
  constructor() { super("Unggahan dibatalkan."); this.name = "UploadCancelled"; }
}

function parseHeaders(raw: string) {
  const headers = new Headers();
  for (const line of raw.trim().split(/[\r\n]+/)) {
    const at = line.indexOf(":");
    if (at > 0) headers.append(line.slice(0, at).trim(), line.slice(at + 1).trim());
  }
  return headers;
}

/**
 * Multipart request that reports the bytes really sent; fetch cannot do this.
 * Aborting is a cancellation only while bytes are still being sent. After that the server may already
 * have the whole file, so the abort is reported as an ordinary connection failure (unknown outcome).
 */
export function uploadRequest(url: string, { method = "POST", headers, body, signal, onProgress }: {
  method?: string; headers?: Headers; body: FormData; signal?: AbortSignal | null; onProgress: (progress: UploadProgress) => void;
}): Promise<Response> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new UploadCancelled()); return; }
    const request = new XMLHttpRequest();
    let sent = false;
    const abort = () => request.abort();
    const settle = (action: () => void) => { signal?.removeEventListener("abort", abort); action(); };
    request.open(method, url);
    request.responseType = "blob";
    headers?.forEach((value, name) => request.setRequestHeader(name, value));
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress({ loaded: event.loaded, total: event.total }); };
    request.upload.onload = (event) => { sent = true; onProgress({ loaded: event.loaded, total: event.loaded }); };
    request.onload = () => settle(() => {
      const empty = [204, 205, 304].includes(request.status);
      resolve(new Response(empty ? null : request.response as Blob, { status: request.status, headers: parseHeaders(request.getAllResponseHeaders()) }));
    });
    request.onerror = () => settle(() => reject(new TypeError("Koneksi terputus.")));
    request.onabort = () => settle(() => reject(sent ? new TypeError("Koneksi terputus.") : new UploadCancelled()));
    signal?.addEventListener("abort", abort, { once: true });
    request.send(body);
  });
}
