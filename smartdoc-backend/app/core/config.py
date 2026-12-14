import re
from pathlib import Path
from urllib.parse import urlsplit
from typing import Literal
from pydantic import AliasChoices, Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=Path(__file__).resolve().parents[2] / ".env", extra="ignore", hide_input_in_errors=True)
    APP_ENV: str = "development"
    DATABASE_URL: str = Field(default="postgresql+asyncpg://smartdoc:smartdoc_secret@db:5432/smartdoc_db", repr=False)
    JWT_ACCESS_SECRET: str = Field(
        default="smartdoc-development-only-secret-key-do-not-use-in-production",
        validation_alias=AliasChoices("JWT_ACCESS_SECRET", "SECRET_KEY"),
        repr=False,
    )
    JWT_ACCESS_EXPIRES_IN: str = "15m"
    JWT_REFRESH_EXPIRES_IN: str = "7d"
    JWT_REFRESH_REMEMBER_ME_EXPIRES_IN: str = "30d"
    AUTH_COOKIE_SECURE: bool = False
    AUTH_COOKIE_SAME_SITE: Literal["lax", "strict", "none"] = "lax"
    AUTH_COOKIE_DOMAIN: str = ""
    TRUST_PROXY: bool = False
    TRUSTED_PROXY_CIDRS: str = "127.0.0.1/32,::1/128,172.16.0.0/12"
    FRONTEND_URL: str = "http://127.0.0.1:3001"
    GOOGLE_CLIENT_ID: str = Field(default="", repr=False)
    GOOGLE_CLIENT_SECRET: str = Field(default="", repr=False)
    GOOGLE_REDIRECT_URI: str = ""
    SMTP_HOST: str = "127.0.0.1"
    SMTP_PORT: int = 1025
    SMTP_SECURITY: Literal["none", "starttls", "ssl"] = "none"
    SMTP_USERNAME: str = Field(default="", repr=False)
    SMTP_PASSWORD: str = Field(default="", repr=False)
    SMTP_TIMEOUT_SECONDS: float = Field(default=15, gt=0, le=120)
    MAIL_FROM: str = "SmartDoc <noreply@smartdoc.local>"
    MAIL_TRANSPORT: Literal["local", "smtp"] = "local"
    STORAGE_PATH: str = "./storage"

    # Limit ukuran berkas per kategori (MB)
    MAX_FILE_SIZE_DOCUMENT_MB: int = 35   # docx, xlsx
    MAX_FILE_SIZE_PPTX_MB: int = Field(default=100, ge=1)
    MAX_FILE_SIZE_PDF_MB: int = 35        # pdf
    MAX_FILE_SIZE_IMAGE_MB: int = 12      # jpg, jpeg, png

    # Batas tools Guest (FR-12); tidak boleh melebihi batas User yang setara.
    GUEST_MAX_FILE_SIZE_DOCUMENT_MB: int = Field(default=10, ge=1)
    GUEST_MAX_FILE_SIZE_PDF_MB: int = Field(default=10, ge=1)
    GUEST_MAX_FILE_SIZE_IMAGE_MB: int = Field(default=5, ge=1)
    GUEST_MAX_FILE_SIZE_PPTX_MB: int = Field(default=25, ge=1)
    GUEST_MAX_TOTAL_UPLOAD_MB: int = Field(default=10, ge=1)
    # Kuota total hasil Riwayat Dokumen per akun User (FR-12).
    USER_HISTORY_QUOTA_MB: int = Field(default=250, ge=1)

    # Batas non-ukuran berkas
    MAX_IMAGE_DIMENSION_PX: int = 10000   # lebar/tinggi maksimal (px)
    MAX_PDF_PAGES: int = 50               # maksimal halaman PDF
    MAX_UPLOAD_FILES: int = Field(default=50, ge=1, le=1000)
    MAX_TOTAL_UPLOAD_MB: int = Field(default=35, ge=1)
    MAX_REQUEST_SIZE_MB: int = Field(default=102, ge=1)
    MAX_TOTAL_IMAGE_PIXELS: int = Field(default=100_000_000, ge=1)
    MAX_PDF_PAGE_EDGE_POINTS: int = Field(default=2400, ge=72)
    MAX_OFFICE_UNCOMPRESSED_MB: int = Field(default=128, ge=1)
    MAX_OFFICE_ENTRY_MB: int = Field(default=32, ge=1)
    MAX_PPTX_UNCOMPRESSED_MB: int = Field(default=512, ge=1)
    MAX_PPTX_ENTRY_MB: int = Field(default=200, ge=1)
    MAX_OFFICE_ENTRIES: int = Field(default=2000, ge=1)
    MAX_PPTX_ENTRIES: int = Field(default=20000, ge=1)
    MAX_PPTX_IMAGE_PIXELS: int = Field(default=8_000_000, ge=1)
    MAX_OFFICE_COMPRESSION_RATIO: int = Field(default=200, ge=1)
    MAX_ACTIVE_JOBS_PER_USER: int = Field(default=2, ge=1)
    MAX_ACTIVE_JOBS_GLOBAL: int = Field(default=12, ge=1)
    EXECUTION_SLOTS: int = Field(default=3, ge=1, le=8)
    MIN_FREE_DISK_MB: int = Field(default=256, ge=1)
    API_RATE_LIMIT: str = "120/minute"
    PROCESS_RATE_LIMIT: str = "10/minute"
    PREVIEW_RATE_LIMIT: str = "20/minute"

    TEMP_FILE_TTL_HOURS: int = 24
    JOB_TIMEOUT_SECONDS: int = 300
    COMPRESSION_IMAGE_QUALITY: int = 85
    COMPRESSION_PPTX_MODE: Literal["balanced", "lossless"] = "balanced"
    COMPRESSION_IMAGE_DPI: int = 150
    CORS_ALLOWED_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001"

    @field_validator("JWT_ACCESS_EXPIRES_IN", "JWT_REFRESH_EXPIRES_IN", "JWT_REFRESH_REMEMBER_ME_EXPIRES_IN")
    @classmethod
    def validate_duration(cls, value: str) -> str:
        if not re.fullmatch(r"[1-9][0-9]*[smhd]", value):
            raise ValueError("Gunakan durasi positif dengan satuan s/m/h/d, misalnya 15m atau 7d.")
        return value

    @model_validator(mode="after")
    def validate_upload_limits(self):
        required = max(self.MAX_FILE_SIZE_PPTX_MB, self.MAX_TOTAL_UPLOAD_MB) + 2
        if self.MAX_REQUEST_SIZE_MB < required:
            raise ValueError("MAX_REQUEST_SIZE_MB harus mencakup batas PPTX/batch dan margin multipart 2 MB.")
        pairs = (
            (self.GUEST_MAX_FILE_SIZE_DOCUMENT_MB, self.MAX_FILE_SIZE_DOCUMENT_MB),
            (self.GUEST_MAX_FILE_SIZE_PDF_MB, self.MAX_FILE_SIZE_PDF_MB),
            (self.GUEST_MAX_FILE_SIZE_IMAGE_MB, self.MAX_FILE_SIZE_IMAGE_MB),
            (self.GUEST_MAX_FILE_SIZE_PPTX_MB, self.MAX_FILE_SIZE_PPTX_MB),
            (self.GUEST_MAX_TOTAL_UPLOAD_MB, self.MAX_TOTAL_UPLOAD_MB),
        )
        if any(guest > user for guest, user in pairs):
            raise ValueError("Batas Guest tidak boleh melebihi batas User yang setara.")
        return self

    @model_validator(mode="after")
    def validate_mail_transport(self):
        """T-191: never send SMTP credentials in clear text; production SMTP must be encrypted."""
        if bool(self.SMTP_USERNAME) != bool(self.SMTP_PASSWORD):
            raise ValueError("SMTP_USERNAME dan SMTP_PASSWORD harus diisi bersamaan.")
        if self.SMTP_USERNAME and self.SMTP_SECURITY == "none":
            raise ValueError("Login SMTP memerlukan SMTP_SECURITY=starttls atau ssl.")
        if (self.MAIL_TRANSPORT == "smtp" and self.APP_ENV.lower() == "production"
                and self.SMTP_SECURITY == "none"):
            raise ValueError("SMTP production memerlukan SMTP_SECURITY=starttls atau ssl.")
        return self

    @model_validator(mode="after")
    def validate_cookie_policy(self):
        if self.AUTH_COOKIE_SAME_SITE == "none" and not self.AUTH_COOKIE_SECURE:
            raise ValueError("SameSite=none membutuhkan AUTH_COOKIE_SECURE=true.")
        return self

    @model_validator(mode="after")
    def validate_google_config(self):
        values = (self.GOOGLE_CLIENT_ID, self.GOOGLE_CLIENT_SECRET, self.GOOGLE_REDIRECT_URI)
        if any(values) and not all(value.strip() for value in values):
            raise ValueError("Konfigurasi Google memerlukan CLIENT_ID, CLIENT_SECRET dan REDIRECT_URI lengkap.")
        if all(values):
            callback, frontend = urlsplit(self.GOOGLE_REDIRECT_URI), urlsplit(self.FRONTEND_URL)
            if (callback.scheme not in {"http", "https"} or callback.netloc != frontend.netloc
                    or callback.scheme != frontend.scheme or callback.path != "/api/auth/google/callback"
                    or callback.query or callback.fragment or callback.username or callback.password):
                raise ValueError("Callback Google harus memakai origin FRONTEND_URL dan path /api/auth/google/callback.")
        return self

    @property
    def google_enabled(self) -> bool:
        return bool(self.GOOGLE_CLIENT_ID and self.GOOGLE_CLIENT_SECRET and self.GOOGLE_REDIRECT_URI
                    and self.APP_ENV.lower() == "development"
                    and urlsplit(self.FRONTEND_URL).hostname in {"127.0.0.1", "localhost"}
                    and self.AUTH_COOKIE_SAME_SITE == "lax")

    @staticmethod
    def duration_seconds(value: str) -> int:
        return int(value[:-1]) * {"s": 1, "m": 60, "h": 3600, "d": 86400}[value[-1]]

    @property
    def SECRET_KEY(self) -> str:
        """Compatibility for older callers; new configuration uses JWT_ACCESS_SECRET."""
        return self.JWT_ACCESS_SECRET

    def get_max_size_for_extension(self, ext: str) -> int:
        """Mengembalikan batas ukuran maksimum dalam bytes berdasarkan kategori ekstensi berkas."""
        ext_clean = ext.lower().lstrip(".")
        if ext_clean == "pptx":
            return self.MAX_FILE_SIZE_PPTX_MB * 1024 * 1024
        if ext_clean in {"docx", "xlsx"}:
            return self.MAX_FILE_SIZE_DOCUMENT_MB * 1024 * 1024
        elif ext_clean == "pdf":
            return self.MAX_FILE_SIZE_PDF_MB * 1024 * 1024
        elif ext_clean in {"jpg", "jpeg", "png"}:
            return self.MAX_FILE_SIZE_IMAGE_MB * 1024 * 1024
        return self.MAX_FILE_SIZE_DOCUMENT_MB * 1024 * 1024

    def guest_max_size_for_extension(self, ext: str) -> int:
        """Batas per berkas tools Guest dalam bytes (FR-12)."""
        ext_clean = ext.lower().lstrip(".")
        mb = {"pptx": self.GUEST_MAX_FILE_SIZE_PPTX_MB, "pdf": self.GUEST_MAX_FILE_SIZE_PDF_MB,
              "jpg": self.GUEST_MAX_FILE_SIZE_IMAGE_MB, "jpeg": self.GUEST_MAX_FILE_SIZE_IMAGE_MB,
              "png": self.GUEST_MAX_FILE_SIZE_IMAGE_MB}.get(ext_clean, self.GUEST_MAX_FILE_SIZE_DOCUMENT_MB)
        return mb * 1024 * 1024

    def get_cors_origins(self) -> list[str]:
        """Parse comma-separated CORS allowed origins list."""
        return [origin.strip() for origin in self.CORS_ALLOWED_ORIGINS.split(",") if origin.strip()]

    def validate_production_security(self) -> None:
        """Enforce a strong JWT access secret in production."""
        if self.APP_ENV.lower() == "production" and not self.AUTH_COOKIE_SECURE:
            raise RuntimeError("Production membutuhkan AUTH_COOKIE_SECURE=true dan HTTPS.")
        if self.APP_ENV.lower() == "production" and (
            len(self.SECRET_KEY.encode()) < 32
            or self.SECRET_KEY == "smartdoc-development-only-secret-key-do-not-use-in-production"
            or self.SECRET_KEY.lower().startswith(("changeme", "change_me", "replace"))
        ):
            raise RuntimeError(
                "Keamanan Kritis: JWT_ACCESS_SECRET belum aman untuk production. "
                "Harap atur JWT_ACCESS_SECRET yang unik dan kuat di file .env."
            )

settings = Settings()
settings.validate_production_security()
