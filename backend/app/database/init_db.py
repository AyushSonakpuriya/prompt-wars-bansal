from sqlalchemy import text

import app.models  # noqa: F401  # Register all ORM models on Base.metadata
from app.database.connection import Base, check_db_health, engine


def init_db() -> dict:
    with engine.begin() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS postgis"))

    Base.metadata.create_all(bind=engine)

    with engine.begin() as conn:
        # HNSW vector indexes for 768-dim cosine similarity search
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_complaints_embedding_hnsw "
                "ON complaints USING hnsw (embedding vector_cosine_ops)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_clusters_centroid_hnsw "
                "ON clusters USING hnsw (centroid_embedding vector_cosine_ops)"
            )
        )
        # Ensure PostGIS GIST spatial indexes exist
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS idx_locations_geom "
                "ON locations USING GIST (geom)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS idx_complaints_geom "
                "ON complaints USING GIST (geom)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS idx_geographic_hotspots_geom "
                "ON geographic_hotspots USING GIST (geom)"
            )
        )

    return check_db_health()


if __name__ == "__main__":
    health = init_db()
    print(f"Database initialized successfully: {health}")

