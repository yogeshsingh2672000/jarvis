from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class SourceItem(BaseModel):
    title: str
    url: str
    snippet: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    use_memory: bool = True
    debug: bool = False


class ChatMetadata(BaseModel):
    memory_used: bool = False
    search_used: bool = False
    model: str
    latency_ms: int
    search_duration_ms: Optional[int] = None
    llm_duration_ms: Optional[int] = None
    memory_duration_ms: Optional[int] = None
    memory_available: bool = False
    lm_studio_available: bool = False
    search_error: Optional[str] = None
    llm_error: Optional[str] = None
    memory_error: Optional[str] = None


class ChatResponse(BaseModel):
    answer: str
    sources: List[SourceItem]
    metadata: ChatMetadata
    debug: Optional[Dict[str, Any]] = None
