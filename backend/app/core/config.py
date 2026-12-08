"""
core/config.py — Configuración Central del Sistema
====================================================
Lee todas las variables de entorno desde el archivo .env o el entorno cloud
(Render / Railway / Supabase / Neon).
"""

from functools import lru_cache
from typing import Optional
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuración global del sistema TUDOC."""

    # ── Información de la Aplicación ──────────────────────────
    APP_NAME: str = "TUDOC — Sistema Interoperable de Historias Médicas y Teleasistencia"
    APP_VERSION: str = "1.1.0"
    APP_ENV: str = "development"
    APP_DEBUG: bool = True
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000

    # ── Base de Datos PostgreSQL (Local o Cloud URL) ──────────
    DATABASE_URL: Optional[str] = None
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_NAME: str = "hospital_baquero"
    DB_USER: str = "postgres"
    DB_PASSWORD: str = ""

    # ── Seguridad JWT ──────────────────────────────────────────
    SECRET_KEY: str = "tudoc-dev-secret-key-reemplazar-en-produccion"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480    # 8 horas sesión clínica
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── Política de Seguridad: Intentos de Login ──────────────
    MAX_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_DURATION_MINUTES: int = 30

    # ── CORS: Orígenes permitidos (Local + Nube) ──────────────
    ALLOWED_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    CORS_ORIGIN_REGEX: str = (
        r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
        r"|^https://.*\.vercel\.app$"
    )

    @model_validator(mode="after")
    def normalizar_database_url(self):
        if self.DATABASE_URL:
            if self.DATABASE_URL.startswith("postgres://"):
                self.DATABASE_URL = self.DATABASE_URL.replace("postgres://", "postgresql://", 1)
        else:
            self.DATABASE_URL = (
                f"postgresql://{self.DB_USER}:{self.DB_PASSWORD}"
                f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
            )
        return self

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache()
def get_settings() -> Settings:
    """Retorna la instancia de configuración cacheada."""
    return Settings()


settings = get_settings()
