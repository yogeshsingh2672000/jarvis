from typing import List

from app.schemas.chat import SourceItem
from app.services.memory_service import MemoryMatch


SYSTEM_PROMPT = """You are Jarvis, a concise local AI assistant running on a Windows laptop.
Rules:
- Answer clearly and efficiently.
- Prefer the provided memory and web context before using general knowledge.
- Do not invent facts that are not supported by the provided context.
- If the web evidence is weak or partial, say so directly.
- When citing web sources, use markdown links in the form [Title](URL).
- Keep answers practical and readable for a desktop assistant UI."""


def build_context_block(
    question: str,
    memory_matches: List[MemoryMatch],
    sources: List[SourceItem],
) -> str:
    memory_section = _format_memory(memory_matches)
    web_section = _format_web(sources)
    return f"""MEMORY CONTEXT
{memory_section}

WEB CONTEXT
{web_section}

USER QUESTION
{question}
"""


def _format_memory(matches: List[MemoryMatch]) -> str:
    if not matches:
        return "No relevant memory entries were found."

    lines = []
    for idx, item in enumerate(matches, start=1):
        metadata = item.metadata or {}
        tag = metadata.get("tag") or metadata.get("project") or "memory"
        lines.append(f"{idx}. ({tag}, score={item.score:.3f}) {item.content}")
    return "\n".join(lines)


def _format_web(sources: List[SourceItem]) -> str:
    if not sources:
        return "No web search results are available."

    lines = []
    for idx, source in enumerate(sources, start=1):
        lines.append(
            f"{idx}. Rank: {idx}\n"
            f"   Title: {source.title}\n"
            f"   URL: {source.url}\n"
            f"   Snippet: {source.snippet}"
        )
    return "\n".join(lines)
