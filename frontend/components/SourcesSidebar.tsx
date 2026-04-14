"use client";

import { SourceItem } from "@/lib/types";

type Props = {
  sources: SourceItem[];
};

export function SourcesSidebar({ sources }: Props) {
  return (
    <aside className="panel sources-panel">
      <div className="panel-header">
        <h2>Sources</h2>
      </div>
      {sources.length === 0 ? <p className="muted-text">No sources available yet.</p> : null}
      <div className="sources-list">
        {sources.map((source) => (
          <a key={source.url} className="source-card" href={source.url} target="_blank" rel="noreferrer">
            <span className="source-title">{source.title}</span>
            <span className="source-url">{source.url}</span>
            {source.snippet ? <span className="source-snippet">{source.snippet}</span> : null}
          </a>
        ))}
      </div>
    </aside>
  );
}
