"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

import { sendChat } from "@/lib/api";
import {
  configureRecognition,
  getVoiceId,
  getSpeechRecognition,
  listAvailableVoices,
  pickPreferredVoice,
  speakText,
  stopSpeaking,
} from "@/lib/speech";
import { VisualizerState } from "@/lib/types";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

type InputMode = "type" | "voice";

export default function Home() {
  const [setupComplete, setSetupComplete] = useState(false);
  const [mode, setMode] = useState<InputMode>("voice");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Jarvis is ready. Start speaking naturally.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState("");

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const pauseTimerRef = useRef<number | null>(null);

  const visualizerState: VisualizerState = useMemo(() => {
    if (speaking) {
      return "speaking";
    }
    if (loading) {
      return "thinking";
    }
    if (listening) {
      return "listening";
    }
    return "idle";
  }, [listening, loading, speaking]);

  const appendAssistantMessage = (text: string) => {
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text }]);
  };

  const appendUserMessage = (text: string) => {
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text }]);
  };

  const interruptAssistantPlayback = () => {
    stopSpeaking();
    setSpeaking(false);
  };

  const cancelPendingRequest = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  };

  const performSubmit = async (rawMessage?: string, allowInterrupt = false) => {
    const message = (rawMessage ?? input).trim();
    if (!message) {
      return;
    }

    if (loading && !allowInterrupt) {
      return;
    }

    if (pauseTimerRef.current) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }

    if (loading && allowInterrupt) {
      cancelPendingRequest();
      appendAssistantMessage("Interrupted. Listening to your latest request.");
    }

    abortRef.current = new AbortController();
    interruptAssistantPlayback();
    setLoading(true);

    appendUserMessage(message);
    setInput("");

    try {
      const response = await sendChat(
        {
          message,
          use_memory: true,
        },
        abortRef.current.signal,
      );

      appendAssistantMessage(response.answer);

      const plainText = response.answer.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1");
      speakText(
        plainText,
        selectedVoiceId,
        () => setSpeaking(true),
        () => setSpeaking(false),
        (speechError) => appendAssistantMessage(speechError),
      );
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        appendAssistantMessage((error as Error).message || "The backend is unavailable right now.");
      }
    } finally {
      setLoading(false);
    }
  };

  const schedulePauseSend = (transcript: string, delayMs: number) => {
    if (pauseTimerRef.current) {
      window.clearTimeout(pauseTimerRef.current);
    }

    pauseTimerRef.current = window.setTimeout(() => {
      recognitionRef.current?.stop();
      setListening(false);
      void performSubmit(transcript, true);
    }, delayMs);
  };

  const stopListening = () => {
    if (pauseTimerRef.current) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    recognitionRef.current?.stop();
    setListening(false);
  };

  const startListening = () => {
    if (!speechSupported) {
      appendAssistantMessage("Voice mode is not supported in this browser. Please switch to text input.");
      return;
    }

    try {
      interruptAssistantPlayback();
      if (loading) {
        cancelPendingRequest();
        appendAssistantMessage("Interrupted. Listening for your next instruction.");
      }
      recognitionRef.current?.start();
    } catch {
      appendAssistantMessage("Microphone is busy or permission is blocked. Please try again.");
    }
  };

  const toggleVoiceCapture = () => {
    if (listening) {
      stopListening();
      return;
    }
    startListening();
  };

  const previewVoice = () => {
    const previewText =
      mode === "voice"
        ? "Hello, I am Jarvis. I will listen first and answer naturally."
        : "Hello, I am Jarvis. Type to me anytime, and I will answer with this selected voice.";

    interruptAssistantPlayback();
    speakText(
      previewText,
      selectedVoiceId,
      () => setSpeaking(true),
      () => setSpeaking(false),
      () => setSpeaking(false),
    );
  };

  const submitMessage = async (rawMessage?: string) => {
    await performSubmit(rawMessage, false);
  };

  useEffect(() => {
    const recognition = getSpeechRecognition();
    if (!recognition) {
      setSpeechSupported(false);
      return;
    }

    setSpeechSupported(true);
    configureRecognition(
      recognition,
      ({ transcript, isFinal }) => {
        if (!transcript) {
          return;
        }

        interruptAssistantPlayback();
        setInput(transcript);
        schedulePauseSend(transcript, isFinal ? 120 : 900);
      },
      (status) => setListening(status === "listening"),
      (message) => appendAssistantMessage(message),
    );

    recognitionRef.current = recognition;
    return () => {
      recognition.stop();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const syncVoices = () => {
        const available = listAvailableVoices();
        setVoices(available);
        setSelectedVoiceId((current) => {
          if (current && available.some((voice) => getVoiceId(voice) === current)) {
            return current;
          }
          const preferred = pickPreferredVoice();
          return preferred ? getVoiceId(preferred) : available[0] ? getVoiceId(available[0]) : "";
        });
      };

      syncVoices();
      const handleVoicesChanged = () => syncVoices();
      window.speechSynthesis.onvoiceschanged = handleVoicesChanged;

      return () => {
        window.speechSynthesis.onvoiceschanged = null;
      };
    }
  }, []);

  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      if (pauseTimerRef.current) {
        window.clearTimeout(pauseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.code === "Space" && setupComplete && mode === "voice") {
        event.preventDefault();
        toggleVoiceCapture();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setupComplete, mode, listening, loading, speaking]);

  const switchMode = (nextMode: InputMode) => {
    if (nextMode === mode) {
      return;
    }

    setMode(nextMode);
    setInput("");

    if (nextMode === "type") {
      stopListening();
      return;
    }

    if (setupComplete && speechSupported) {
      startListening();
    }
  };

  const enterAssistant = () => {
    setSetupComplete(true);
    setMessages([
      {
        id: crypto.randomUUID(),
        role: "assistant",
        text:
          mode === "voice"
            ? "Jarvis is ready. Start speaking naturally."
            : "Jarvis is ready. Type your first message whenever you want.",
      },
    ]);

    if (mode === "voice" && speechSupported) {
      window.setTimeout(() => startListening(), 200);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitMessage();
  };

  if (!setupComplete) {
    return (
      <main className="screen-shell">
        <section className="setup-surface">
          <div className="setup-header">
            <p className="setup-eyebrow">Jarvis Setup</p>
            <h1 className="setup-title">Choose your voice and conversation style.</h1>
            <p className="setup-copy">
              Configure Jarvis once here, then the main assistant screen stays clean and focused.
            </p>
          </div>

          <div className="setup-card">
            <p className="setup-label">Interaction mode</p>
            <div className="setup-toggle">
              <button
                className={`toggle-chip ${mode === "voice" ? "active" : ""}`}
                type="button"
                onClick={() => switchMode("voice")}
              >
                Voice first
              </button>
              <button
                className={`toggle-chip ${mode === "type" ? "active" : ""}`}
                type="button"
                onClick={() => switchMode("type")}
              >
                Text input
              </button>
            </div>
          </div>

          <div className="setup-card">
            <p className="setup-label">Speaker voice</p>
            <select className="voice-picker" value={selectedVoiceId} onChange={(event) => setSelectedVoiceId(event.target.value)}>
              {voices.map((voice) => (
                <option key={getVoiceId(voice)} value={getVoiceId(voice)}>
                  {voice.name}
                </option>
              ))}
            </select>
            <button className="preview-button" type="button" onClick={previewVoice} disabled={!selectedVoiceId}>
              Play voice demo
            </button>
          </div>

          <button className="continue-button" type="button" onClick={enterAssistant}>
            Open Jarvis
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="screen-shell">
      <section className="phone-surface">
        <div className={`voice-mark voice-mark-${visualizerState}`}>
          <div className="voice-blob voice-blob-top" />
          <div className="voice-blob voice-blob-right" />
          <div className="voice-blob voice-blob-bottom" />
          <div className="voice-blob voice-blob-left" />
          <div className="voice-dot" />
        </div>

        <p className="status-copy">
          {mode === "voice"
            ? listening
              ? "Natural pause will send"
              : loading
                ? "Working on your response"
                : speaking
                  ? "Playing response"
                  : "Tap Talk to begin"
            : loading
              ? "Sending your message"
              : "Text input is ready"}
        </p>

        <div className="chat-strip" ref={messagesRef}>
          {messages.slice(-2).map((message) => (
            <div key={message.id} className={`strip-message ${message.role}`}>
              {message.text}
            </div>
          ))}
        </div>

        <form className="bottom-panel" onSubmit={handleSubmit}>
          <div className="mode-toggle">
            <button
              className={`toggle-chip ${mode === "type" ? "active" : ""}`}
              type="button"
              onClick={() => switchMode("type")}
            >
              Text input
            </button>
            <button
              className={`toggle-chip ${mode === "voice" ? "active" : ""}`}
              type="button"
              onClick={() => switchMode("voice")}
            >
              Voice first
            </button>
          </div>

          {mode === "type" ? (
            <div className="type-composer">
              <input
                className="type-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Type your message..."
                disabled={loading}
              />
              <button className="round-action stop-action" type="submit" disabled={loading || !input.trim()}>
                <span className="send-glyph">&#8593;</span>
              </button>
            </div>
          ) : (
            <div className="voice-actions">
              <button
                className="round-action mute-action"
                type="button"
                onClick={interruptAssistantPlayback}
                disabled={!speaking}
                title="Stop voice playback"
              >
                <span className="action-label">Mute</span>
              </button>
              <button
                className="round-action stop-action"
                type="button"
                onClick={toggleVoiceCapture}
                disabled={loading && !listening}
                title={listening ? "Stop listening" : "Start voice conversation"}
              >
                <span className="action-label">{listening ? "Stop" : "Talk"}</span>
              </button>
            </div>
          )}
        </form>
      </section>
    </main>
  );
}
