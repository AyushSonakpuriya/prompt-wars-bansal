import sys
from pathlib import Path
from typing import Generator

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database.connection import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def db_session_factory():
    return SessionLocal


def _login_headers(client: TestClient, identifier: str, password: str = "demo1234") -> dict[str, str]:
    resp = client.post(
        "/auth/login",
        json={"identifier": identifier, "password": password},
    )
    assert resp.status_code == 200, f"Login failed for {identifier}: {resp.text}"
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def admin_headers(client: TestClient) -> dict[str, str]:
    return _login_headers(client, "admin@indore-gie.gov.in")


@pytest.fixture(scope="session")
def water_officer_headers(client: TestClient) -> dict[str, str]:
    return _login_headers(client, "officer.water@indore-gie.gov.in")


@pytest.fixture(scope="session")
def sanitation_officer_headers(client: TestClient) -> dict[str, str]:
    return _login_headers(client, "officer.sanitation@indore-gie.gov.in")


@pytest.fixture(scope="session")
def analyst_headers(client: TestClient) -> dict[str, str]:
    return _login_headers(client, "analyst@indore-gie.gov.in")

