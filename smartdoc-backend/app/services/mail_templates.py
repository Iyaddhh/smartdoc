"""Auth email content (T-192): plain text + branded HTML, inline CSS, no external assets."""
from dataclasses import dataclass
from html import escape

LINK_MINUTES = 30


@dataclass(frozen=True)
class AuthMailContent:
    subject: str
    heading: str
    intro: str
    button: str
    safety: str


CONTENT = {
    "verify": AuthMailContent(
        subject="Verifikasi email akun SmartDoc Anda",
        heading="Verifikasi alamat email Anda",
        intro="Terima kasih telah mendaftar di SmartDoc. Klik tombol di bawah untuk memverifikasi alamat email ini dan membuat password akun Anda.",
        button="Verifikasi email",
        safety="Jika Anda tidak merasa mendaftar di SmartDoc, abaikan email ini. Akun tidak akan aktif tanpa verifikasi.",
    ),
    "reset": AuthMailContent(
        subject="Atur ulang password SmartDoc",
        heading="Permintaan atur ulang password",
        intro="Kami menerima permintaan untuk mengatur ulang password akun SmartDoc yang memakai alamat email ini. Klik tombol di bawah untuk membuat password baru.",
        button="Atur ulang password",
        safety="Jika Anda tidak meminta atur ulang password, abaikan email ini. Password Anda tidak akan berubah.",
    ),
}

FOOTER = "Email ini dikirim otomatis oleh SmartDoc. Mohon tidak membalas email ini."


def render_text(content: AuthMailContent, url: str, site_url: str) -> str:
    return (
        f"{content.heading}\n\n"
        f"{content.intro}\n\n"
        f"{content.button}:\n{url}\n\n"
        f"Tautan ini berlaku selama {LINK_MINUTES} menit dan hanya dapat digunakan sekali.\n\n"
        f"{content.safety}\n\n"
        f"--\nSmartDoc\n{site_url}\n{FOOTER}\n"
    )


def render_html(content: AuthMailContent, url: str, site_url: str) -> str:
    u, site = escape(url, quote=True), escape(site_url, quote=True)
    font = "Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
    return f"""<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>{escape(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">{escape(content.intro)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f5f5f5;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 4px 16px;font-family:{font};font-size:18px;font-weight:600;color:#0a0a0a;letter-spacing:-0.2px;">SmartDoc</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e5e5e5;border-radius:12px;padding:32px 28px;font-family:{font};color:#404040;">
<h1 style="margin:0 0 12px;font-size:20px;line-height:28px;font-weight:600;color:#0a0a0a;">{escape(content.heading)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:24px;">{escape(content.intro)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="border-radius:8px;background:#000000;">
<a href="{u}" target="_blank" style="display:inline-block;padding:13px 24px;font-family:{font};font-size:15px;font-weight:600;line-height:18px;color:#ffffff;text-decoration:none;border-radius:8px;">{escape(content.button)}</a>
</td></tr></table>
<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:#737373;">Tautan ini berlaku selama {LINK_MINUTES} menit dan hanya dapat digunakan sekali.</p>
<p style="margin:16px 0 0;font-size:13px;line-height:20px;color:#737373;">Jika tombol tidak berfungsi, salin dan buka tautan berikut di browser:<br>
<a href="{u}" target="_blank" style="color:#1e40af;word-break:break-all;">{u}</a></p>
<hr style="border:none;border-top:1px solid #e5e5e5;margin:24px 0;">
<p style="margin:0;font-size:13px;line-height:20px;color:#737373;">{escape(content.safety)}</p>
</td></tr>
<tr><td style="padding:16px 4px 0;font-family:{font};font-size:12px;line-height:18px;color:#737373;">
{escape(FOOTER)}<br><a href="{site}" target="_blank" style="color:#737373;">{site}</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
"""
