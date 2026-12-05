from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.schemas.ring import RingDetail, RingListResponse
from backend.services.ring_service import RingService

router = APIRouter(prefix="/rings", tags=["rings"])


@lru_cache
def get_ring_service() -> RingService:
    # One instance per process, so the CSVs and models it caches are read once
    # instead of on every request. The artifacts are read-only at runtime.
    return RingService()


# Plain `def` (not async): the ring service does CPU-bound pandas/model work on
# a cold cache, so FastAPI runs it in a worker thread instead of blocking every
# other request (e.g. the graph overview) on the event loop.
@router.get("", response_model=RingListResponse)
def get_rings(
    limit: int = Query(25, ge=1, le=250),
    detected_only: bool = False,
    service: RingService = Depends(get_ring_service),
):
    return service.list_rings(limit=limit, detected_only=detected_only)


@router.get("/{candidate_id}", response_model=RingDetail)
def get_ring(
    candidate_id: str,
    service: RingService = Depends(get_ring_service),
):
    ring = service.get_ring(candidate_id)
    if ring is None:
        raise HTTPException(status_code=404, detail="Ring candidate not found")
    return ring
