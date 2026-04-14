import logging
import time
from typing import Any, Tuple

import httpx

from app.core.config import Settings

logger = logging.getLogger(__name__)


class LLMService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def is_available(self) -> tuple[bool, str]:
        try:
            timeout = httpx.Timeout(self.settings.health_check_timeout_seconds)
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.get(f"{self.settings.lm_studio_base_url}/models")
                response.raise_for_status()
            return True, "LM Studio is reachable."
        except Exception as exc:
            return False, f"LM Studio unavailable: {exc}"

    async def generate_answer(self, system_prompt: str, context_block: str) -> Tuple[str, int, str | None]:
        payload = {
            "model": self.settings.lm_studio_model,
            "temperature": self.settings.lm_studio_temperature,
            "max_tokens": self.settings.lm_studio_max_tokens,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": context_block},
            ],
        }

        started_at = time.perf_counter()
        try:
            timeout = httpx.Timeout(self.settings.lm_studio_timeout_seconds)
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.post(
                    f"{self.settings.lm_studio_base_url}/chat/completions",
                    json=payload,
                )
                response.raise_for_status()
                data = response.json()
                answer = self._extract_answer(data)
        except Exception as exc:
            duration_ms = int((time.perf_counter() - started_at) * 1000)
            logger.error("LLM request failed error=%s", exc)
            return "", duration_ms, str(exc)

        duration_ms = int((time.perf_counter() - started_at) * 1000)
        logger.info("LLM response completed duration_ms=%s", duration_ms)
        return answer, duration_ms, None

    @staticmethod
    def _extract_answer(data: dict[str, Any]) -> str:
        choices = data.get("choices")
        if not isinstance(choices, list) or not choices:
            raise ValueError("Malformed chat completion response: missing choices.")

        message = choices[0].get("message", {})
        content = message.get("content")
        if not isinstance(content, str) or not content.strip():
            raise ValueError("Malformed chat completion response: missing content.")

        return content.strip()
