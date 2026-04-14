from fastapi import APIRouter

from app.core.config import get_settings
from app.schemas.health import HealthComponent, HealthResponse
from app.services.llm_service import LLMService
from app.services.memory_service import MemoryService

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    settings = get_settings()
    llm_service = LLMService(settings)
    memory_service = MemoryService(settings)

    lm_ok, lm_detail = await llm_service.is_available()
    memory_ok, memory_detail = await memory_service.is_available()

    status = "ok" if lm_ok else "degraded"
    return HealthResponse(
        status=status,
        app=settings.app_name,
        lm_studio=HealthComponent(available=lm_ok, detail=lm_detail),
        memory=HealthComponent(available=memory_ok, detail=memory_detail),
    )
