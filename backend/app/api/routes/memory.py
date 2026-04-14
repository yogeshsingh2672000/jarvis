from fastapi import APIRouter

from app.core.config import get_settings
from app.schemas.memory import (
    MemoryInsertRequest,
    MemoryInsertResponse,
    MemoryItem,
    MemorySearchRequest,
    MemorySearchResponse,
)
from app.services.memory_service import MemoryService

router = APIRouter(prefix="/memory", tags=["memory"])


@router.post("/search", response_model=MemorySearchResponse)
async def search_memory(payload: MemorySearchRequest) -> MemorySearchResponse:
    settings = get_settings()
    memory_service = MemoryService(settings)
    matches, _, error = await memory_service.search(payload.query, payload.top_k)
    available, _ = await memory_service.is_available()

    return MemorySearchResponse(
        enabled=memory_service.enabled,
        available=available,
        items=[
            MemoryItem(id=item.id, content=item.content, score=item.score, metadata=item.metadata)
            for item in matches
        ],
        error=error,
    )


@router.post("/insert", response_model=MemoryInsertResponse)
async def insert_memory(payload: MemoryInsertRequest) -> MemoryInsertResponse:
    settings = get_settings()
    memory_service = MemoryService(settings)
    inserted, item_id, error = await memory_service.insert(payload.content, payload.metadata)
    available, _ = await memory_service.is_available()

    return MemoryInsertResponse(
        enabled=memory_service.enabled,
        available=available,
        inserted=inserted,
        id=item_id,
        error=error,
    )
