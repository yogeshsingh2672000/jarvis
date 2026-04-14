export type SourceItem = {
  title: string;
  url: string;
  snippet: string;
};

export type ChatMetadata = {
  memory_used: boolean;
  search_used: boolean;
  model: string;
  latency_ms: number;
  search_duration_ms?: number | null;
  llm_duration_ms?: number | null;
  memory_duration_ms?: number | null;
  memory_available: boolean;
  lm_studio_available: boolean;
  search_error?: string | null;
  llm_error?: string | null;
  memory_error?: string | null;
};

export type ChatResponse = {
  answer: string;
  sources: SourceItem[];
  metadata: ChatMetadata;
  debug?: Record<string, unknown> | null;
};

export type ChatRequest = {
  message: string;
  use_memory: boolean;
  debug?: boolean;
};

export type HealthResponse = {
  status: string;
  app: string;
  lm_studio: {
    available: boolean;
    detail: string;
  };
  memory: {
    available: boolean;
    detail: string;
  };
};

export type VisualizerState = "idle" | "listening" | "thinking" | "speaking";
