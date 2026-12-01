from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session, defer

from app.core.security import (
    PERMISSIONS,
    enforce_department_access,
    get_effective_department_scope,
    require_permission,
)
from app.database.connection import get_db
from app.models import Cluster, Complaint, RootCauseHypothesis, User
from app.schemas import (
    ComplaintOut,
    GenerateInsightsRequestIn,
    GenerateRecommendationsRequestIn,
    RecommendationOut,
    RootCauseHypothesisOut,
    SimilarComplaintMatchOut,
    SimilarComplaintsRequestIn,
    SimilarComplaintsResponseOut,
)
from app.services.intelligence import (
    compute_complaint_similarity_matches,
    generate_hypothesis_for_cluster,
    generate_recommendation_for_hypothesis,
    record_audit_log,
)

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/similar", response_model=SimilarComplaintsResponseOut)
def find_similar_complaints(
    payload: SimilarComplaintsRequestIn,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_COMPLAINTS"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, payload.department_id)

    if payload.complaint_id:
        target = db.query(Complaint).filter(Complaint.id == payload.complaint_id).first()
        if not target:
            return SimilarComplaintsResponseOut(
                query_id=payload.complaint_id,
                matches=[],
                analysis_pending=False,
                note="Complaint record not found.",
            )
        enforce_department_access(current_user, target.department_id)

        query_text = f"{target.title} {target.description} {target.category} {target.locality}"
        stored_vec = list(target.embedding) if target.embedding is not None else None
        scored, engine_used = compute_complaint_similarity_matches(
            db=db,
            query_text=query_text,
            department_id=target.department_id,
            exclude_id=target.id,
            limit=payload.limit,
            query_vector=stored_vec,
        )

        # Include cluster peers first if present and boost match list
        seen: set[str] = set()
        matches: list[SimilarComplaintMatchOut] = []
        if target.cluster_id:
            cluster_peers = (
                db.query(Complaint)
                .options(
                    defer(Complaint.embedding),
                    defer(Complaint.geom),
                    defer(Complaint.synthetic_scenario_tag),
                )
                .filter(Complaint.cluster_id == target.cluster_id, Complaint.id != target.id)
                .limit(payload.limit)
                .all()
            )
            for peer in cluster_peers:
                seen.add(peer.id)
                is_dup = (
                    (peer.is_exact_duplicate and peer.duplicate_of_complaint_id == target.id)
                    or (target.is_exact_duplicate and target.duplicate_of_complaint_id == peer.id)
                )
                matches.append(
                    SimilarComplaintMatchOut(
                        complaint=ComplaintOut.model_validate(peer),
                        similarity_score=peer.similarity_score,
                        match_type="exact_duplicate" if is_dup else "semantic_cluster_member",
                    )
                )

        for peer, sim, match_type in scored:
            if peer.id in seen or len(matches) >= payload.limit:
                continue
            seen.add(peer.id)
            matches.append(
                SimilarComplaintMatchOut(
                    complaint=ComplaintOut.model_validate(peer),
                    similarity_score=sim,
                    match_type="exact_duplicate" if match_type == "exact_duplicate" else "semantic_cluster_member",
                )
            )

        return SimilarComplaintsResponseOut(
            query_id=target.id,
            matches=matches[: payload.limit],
            analysis_pending=False,
            note=f"Computed via {engine_used}.",
        )

    if payload.text and payload.text.strip():
        scored, engine_used = compute_complaint_similarity_matches(
            db=db,
            query_text=payload.text.strip(),
            department_id=dept_scope,
            limit=payload.limit,
        )
        matches = [
            SimilarComplaintMatchOut(
                complaint=ComplaintOut.model_validate(peer),
                similarity_score=sim,
                match_type="exact_duplicate" if match_type == "exact_duplicate" else "semantic_cluster_member",
            )
            for peer, sim, match_type in scored
        ]
        return SimilarComplaintsResponseOut(
            matches=matches,
            analysis_pending=False,
            note=f"Ad-hoc multilingual similarity computed via {engine_used}.",
        )

    return SimilarComplaintsResponseOut(
        matches=[],
        analysis_pending=True,
        note="Provide either complaintId or text to compute semantic similarity.",
    )


@router.post("/insights", response_model=list[RootCauseHypothesisOut])
def generate_insights(
    payload: GenerateInsightsRequestIn = Body(default_factory=GenerateInsightsRequestIn),
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_HYPOTHESES"])),
    db: Session = Depends(get_db),
):
    cluster_id = payload.cluster_id
    req_dept = payload.department_id
    dept_scope = get_effective_department_scope(current_user, req_dept)

    q = db.query(Cluster)
    if cluster_id:
        q = q.filter(Cluster.id == cluster_id)
    if dept_scope:
        q = q.filter(Cluster.department_id == dept_scope)

    clusters = q.all()
    if cluster_id and not clusters:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cluster {cluster_id} not found.",
        )

    generated: list[RootCauseHypothesis] = []
    for cl in clusters:
        enforce_department_access(current_user, cl.department_id)
        hyp = generate_hypothesis_for_cluster(db, cl)
        generated.append(hyp)

    record_audit_log(
        db,
        current_user,
        "GENERATED_AI_INSIGHTS",
        "hypothesis",
        cluster_id or (dept_scope or "ALL"),
        f"Evaluated {len(generated)} cluster root-cause hypotheses from DB evidence.",
    )
    db.commit()
    for hyp in generated:
        db.refresh(hyp)
    return [RootCauseHypothesisOut.model_validate(h) for h in generated]


@router.post("/recommendations", response_model=list[RecommendationOut])
def generate_recommendations(
    payload: GenerateRecommendationsRequestIn = Body(default_factory=GenerateRecommendationsRequestIn),
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_RECOMMENDATIONS"])),
    db: Session = Depends(get_db),
):
    hypothesis_id = payload.hypothesis_id
    req_dept = payload.department_id
    dept_scope = get_effective_department_scope(current_user, req_dept)

    q = db.query(RootCauseHypothesis)
    if hypothesis_id:
        q = q.filter(RootCauseHypothesis.id == hypothesis_id)
    if dept_scope:
        q = q.filter(RootCauseHypothesis.department_id == dept_scope)

    hypotheses = q.all()
    if hypothesis_id and not hypotheses:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Hypothesis {hypothesis_id} not found.",
        )

    recs = []
    for hyp in hypotheses:
        enforce_department_access(current_user, hyp.department_id)
        rec = generate_recommendation_for_hypothesis(db, hyp)
        recs.append(rec)

    record_audit_log(
        db,
        current_user,
        "GENERATED_AI_RECOMMENDATIONS",
        "recommendation",
        hypothesis_id or (dept_scope or "ALL"),
        f"Prepared {len(recs)} preventive recommendations grounded in hypotheses.",
    )
    db.commit()
    for rec in recs:
        db.refresh(rec)
    return [RecommendationOut.model_validate(r) for r in recs]

