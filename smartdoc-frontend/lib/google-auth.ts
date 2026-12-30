/** Google sign-in only works on a local machine for now, so it is hidden everywhere (T-211). */
export const showGoogle: boolean = false;

const errors: Record<string, string> = {
  cancelled: "Login Google dibatalkan. Anda dapat mencoba lagi.",
  expired: "Permintaan Google telah berakhir atau sudah digunakan. Silakan mulai lagi.",
  unavailable: "Google belum dapat dihubungi. Coba lagi nanti atau gunakan email dan password.",
  account_conflict: "Google belum dapat dihubungkan. Jika email sudah terdaftar, masuk dengan metode akun lama lalu hubungkan Google dari profil. Gunakan email Google yang sama dengan akun tersebut.",
  denied: "Akun ini tidak dapat menggunakan login Google. Gunakan metode login akun Anda.",
  invalid: "Login Google belum dapat diverifikasi. Silakan mulai lagi.",
  retry: "Permintaan belum selesai. Silakan mulai login Google lagi.",
};

export function googleReturnCode(search: string): string {
  const code = new URLSearchParams(search).get("google_error");
  return code ? (Object.hasOwn(errors, code) ? code : "invalid") : "";
}

export function googleReturnError(search: string): string {
  const code = googleReturnCode(search);
  return code ? errors[code] : "";
}

export function googleAuthorizationUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.origin === "https://accounts.google.com" && url.pathname === "/o/oauth2/v2/auth" && !url.username && !url.password
      ? url.href : null;
  } catch { return null; }
}
