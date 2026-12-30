import type { ApiResponse } from "./types";
import { handleUnauthorized } from "../auth-token";
import { sessionFetch, type SessionInit } from "../session";
import { UPLOAD_CANCELLED, UploadCancelled } from "../upload-request";
export { API_BASE } from "../session";

export async function apiFetch<T>(path: string, init?: SessionInit): Promise<ApiResponse<T>> {
  const mutation = !["GET", "HEAD", "OPTIONS"].includes((init?.method || "GET").toUpperCase());
  try {
    const headers = new Headers(init?.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");

    const res = await sessionFetch(path, {
      ...init,
      headers,
    });

    // Auto-redirect ke /login jika token expired atau tidak ada
    if (res.status === 401 && typeof window !== "undefined") {
      handleUnauthorized();
      return {
        httpStatus: res.status,
        success: false,
        data: null,
        message: "Sesi berakhir. Silakan login kembali.",
        error: "Unauthorized",
      };
    }

    if (res.status === 204) {
      return { httpStatus: 204, success: true, data: null, message: "Selesai", error: null };
    }
    const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;

    if (!res.ok) {
      const unavailable = res.status >= 500;
      return {
        httpStatus: res.status,
        success: false,
        data: null,
        message: json?.message || `HTTP Error ${res.status}`,
        error: unavailable ? (mutation ? "Layanan bermasalah. Status perubahan belum dapat dipastikan; periksa data sebelum mengulang." : "Layanan sedang bermasalah. Silakan coba memuat kembali.") : json?.error || json?.message || `Permintaan gagal dengan status HTTP ${res.status}`,
        outcomeUnknown: mutation && unavailable,
      };
    }

    if (json && typeof json === "object" && typeof json.success === "boolean" && typeof json.message === "string") {
      return { ...json, data: json.success ? json.data ?? null : null, httpStatus: res.status };
    }

    return {
      httpStatus: res.status,
      success: false,
      data: null,
      message: "Respons server tidak valid. Periksa status sebelum mencoba lagi.",
      error: "Respons server tidak valid. Periksa status sebelum mencoba lagi.",
      outcomeUnknown: mutation,
    };
  } catch (error) {
    // A cancelled upload never reached the server completely, so its outcome is known.
    if (error instanceof UploadCancelled) return { success: false, data: null, message: "Unggahan dibatalkan.", error: UPLOAD_CANCELLED, outcomeUnknown: false };
    return {
      success: false,
      data: null,
      message: "Gagal terhubung ke backend",
      error: mutation ? "Koneksi terputus. Status perubahan belum dapat dipastikan; periksa data sebelum mengulang." : "Koneksi terputus. Silakan coba memuat kembali.",
      outcomeUnknown: mutation,
    };
  }
}
