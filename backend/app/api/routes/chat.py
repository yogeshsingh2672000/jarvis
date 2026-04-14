import logging
import time

from fastapi import APIRouter, HTTPException

from app.core.config import get_settings
from app.schemas.chat import ChatMetadata, ChatRequest, ChatResponse
from app.services.llm_service import LLMService
from app.services.memory_service import MemoryService
from app.services.prompt_builder import SYSTEM_PROMPT, build_context_block
from app.services.search_service import SearchService

router = APIRouter(prefix="/chat", tags=["chat"])
logger = logging.getLogger(__name__)


@router.post("", response_model=ChatResponse)
async def chat(payload: ChatRequest) -> ChatResponse:
    settings = get_settings()
    llm_service = LLMService(settings)
    search_service = SearchService(settings)
    memory_service = MemoryService(settings)

    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    started_at = time.perf_counter()
    logger.info("Incoming chat request use_memory=%s message=%s", payload.use_memory, message)

    memory_matches = []
    memory_used = False
    memory_duration_ms = 0
    memory_error = None
    memory_available, _ = await memory_service.is_available()

    if payload.use_memory and memory_service.enabled:
        memory_matches, memory_duration_ms, memory_error = await memory_service.search(message)
        memory_used = bool(memory_matches)

    sources, search_duration_ms, search_error = await search_service.search(message)
    search_used = bool(sources)

    context_block = build_context_block(message, memory_matches, sources)
    answer, llm_duration_ms, llm_error = await llm_service.generate_answer(SYSTEM_PROMPT, context_block)
    lm_available, _ = await llm_service.is_available()

    if llm_error:
        fallback_answer = _build_fallback_answer(search_error=search_error, memory_error=memory_error, sources=sources)
        answer = fallback_answer

    latency_ms = int((time.perf_counter() - started_at) * 1000)
    metadata = ChatMetadata(
        memory_used=memory_used,
        search_used=search_used,
        model=settings.lm_studio_model,
        latency_ms=latency_ms,
        search_duration_ms=search_duration_ms,
        llm_duration_ms=llm_duration_ms,
        memory_duration_ms=memory_duration_ms if payload.use_memory else None,
        memory_available=memory_available,
        lm_studio_available=lm_available,
        search_error=search_error,
        llm_error=llm_error,
        memory_error=memory_error,
    )

    logger.info(
        "Chat response ready latency_ms=%s memory_used=%s search_used=%s sources=%s",
        latency_ms,
        memory_used,
        search_used,
        [source.url for source in sources],
    )
    debug = None
    if payload.debug:
        debug = {
            "context_block": context_block,
            "memory_matches": [item.__dict__ for item in memory_matches],
        }

    return ChatResponse(answer=answer, sources=sources, metadata=metadata, debug=debug)


def _build_fallback_answer(search_error: str | None, memory_error: str | None, sources: list) -> str:
    if sources:
        bullets = "\n".join(f"- [{source.title}]({source.url}): {source.snippet}" for source in sources)
        return (
            "LM Studio is currently unavailable, so I could not generate a full synthesized answer.\n\n"
            "Here are the most relevant web results I found:\n"
            f"{bullets}"
        )

    detail_parts = [part for part in [search_error, memory_error] if part]
    detail = f" Details: {' | '.join(detail_parts)}." if detail_parts else ""
    return (
        "I could not reach the local model right now, and there were no usable web results to summarize."
        f"{detail} Please confirm LM Studio is running on http://localhost:1234."
    )
