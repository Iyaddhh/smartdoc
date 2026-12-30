export type PageErrorStatus = 403 | 404 | 500 | 503;
export type AuthErrorStatus = Exclude<PageErrorStatus, 404>;

export const pageErrors = {
  403: { lead: "Anda tidak punya", title: "akses", description: "Halaman ini untuk jenis akun lain. Masuk dengan akun yang sesuai." },
  404: { lead: "Halaman ini", title: "tidak ada", description: "Tautannya mungkin salah ketik atau sudah dipindah." },
  500: { lead: "Ada yang salah", title: "di sisi kami", description: "Coba lagi. Kalau masih terjadi, kembali ke beranda dan ulangi beberapa saat lagi." },
  503: { lead: "Layanan sedang", title: "tidak tersedia", description: "Periksa koneksi internet Anda, lalu coba lagi beberapa saat lagi. Riwayat Anda tidak terhapus." },
} as const;

/** Authentication failures are page-level; form/mutation failures stay local. */
export function authPageError(status: number): AuthErrorStatus | null {
  if (status === 401) return null;
  if (status === 403) return 403;
  if (status === 500) return 500;
  return 503;
}

export type PageErrorBoundaryProps = {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
};
