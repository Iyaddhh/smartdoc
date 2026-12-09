"""Public failure metadata never contains the engine's exception text."""
import asyncio

MESSAGES = {
    "PROCESS_FAILED": "Proses dokumen gagal. Periksa berkas dan pengaturan, lalu coba kembali.",
    "PROCESS_INVALID_INPUT": "Berkas atau pengaturan proses tidak valid. Periksa format, rentang halaman, dan opsi yang dipilih.",
    "PROCESS_TIMEOUT": "Batas waktu pemrosesan terlampaui. Coba berkas yang lebih kecil.",
    "PROCESS_INTERRUPTED": "Proses terhenti karena layanan dimulai ulang. Silakan proses kembali.",
}


def failure_code(error: BaseException) -> str:
    if isinstance(error, TimeoutError):
        return "PROCESS_TIMEOUT"
    if isinstance(error, asyncio.CancelledError):
        return "PROCESS_INTERRUPTED"
    if isinstance(error, ValueError):
        return "PROCESS_INVALID_INPUT"
    return "PROCESS_FAILED"


def public_job_error(status: str, stored: str | None) -> tuple[str | None, str | None]:
    if status != "failed":
        return None, None
    # Historical raw exception strings are intentionally not returned.
    code = stored if stored in MESSAGES else "PROCESS_FAILED"
    return code, MESSAGES[code]
