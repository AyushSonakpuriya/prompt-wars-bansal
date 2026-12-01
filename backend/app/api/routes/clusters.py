from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, defer

from app.core.security import (
    PERMISSIONS,
    enforce_department_access,
    get_effective_department_scope,
    require_permission,
)
from app.database.connection import get_db
from app.models import Cluster, Complaint, User
from app.schemas import ClusterDetailResponseOut, ComplaintClusterOut, ComplaintOut

router = APIRouter(prefix="/clusters", tags=["clusters"])


@router.get("", response_model=list[ComplaintClusterOut])
def list_clusters(
    departmentId: str | None = None,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_CLUSTERS"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)
    q = db.query(Cluster).options(defer(Cluster.centroid_embedding))
    if dept_scope:
        q = q.filter(Cluster.department_id == dept_scope)
    clusters = q.order_by(Cluster.last_reported_at.desc()).all()
    return [ComplaintClusterOut.model_validate(cl) for cl in clusters]


@router.get("/{cluster_id}", response_model=ClusterDetailResponseOut)
def get_cluster(
    cluster_id: str,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_CLUSTERS"])),
    db: Session = Depends(get_db),
):
    cluster = (
        db.query(Cluster)
        .options(defer(Cluster.centroid_embedding))
        .filter(Cluster.id == cluster_id)
        .first()
    )
    if not cluster:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cluster {cluster_id} not found.",
        )
    enforce_department_access(current_user, cluster.department_id)

    complaints = (
        db.query(Complaint)
        .options(
            defer(Complaint.embedding),
            defer(Complaint.geom),
            defer(Complaint.synthetic_scenario_tag),
        )
        .filter(Complaint.cluster_id == cluster.id)
        .order_by(Complaint.submitted_at.desc())
        .all()
    )
    return ClusterDetailResponseOut(
        cluster=ComplaintClusterOut.model_validate(cluster),
        complaints=[ComplaintOut.model_validate(c) for c in complaints],
    )

