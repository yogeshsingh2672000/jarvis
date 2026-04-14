from pydantic import BaseModel


class HealthComponent(BaseModel):
    available: bool
    detail: str


class HealthResponse(BaseModel):
    status: str
    app: str
    lm_studio: HealthComponent
    memory: HealthComponent
