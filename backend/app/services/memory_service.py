from __future__ import annotations

import logging
import math
import time
import uuid
from dataclasses import dataclass
from typing import Any, List, Optional, Tuple

import httpx

from app.core.config import Settings

logger = logging.getLogger(__name__)

try:
    import asyncpg
except Exception:  # pragma: no cover - handled by availability checks
    asyncpg = None


@dataclass
class MemoryMatch:
    id: str
    content: str
    score: float
    metadata: Optional[dict[str, Any]]


class MemoryService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @property
    def enabled(self) -> bool:
        return self.settings.memory_enabled

    async def is_available(self) -> tuple[bool, str]:
        if not self.enabled:
            return False, "Memory is disabled."
        if not self.settings.database_url:
            return False, "DATABASE_URL is not configured."
        if asyncpg is None:
            return False, "asyncpg is not installed."

        try:
            conn = await asyncpg.connect(self.settings.database_url, timeout=3)
            await conn.close()
            return True, "Memory database reachable."
        except Exception as exc:
            return False, f"Memory database unavailable: {exc}"

    async def search(self, query: str, top_k: Optional[int] = None) -> Tuple[List[MemoryMatch], int, str | None]:
        if not self.enabled:
            return [], 0, "Memory is disabled."

        available, detail = await self.is_available()
        if not available:
            return [], 0, detail

        started_at = time.perf_counter()
        try:
            embedding = await self._embed_text(query)
            matches = await self._query_similar(embedding, top_k or self.settings.memory_top_k)
            filtered = [item for item in matches if item.score >= self.settings.memory_min_score]
            duration_ms = int((time.perf_counter() - started_at) * 1000)
            logger.info("Memory search completed query=%s duration_ms=%s matches=%s", query, duration_ms, len(filtered))
            return filtered, duration_ms, None
        except Exception as exc:
            duration_ms = int((time.perf_counter() - started_at) * 1000)
            logger.warning("Memory search failed query=%s error=%s", query, exc)
            return [], duration_ms, str(exc)

    async def insert(self, content: str, metadata: Optional[dict[str, Any]] = None) -> Tuple[bool, Optional[str], str | None]:
        if not self.enabled:
            return False, None, "Memory is disabled."

        available, detail = await self.is_available()
        if not available:
            return False, None, detail

        item_id = str(uuid.uuid4())
        try:
            embedding = await self._embed_text(content)
            await self._insert_row(item_id, content, embedding, metadata or {})
            logger.info("Memory item inserted id=%s", item_id)
            return True, item_id, None
        except Exception as exc:
            logger.warning("Memory insert failed error=%s", exc)
            return False, None, str(exc)

    async def _embed_text(self, text: str) -> list[float]:
        payload = {
            "model": self.settings.memory_embedding_model,
            "input": text,
        }
        timeout = httpx.Timeout(self.settings.lm_studio_timeout_seconds)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(f"{self.settings.lm_studio_base_url}/embeddings", json=payload)
            response.raise_for_status()
            data = response.json()

        embedding = data.get("data", [{}])[0].get("embedding")
        if not isinstance(embedding, list) or not embedding:
            raise ValueError("Malformed embedding response from LM Studio.")

        return [float(value) for value in embedding]

    async def _query_similar(self, embedding: list[float], top_k: int) -> list[MemoryMatch]:
        vector_literal = self._to_pgvector_literal(embedding)
        sql = f"""
        SELECT id::text, content, metadata, 1 - (embedding <=> $1::vector) AS score
        FROM {self.settings.memory_table_name}
        ORDER BY embedding <=> $1::vector
        LIMIT $2
        """

        conn = await asyncpg.connect(self.settings.database_url, timeout=5)
        try:
            rows = await conn.fetch(sql, vector_literal, top_k)
        finally:
            await conn.close()

        return [
            MemoryMatch(
                id=row["id"],
                content=row["content"],
                score=max(0.0, min(1.0, float(row["score"]) if row["score"] is not None else 0.0)),
                metadata=row["metadata"],
            )
            for row in rows
        ]

    async def _insert_row(
        self,
        item_id: str,
        content: str,
        embedding: list[float],
        metadata: dict[str, Any],
    ) -> None:
        vector_literal = self._to_pgvector_literal(embedding)
        sql = f"""
        INSERT INTO {self.settings.memory_table_name} (id, content, embedding, metadata)
        VALUES ($1::uuid, $2, $3::vector, $4::jsonb)
        """

        conn = await asyncpg.connect(self.settings.database_url, timeout=5)
        try:
            await conn.execute(sql, item_id, content, vector_literal, metadata)
        finally:
            await conn.close()

    @staticmethod
    def _to_pgvector_literal(embedding: list[float]) -> str:
        return "[" + ",".join(f"{value:.8f}" if math.isfinite(value) else "0.0" for value in embedding) + "]"
