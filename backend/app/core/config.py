from functools import lru_cache
from pathlib import Path
from urllib.parse import parse_qsl, quote, unquote, urlencode, urlsplit, urlunsplit

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"


def normalize_pg8000_url(raw_url: str) -> str:
    url = raw_url.strip()
    for prefix in (
        "postgresql+psycopg://",
        "postgresql+psycopg2://",
        "postgres://",
        "postgresql://",
    ):
        if url.startswith(prefix):
            url = "postgresql+pg8000://" + url[len(prefix) :]
            break

    # Safely percent-encode password characters (e.g. unescaped '@', '#', ':', '/')
    if "://" in url:
        scheme, rest = url.split("://", 1)
        if "/" in rest:
            authority, path_and_query = rest.split("/", 1)
            path_part = "/" + path_and_query
        else:
            authority, path_part = rest, ""
        if "@" in authority:
            userinfo, hostinfo = authority.rsplit("@", 1)
            if ":" in userinfo:
                user, raw_pwd = userinfo.split(":", 1)
                safe_user = quote(unquote(user), safe=".")
                safe_pwd = quote(unquote(raw_pwd), safe="")
                url = f"{scheme}://{safe_user}:{safe_pwd}@{hostinfo}{path_part}"

    parts = urlsplit(url)
    if parts.query:
        # pg8000 does not accept libpq query parameters like sslmode in the URL
        filtered_qs = [
            (k, v)
            for k, v in parse_qsl(parts.query, keep_blank_values=True)
            if k.lower() not in {"sslmode", "channel_binding"}
        ]
        url = urlunsplit(
            (parts.scheme, parts.netloc, parts.path, urlencode(filtered_qs), parts.fragment)
        )
    return url


class Settings(BaseSettings):
    APP_NAME: str = "Grievance Intelligence Engine API"
    ENVIRONMENT: str = "development"
    DATABASE_URL: str
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 720
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    EMBEDDING_MODEL_NAME: str = "intfloat/multilingual-e5-base"
    EMBEDDING_DIMENSION: int = 768
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL_NAME: str = "gemini-2.5-flash"

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @property
    def database_url(self) -> str:
        return normalize_pg8000_url(self.DATABASE_URL)

    @property
    def is_local_database(self) -> bool:
        host = (urlsplit(self.database_url).hostname or "").lower()
        return host in {"localhost", "127.0.0.1", "::1"}

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
