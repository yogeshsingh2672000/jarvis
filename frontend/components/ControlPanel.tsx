"use client";

type Props = {
  input: string;
  setInput: (value: string) => void;
  loading: boolean;
  listening: boolean;
  speaking: boolean;
  useMemory: boolean;
  autoSpeak: boolean;
  speechSupported: boolean;
  onSubmit: () => void;
  onListen: () => void;
  onStopListening: () => void;
  onStopSpeaking: () => void;
  onToggleUseMemory: (value: boolean) => void;
  onToggleAutoSpeak: (value: boolean) => void;
};

export function ControlPanel({
  input,
  setInput,
  loading,
  listening,
  speaking,
  useMemory,
  autoSpeak,
  speechSupported,
  onSubmit,
  onListen,
  onStopListening,
  onStopSpeaking,
  onToggleUseMemory,
  onToggleAutoSpeak,
}: Props) {
  return (
    <section className="panel">
      <div className="input-row">
        <textarea
          aria-label="Ask Jarvis"
          className="prompt-input"
          value={input}
          placeholder="Ask about local AI, code, news, or your stored project notes..."
          onChange={(event) => setInput(event.target.value)}
          rows={4}
        />
      </div>

      <div className="controls-row">
        <button className="action-button primary" onClick={onSubmit} disabled={loading || !input.trim()}>
          {loading ? "Processing..." : "Ask Jarvis"}
        </button>
        <button
          className="action-button secondary"
          onClick={listening ? onStopListening : onListen}
          disabled={!speechSupported || loading}
        >
          {listening ? "Stop Listening" : "Listen"}
        </button>
        <button className="action-button secondary" onClick={onStopSpeaking} disabled={!speaking}>
          Stop Voice
        </button>
      </div>

      <div className="toggles-row">
        <label className="toggle">
          <input type="checkbox" checked={useMemory} onChange={(event) => onToggleUseMemory(event.target.checked)} />
          <span>Use memory if available</span>
        </label>
        <label className="toggle">
          <input type="checkbox" checked={autoSpeak} onChange={(event) => onToggleAutoSpeak(event.target.checked)} />
          <span>Speak responses aloud</span>
        </label>
      </div>

      {!speechSupported ? (
        <p className="warning-text">
          This browser does not support the Web Speech API microphone interface. Manual typing will still work.
        </p>
      ) : null}
    </section>
  );
}
