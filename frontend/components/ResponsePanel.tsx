"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = {
  answer: string;
  loading: boolean;
  error: string | null;
};

export function ResponsePanel({ answer, loading, error }: Props) {
  return (
    <section className="panel response-panel">
      <div className="panel-header">
        <h2>Response</h2>
      </div>
      <div className="response-body">
        {loading ? <p className="muted-text">Jarvis is thinking...</p> : null}
        {!loading && error ? <p className="error-text">{error}</p> : null}
        {!loading && !error && !answer ? (
          <p className="muted-text">Your answer will appear here with clickable markdown citations.</p>
        ) : null}
        {!error && answer ? (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ node, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
            }}
          >
            {answer}
          </ReactMarkdown>
        ) : null}
      </div>
    </section>
  );
}
