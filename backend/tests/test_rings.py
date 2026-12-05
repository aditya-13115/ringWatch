import pytest
from fastapi.testclient import TestClient

from backend.api.rings import get_ring_service
from backend.main import app
from backend.services.ring_service import RingService


def test_ring_service_is_shared_between_requests():
    # One instance per process, so the CSVs and models it caches are read once.
    assert get_ring_service() is get_ring_service()


def test_ring_list_uses_saved_scores_without_rescoring(monkeypatch):
    service = RingService()
    if "ring_proba" not in service._load_candidates().columns:
        pytest.skip("ring candidates artifact has no saved ring_proba column")

    def fail(*args, **kwargs):
        raise AssertionError("ring was re-scored although ring_proba is saved")

    monkeypatch.setattr(service, "_score_candidate", fail)

    data = service.list_rings(limit=25)

    assert len(data["rings"]) > 0


def test_ring_list_is_cached_per_limit():
    service = RingService()

    first = service.list_rings(limit=10)

    assert service.list_rings(limit=10) is first
    assert service.list_rings(limit=10, detected_only=True) is not first


def test_ring_list_and_detail_endpoints():
    with TestClient(app) as client:
        response = client.get("/api/rings?limit=5")

        assert response.status_code == 200

        data = response.json()
        rings = data["rings"]

        assert 0 < len(rings) <= 5

        scores = [ring["ring_score"] for ring in rings]

        assert scores == sorted(scores, reverse=True)

        first = rings[0]
        detail = client.get(f"/api/rings/{first['candidate_id']}")

        assert detail.status_code == 200

        body = detail.json()

        assert body["candidate_id"] == first["candidate_id"]
        assert body["strongest_edge_type"] == first["strongest_edge_type"]

        strongest = body["metrics"]["strongest_edge"]

        if strongest is not None:
            assert strongest["edge_type"] == first["strongest_edge_type"]
            assert strongest["weight"] == pytest.approx(first["strongest_edge_weight"])


def test_ring_detail_not_found():
    with TestClient(app) as client:
        response = client.get("/api/rings/RING-DOES-NOT-EXIST")

        assert response.status_code == 404
