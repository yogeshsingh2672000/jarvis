"use client";

import { ChatMetadata, HealthResponse } from "@/lib/types";

type Props = {
  listening: boolean;
  speaking: boolean;
  backendHealth: HealthResponse | null;
  metadata: ChatMetadata | null;
  error: string | null;
};

export function StatusPanel({ listening, speaking, backendHealth, metadata, error }: Props) {
  return (
    <section className="panel status-panel">
      <div className="panel-header">
        <h2>Status</h2>
      </div>
      <div className="status-grid">
        <StatusItem label="Microphone" value={listening ? "Listening" : "Idle"} />
        <StatusItem label="Voice" value={speaking ? "Speaking" : "Silent"} />
        <StatusItem label="Backend" value={backendHealth ? backendHealth.status : "Checking"} />
        <StatusItem
          label="LM Studio"
          value={backendHealth?.lm_studio.available ? "Online" : backendHealth ? "Offline" : "Checking"}
        />
        <StatusItem
          label="Memory"
          value={
            metadata
              ? metadata.memory_used
                ? "Used"
                : metadata.memory_available
                  ? "Available"
                  : "Unavailable"
              : backendHealth?.memory.available
                ? "Available"
                : "Unavailable"
          }
        />
        <StatusItem label="Latency" value={metadata ? `${metadata.latency_ms} ms` : "-"} />
      </div>
      {metadata ? (
        <div className="status-notes">
          <p>Model: {metadata.model}</p>
          <p>Search: {metadata.search_used ? "Used" : "Not used"}</p>
          <p>Search timing: {metadata.search_duration_ms ?? "-"} ms</p>
          <p>LLM timing: {metadata.llm_duration_ms ?? "-"} ms</p>
          <p>Memory timing: {metadata.memory_duration_ms ?? "-"} ms</p>
        </div>
      ) : null}
      {error ? <p className="error-text">{error}</p> : null}
      {backendHealth ? (
        <div className="status-notes">
          <p>LM detail: {backendHealth.lm_studio.detail}</p>
          <p>Memory detail: {backendHealth.memory.detail}</p>
        </div>
      ) : null}
    </section>
  );
}

function StatusItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="status-item">
      <span className="status-label">{label}</span>
      <span className="status-value">{value}</span>
    </div>
  );
}
