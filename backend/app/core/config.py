from functools import lru_cache
from typing import List, Optional

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Jarvis Assistant Backend"
    environment: str = "development"
    log_level: str = "INFO"
    api_prefix: str = "/api"
    cors_origins_raw: str = "http://localhost:3000,http://127.0.0.1:3000"

    lm_studio_base_url: str = "http://localhost:1234/v1"
    lm_studio_model: str = "llama-3-8b-instruct"
    lm_studio_timeout_seconds: float = 60.0
    lm_studio_temperature: float = 0.2
    lm_studio_max_tokens: int = 512

    search_enabled: bool = True
    search_max_results: int = 3
    search_timeout_seconds: float = 12.0

    memory_enabled: bool = False
    database_url: Optional[str] = None
    memory_table_name: str = "assistant_memory"
    memory_top_k: int = 3
    memory_min_score: float = 0.25
    memory_embedding_model: str = "nomic-embed-text-v1.5.Q4_K_M.gguf"
    memory_embedding_dimensions: int = 768

    request_timeout_seconds: float = 90.0
    health_check_timeout_seconds: float = 5.0

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("cors_origins_raw")
    @classmethod
    def validate_cors_origins_raw(cls, value: str) -> str:
        return value.strip()

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins_raw.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
