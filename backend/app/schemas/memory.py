from typing import List, Optional

from pydantic import BaseModel, Field


class MemorySearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    top_k: int = Field(default=3, ge=1, le=10)


class MemoryInsertRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=8000)
    metadata: Optional[dict] = None


class MemoryItem(BaseModel):
    id: str
    content: str
    score: Optional[float] = None
    metadata: Optional[dict] = None


class MemorySearchResponse(BaseModel):
    enabled: bool
    available: bool
    items: List[MemoryItem]
    error: Optional[str] = None


class MemoryInsertResponse(BaseModel):
    enabled: bool
    available: bool
    inserted: bool
    id: Optional[str] = None
    error: Optional[str] = None
