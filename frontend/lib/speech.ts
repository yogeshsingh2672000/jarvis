export type RecognitionStatus = "idle" | "listening" | "unsupported";

export type RecognitionResult = {
  transcript: string;
  isFinal: boolean;
};

type SpeechRecognitionConstructor = new () => SpeechRecognition;

declare global {
  interface Window {
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
    SpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function getSpeechRecognition(): SpeechRecognition | null {
  if (typeof window === "undefined") {
    return null;
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  return Recognition ? new Recognition() : null;
}

export function configureRecognition(
  recognition: SpeechRecognition,
  onResult: (result: RecognitionResult) => void,
  onStatusChange: (status: RecognitionStatus) => void,
  onError: (message: string) => void,
): void {
  recognition.lang = "en-US";
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => onStatusChange("listening");
  recognition.onend = () => onStatusChange("idle");
  recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
    const errorMap: Record<string, string> = {
      "audio-capture": "No microphone was detected.",
      "not-allowed": "Microphone permission was denied.",
      "no-speech": "No speech was detected. Please try again.",
      aborted: "Speech recognition was stopped.",
      network: "Speech recognition encountered a browser/network issue.",
    };
    onError(errorMap[event.error] || `Speech recognition error: ${event.error}`);
  };

  recognition.onresult = (event: SpeechRecognitionEvent) => {
    let transcript = "";
    let isFinal = false;

    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      transcript += event.results[index][0]?.transcript ?? "";
      isFinal = event.results[index].isFinal;
    }

    onResult({
      transcript: transcript.trim(),
      isFinal,
    });
  };
}

export function pickPreferredVoice(): SpeechSynthesisVoice | null {
  return pickVoiceById();
}

export function listAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }

  const voices = window.speechSynthesis.getVoices();
  return voices;
}

export function getVoiceId(voice: SpeechSynthesisVoice): string {
  return voice.voiceURI || voice.name;
}

export function pickVoiceById(voiceId?: string | null): SpeechSynthesisVoice | null {
  const voices = listAvailableVoices();
  if (!voices.length) {
    return null;
  }

  if (voiceId) {
    const matched = voices.find((voice) => getVoiceId(voice) === voiceId || voice.name === voiceId);
    if (matched) {
      return matched;
    }
  }

  const preferred = voices.find((voice) => /en-/i.test(voice.lang) && /david|guy|ryan|mark|edge/i.test(voice.name));
  return preferred || voices.find((voice) => /en-/i.test(voice.lang)) || voices[0] || null;
}

export function speakText(
  text: string,
  voiceId?: string | null,
  onStart?: () => void,
  onEnd?: () => void,
  onError?: (message: string) => void,
): SpeechSynthesisUtterance | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onError?.("Text-to-speech is not supported in this browser.");
    return null;
  }

  if (!text.trim()) {
    onError?.("There is no response text to speak.");
    return null;
  }

  window.speechSynthesis.cancel();
  window.speechSynthesis.resume();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = pickVoiceById(voiceId);
  if (utterance.voice?.lang) {
    utterance.lang = utterance.voice.lang;
  }
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;
  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onError?.("Speech playback failed.");

  window.speechSynthesis.speak(utterance);
  return utterance;
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
