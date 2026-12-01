from datetime import datetime, timezone

from sqlalchemy import delete

from app.models import (
    AuditLog,
    Cluster,
    Complaint,
    GeographicHotspot,
    Intervention,
    InterventionMetric,
    RootCauseHypothesis,
)


def test_health_ok_with_extensions(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert "vector" in body["extensions"]
    assert "postgis" in body["extensions"]


def test_authentication_flow_and_unauthorized_guards(client):
    # Valid login
    login_resp = client.post(
        "/auth/login",
        json={"identifier": "admin@indore-gie.gov.in", "password": "demo1234"},
    )
    assert login_resp.status_code == 200
    session_data = login_resp.json()
    assert session_data["isMockSession"] is False
    assert session_data["user"]["role"] == "system_admin"
    token = session_data["token"]

    # /auth/me succeeds with valid bearer JWT
    me_resp = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "admin@indore-gie.gov.in"

    # Invalid password rejected
    bad_login = client.post(
        "/auth/login",
        json={"identifier": "admin@indore-gie.gov.in", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    # Deactivated account rejected
    inactive_login = client.post(
        "/auth/login",
        json={"identifier": "v.chouhan@indore-gie.gov.in", "password": "demo1234"},
    )
    assert inactive_login.status_code == 403

    # Missing / invalid JWT rejected with 401
    assert client.get("/auth/me").status_code == 401
    assert client.get("/complaints").status_code == 401
    assert (
        client.get("/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code
        == 401
    )


def test_rbac_and_department_isolation(
    client,
    admin_headers,
    water_officer_headers,
    analyst_headers,
):
    # Department officer cannot access admin user management or audit logs
    assert client.get("/users", headers=water_officer_headers).status_code == 403
    assert client.get("/audit-logs", headers=water_officer_headers).status_code == 403
    assert client.get("/settings", headers=water_officer_headers).status_code == 403

    # Department officer querying another department gets strictly scoped to DEPT-WATER
    officer_cmps = client.get(
        "/complaints?departmentId=DEPT-SAN&pageSize=25",
        headers=water_officer_headers,
    )
    assert officer_cmps.status_code == 200
    cmp_body = officer_cmps.json()
    assert cmp_body["dataSource"] == "api"
    assert cmp_body["total"] >= 1
    assert all(item["departmentId"] == "DEPT-WATER" for item in cmp_body["items"])

    officer_clusters = client.get("/clusters", headers=water_officer_headers)
    assert officer_clusters.status_code == 200
    assert all(cl["departmentId"] == "DEPT-WATER" for cl in officer_clusters.json())

    # Fetch one DEPT-SAN complaint via admin and confirm DEPT-WATER officer receives 403
    san_cmps = client.get(
        "/complaints?departmentId=DEPT-SAN&pageSize=1",
        headers=admin_headers,
    )
    assert san_cmps.status_code == 200
    san_cmp_id = san_cmps.json()["items"][0]["id"]
    assert client.get(f"/complaints/{san_cmp_id}", headers=water_officer_headers).status_code == 403

    # Admin and analyst see complaints across multiple departments
    for headers in (admin_headers, analyst_headers):
        all_cmps = client.get("/complaints?pageSize=100", headers=headers)
        assert all_cmps.status_code == 200
        dept_ids = {item["departmentId"] for item in all_cmps.json()["items"]}
        assert len(dept_ids) >= 3

    # Analyst is read-only for admin/intake actions
    assert client.get("/users", headers=analyst_headers).status_code == 403


def test_multilingual_semantic_similarity(client, analyst_headers):
    queries = [
        "विजय नगर में पिछले तीन दिन से नर्मदा नल का पानी नहीं आ रहा है",
        "Vijay Nagar me narmada paani supply band hai aur pressure bahut kam hai",
        "Acute drinking water outage and low pressure in Vijay Nagar pipeline",
    ]
    for query in queries:
        resp = client.post(
            "/ai/similar",
            headers=analyst_headers,
            json={"text": query, "limit": 5},
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["analysisPending"] is False
        assert len(data["matches"]) > 0
        top_match = data["matches"][0]
        assert top_match["complaint"]["departmentId"] == "DEPT-WATER"
        assert top_match["similarityScore"] > 0.3


def test_complaint_intake_and_auto_clustering(client, water_officer_headers, db_session_factory):
    created_id: str | None = None
    created_ref: str | None = None

    with db_session_factory() as db:
        cluster_snap = db.query(Cluster).filter(Cluster.id == "CLU-IND-001").first()
        hotspot_snap = (
            db.query(GeographicHotspot)
            .filter(
                GeographicHotspot.department_id == "DEPT-WATER",
                GeographicHotspot.locality == "Vijay Nagar",
            )
            .first()
        )
        orig_cluster_ids = list(cluster_snap.complaint_ids or []) if cluster_snap else []
        orig_cluster_count = cluster_snap.complaint_count if cluster_snap else 0
        orig_lang_dist = dict(cluster_snap.language_distribution or {}) if cluster_snap else {}
        orig_hotspot_count = hotspot_snap.complaint_count if hotspot_snap else 0
        orig_hotspot_repeat = hotspot_snap.repeat_count if hotspot_snap else 0

    try:
        resp = client.post(
            "/complaints",
            headers=water_officer_headers,
            json={
                "title": "विजय नगर सेक्टर सी में नर्मदा पानी सप्लाई फिर से बंद",
                "description": (
                    "Vijay Nagar Scheme 54 me subah se narmada tap water supply band hai "
                    "aur pressure bilkul nahi aa raha."
                ),
                "language": "hinglish",
                "departmentId": "DEPT-WATER",
                "category": "No Water Supply",
                "locality": "Vijay Nagar",
                "ward": "Ward 54",
                "priority": "high",
                "channel": "Helpline 181",
            },
        )
        assert resp.status_code == 201, resp.text
        created = resp.json()
        created_id = created["id"]
        created_ref = created["referenceCode"]

        assert created_id.startswith("CMP-")
        assert created_ref.startswith("IND-")
        assert created["departmentId"] == "DEPT-WATER"
        assert created["clusterId"] is not None
        assert created["similarityScore"] is not None and created["similarityScore"] > 0.4
        assert created["repeatRiskScore"] is not None and created["repeatRiskScore"] >= 0.3

        fetched = client.get(f"/complaints/{created_id}", headers=water_officer_headers)
        assert fetched.status_code == 200
        assert fetched.json()["referenceCode"] == created_ref
    finally:
        with db_session_factory() as db:
            if created_id:
                db.execute(delete(Complaint).where(Complaint.id == created_id))
            if created_ref:
                db.execute(delete(AuditLog).where(AuditLog.entity_id == created_ref))
            cluster = db.query(Cluster).filter(Cluster.id == "CLU-IND-001").first()
            if cluster:
                cluster.complaint_ids = orig_cluster_ids
                cluster.complaint_count = orig_cluster_count
                cluster.language_distribution = orig_lang_dist
            hotspot = (
                db.query(GeographicHotspot)
                .filter(
                    GeographicHotspot.department_id == "DEPT-WATER",
                    GeographicHotspot.locality == "Vijay Nagar",
                )
                .first()
            )
            if hotspot:
                hotspot.complaint_count = orig_hotspot_count
                hotspot.repeat_count = orig_hotspot_repeat
            db.commit()


def test_hypothesis_review_and_audit_trail(
    client,
    water_officer_headers,
    admin_headers,
    db_session_factory,
):
    with db_session_factory() as db:
        hyp = db.query(RootCauseHypothesis).filter(RootCauseHypothesis.id == "HYP-IND-001").first()
        assert hyp is not None
        orig_status = hyp.review_status
        orig_note = hyp.verified_finding_note
        orig_reviewed_at = hyp.reviewed_at
        orig_reviewed_by = hyp.reviewed_by
        orig_notes = list(hyp.review_notes or [])
        orig_stmt = hyp.hypothesis_statement
        orig_cause = hyp.probable_cause

    marker = "Pytest field pressure verification confirmed valve throttling."
    try:
        review_resp = client.patch(
            "/hypotheses/HYP-IND-001/review",
            headers=water_officer_headers,
            json={"status": "accepted", "note": marker},
        )
        assert review_resp.status_code == 200, review_resp.text
        body = review_resp.json()
        assert body["reviewStatus"] == "accepted"
        assert body["verifiedFindingNote"] == marker
        assert any(n["note"] == marker for n in body["reviewNotes"])

        persisted = client.get("/hypotheses/HYP-IND-001", headers=water_officer_headers)
        assert persisted.status_code == 200
        assert persisted.json()["reviewStatus"] == "accepted"

        logs_resp = client.get("/audit-logs", headers=admin_headers)
        assert logs_resp.status_code == 200
        assert any(
            log["entityId"] == "HYP-IND-001"
            and log["action"] == "HYPOTHESIS_ACCEPTED"
            and marker in log["details"]
            for log in logs_resp.json()
        )
    finally:
        with db_session_factory() as db:
            hyp = (
                db.query(RootCauseHypothesis)
                .filter(RootCauseHypothesis.id == "HYP-IND-001")
                .first()
            )
            if hyp:
                hyp.review_status = orig_status
                hyp.verified_finding_note = orig_note
                hyp.reviewed_at = orig_reviewed_at
                hyp.reviewed_by = orig_reviewed_by
                hyp.review_notes = orig_notes
                hyp.hypothesis_statement = orig_stmt
                hyp.probable_cause = orig_cause
            db.execute(
                delete(AuditLog).where(
                    AuditLog.entity_id == "HYP-IND-001",
                    AuditLog.details.contains(marker),
                )
            )
            db.commit()


def test_intervention_lifecycle_and_honest_metrics(
    client,
    water_officer_headers,
    admin_headers,
    db_session_factory,
):
    created_id: str | None = None
    created_code: str | None = None
    today = datetime.now(timezone.utc).date().isoformat()

    try:
        create_resp = client.post(
            "/interventions",
            headers=water_officer_headers,
            json={
                "title": "Pytest Automated PRV Calibration — Vijay Nagar",
                "description": "Temporary automated test intervention for lifecycle verification.",
                "departmentId": "DEPT-WATER",
                "hypothesisId": "HYP-IND-001",
                "location": "Vijay Nagar (Ward 54)",
                "responsibleOfficer": "Er. Rajeshwar Kulkarni",
                "startDate": today,
                "targetCompletionDate": today,
                "relatedComplaintIds": ["CMP-1001", "CMP-1003"],
            },
        )
        assert create_resp.status_code == 201, create_resp.text
        iv = create_resp.json()
        created_id = iv["id"]
        created_code = iv["code"]
        assert iv["status"] == "proposed"

        for next_status, note_text in (
            ("approved", "Approved for field team"),
            ("in_progress", "Crew mobilized on site"),
            ("completed", "Calibration completed today"),
        ):
            patch_resp = client.patch(
                f"/interventions/{created_id}",
                headers=water_officer_headers,
                json={"status": next_status, "note": note_text},
            )
            assert patch_resp.status_code == 200, patch_resp.text
            assert patch_resp.json()["status"] == next_status

        # Same-day completed intervention must honestly report insufficient post-completion data
        metrics_new = client.get(
            f"/interventions/{created_id}/metrics",
            headers=water_officer_headers,
        )
        assert metrics_new.status_code == 200
        metrics_body = metrics_new.json()
        assert metrics_body["hasSufficientData"] is False
        assert "7 days" in (metrics_body["insufficientDataReason"] or "")
        assert metrics_body["postComplaintCount"] is None

        # Seeded completed intervention with 22d post window (INT-IND-003) reports full metrics
        metrics_done = client.get(
            "/interventions/INT-IND-003/metrics",
            headers=admin_headers,
        )
        assert metrics_done.status_code == 200
        assert metrics_done.json()["hasSufficientData"] is True
        assert len(metrics_done.json()["dailySeries"]) > 0
    finally:
        with db_session_factory() as db:
            if created_id:
                db.execute(
                    delete(InterventionMetric).where(
                        InterventionMetric.intervention_id == created_id
                    )
                )
                db.execute(delete(Intervention).where(Intervention.id == created_id))
            if created_code:
                db.execute(delete(AuditLog).where(AuditLog.entity_id == created_code))
            db.commit()


def test_analytics_overview_trends_hotspots_and_departments(
    client,
    analyst_headers,
    water_officer_headers,
):
    overview = client.get("/analytics/overview", headers=analyst_headers)
    assert overview.status_code == 200
    ov_data = overview.json()
    assert ov_data["totalComplaints"] >= 100
    assert {lang["language"] for lang in ov_data["languageDistribution"]} == {
        "hi",
        "en",
        "hinglish",
    }

    trends = client.get("/analytics/trends", headers=analyst_headers)
    assert trends.status_code == 200
    trend_points = trends.json()
    assert len(trend_points) >= 10
    assert any(pt["isAnomalySpike"] is True and pt["anomalyNote"] for pt in trend_points)

    hotspots = client.get("/analytics/hotspots", headers=analyst_headers)
    assert hotspots.status_code == 200
    hs_list = hotspots.json()
    assert len(hs_list) >= 5
    for hs in hs_list:
        assert 22.5 <= hs["latitude"] <= 22.9
        assert 75.7 <= hs["longitude"] <= 76.1

    depts = client.get("/analytics/departments", headers=analyst_headers)
    assert depts.status_code == 200
    dept_rows = depts.json()
    assert len(dept_rows) == 4
    assert any(row["avgResolutionHours"] is not None for row in dept_rows)

    # Department officers cannot view cross-department performance benchmarking
    assert client.get("/analytics/departments", headers=water_officer_headers).status_code == 403


def test_security_headers_validation_and_not_found_guards(
    client,
    water_officer_headers,
):
    health_resp = client.get("/health")
    assert health_resp.headers.get("x-content-type-options") == "nosniff"
    assert health_resp.headers.get("x-frame-options") == "DENY"
    assert health_resp.headers.get("referrer-policy") == "strict-origin-when-cross-origin"

    login_resp = client.post(
        "/auth/login",
        json={"identifier": "admin@indore-gie.gov.in", "password": "wrong-password"},
    )
    assert "no-store" in (login_resp.headers.get("cache-control") or "")

    # Pydantic validation guards
    bad_cmp = client.post(
        "/complaints",
        headers=water_officer_headers,
        json={"title": "hi"},
    )
    assert bad_cmp.status_code == 422

    bad_ai = client.post(
        "/ai/insights",
        headers=water_officer_headers,
        json={"clusterId": ["not-a-string"]},
    )
    assert bad_ai.status_code == 422

    # Clean 404 guards for nonexistent domain IDs
    for path in (
        "/complaints/CMP-NONEXISTENT-999",
        "/clusters/CLU-NONEXISTENT-999",
        "/hypotheses/HYP-NONEXISTENT-999",
        "/interventions/INT-NONEXISTENT-999",
    ):
        assert client.get(path, headers=water_officer_headers).status_code == 404

    # Stored pgvector complaint-ID similarity query
    sim_by_id = client.post(
        "/ai/similar",
        headers=water_officer_headers,
        json={"complaintId": "CMP-1001", "limit": 5},
    )
    assert sim_by_id.status_code == 200
    sim_body = sim_by_id.json()
    assert sim_body["analysisPending"] is False
    assert len(sim_body["matches"]) > 0
