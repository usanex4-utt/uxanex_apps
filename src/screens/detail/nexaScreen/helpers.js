// ============================================================
// WEB SPEECH RECOGNITION
// ============================================================
export function createWebRecognition(onResult, onEnd, onError) {
  if (typeof window === "undefined") return null;

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  if (!SR) return null;

  const rec = new SR();

  rec.lang = "en-IN";
  rec.interimResults = true;
  rec.continuous = false;

  rec.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0].transcript)
      .join("")
      .trim();

    const lastResult = event.results[event.results.length - 1];
    onResult({
      transcript,
      isFinal: lastResult?.isFinal ?? false,
    });
  };

  rec.onend = onEnd;
  rec.onerror = (event) => onError(event.error || "speech-error");

  return rec;
}
