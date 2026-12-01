import ssl
from collections.abc import Generator
from typing import Any

from pgvector import Vector as PgVectorValue
from pgvector.pg8000 import register_vector
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings

connect_args: dict[str, Any] = {}
if not settings.is_local_database:
    # Match PostgreSQL sslmode=require for Supabase pooler TLS connections
    ssl_ctx = ssl.create_default_context()
    ssl_ctx.check_hostname = False
    ssl_ctx.verify_mode = ssl.CERT_NONE
    connect_args["ssl_context"] = ssl_ctx

engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
)


@event.listens_for(engine, "connect")
def _register_pgvector_adapter(dbapi_connection: Any, _connection_record: Any) -> None:
    try:
        if hasattr(dbapi_connection, "run"):
            register_vector(dbapi_connection)
            return

        # pg8000.dbapi.Connection uses cursor() rather than native .run()
        cur = dbapi_connection.cursor()
        try:
            cur.execute("SELECT oid FROM pg_type WHERE oid = to_regtype('vector')")
            row = cur.fetchone()
            if row and row[0]:
                dbapi_connection.register_out_adapter(PgVectorValue, lambda v: v.to_text())
                dbapi_connection.register_in_adapter(row[0], PgVectorValue.from_text)
        finally:
            cur.close()
    except Exception:
        # Vector extension may not exist yet before init_db creates it
        pass


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_health() -> dict[str, Any]:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
        rows = conn.execute(
            text(
                "SELECT extname FROM pg_extension "
                "WHERE extname IN ('vector', 'postgis') "
                "ORDER BY extname"
            )
        ).fetchall()
        extensions = [row[0] for row in rows]
    return {
        "connected": True,
        "extensions": extensions,
    }
