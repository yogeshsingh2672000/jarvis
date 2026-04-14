import asyncio
import logging
import re
import time
from typing import List, Tuple
from urllib.parse import quote_plus, urlparse

import httpx
from bs4 import BeautifulSoup

from app.core.config import Settings
from app.schemas.chat import SourceItem

logger = logging.getLogger(__name__)


class SearchService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    async def search(self, query: str) -> Tuple[List[SourceItem], int, str | None]:
        if not self.settings.search_enabled:
            return [], 0, "Search is disabled."

        started_at = time.perf_counter()
        try:
            raw_results = await asyncio.wait_for(self._run_search(query), timeout=self.settings.search_timeout_seconds)
        except Exception as exc:
            duration_ms = int((time.perf_counter() - started_at) * 1000)
            logger.warning("Search failed for query=%s error=%s", query, exc)
            return [], duration_ms, str(exc)

        cleaned = self._clean_results(raw_results)
        duration_ms = int((time.perf_counter() - started_at) * 1000)
        logger.info(
            "Search completed query=%s duration_ms=%s sources=%s",
            query,
            duration_ms,
            [item.url for item in cleaned],
        )
        return cleaned, duration_ms, None

    async def _run_search(self, query: str) -> list[dict]:
        search_url = f"https://www.google.com/search?q={quote_plus(query)}&hl=en"
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept-Language": "en-US,en;q=0.9",
        }

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(self.settings.search_timeout_seconds),
            follow_redirects=True,
            headers=headers,
        ) as client:
            response = await client.get(search_url)
            response.raise_for_status()

        return self._parse_google_results(response.text)

    def _clean_results(self, raw_results: list[dict]) -> List[SourceItem]:
        seen_urls: set[str] = set()
        ranked_sources: list[tuple[float, SourceItem]] = []

        for item in raw_results:
            url = (item.get("href") or item.get("url") or "").strip()
            title = (item.get("title") or "").strip()
            snippet = (item.get("body") or item.get("snippet") or "").strip()

            if not url or not title:
                continue

            normalized = self._normalize_url(url)
            if normalized in seen_urls:
                continue

            seen_urls.add(normalized)
            source = SourceItem(
                title=title[:200],
                url=url,
                snippet=" ".join(snippet.split())[:320],
            )
            ranked_sources.append((self._score_result(source), source))

        ranked_sources.sort(key=lambda item: item[0], reverse=True)
        sources = [source for _, source in ranked_sources[: self.settings.search_max_results]]
        logger.info(
            "Google results ranked=%s",
            [{"title": source.title, "url": source.url} for source in sources],
        )
        return sources

    def _score_result(self, source: SourceItem) -> float:
        text = f"{source.title} {source.snippet}".lower()
        domain = urlparse(source.url).netloc.lower()
        score = 0.0

        if any(token in domain for token in ("wikipedia.org", "github.com", "arxiv.org", "openai.com", "microsoft.com")):
            score += 0.45
        if any(token in domain for token in ("blogspot.", "pinterest.", "quora.", "medium.com")):
            score -= 0.2
        if source.url.startswith("https://"):
            score += 0.05
        if re.search(r"\b(official|documentation|release|news|guide|latest|research)\b", text):
            score += 0.2
        score += min(len(text) / 600.0, 0.35)

        return score

    def _parse_google_results(self, html: str) -> list[dict]:
        soup = BeautifulSoup(html, "html.parser")
        results: list[dict] = []

        for container in soup.select("div.g"):
            anchor = container.select_one("a[href]")
            title_node = container.select_one("h3")
            snippet_node = container.select_one("div.VwiC3b, span.aCOpRe, div[data-sncf='1']")

            if not anchor or not title_node:
                continue

            href = anchor.get("href", "").strip()
            if not href or href.startswith("/search") or "google.com" in href:
                continue

            results.append(
                {
                    "url": href,
                    "title": title_node.get_text(" ", strip=True),
                    "snippet": snippet_node.get_text(" ", strip=True) if snippet_node else "",
                }
            )

            if len(results) >= self.settings.search_max_results * 3:
                break

        return results

    @staticmethod
    def _normalize_url(url: str) -> str:
        parsed = urlparse(url)
        return f"{parsed.scheme}://{parsed.netloc}{parsed.path}".rstrip("/")
