const audioBlobCache = new Map<string, string>();
let activeHtmlAudio: HTMLAudioElement | null = null;

export function stopAllAudio() {
  if (activeHtmlAudio) {
    activeHtmlAudio.pause();
    activeHtmlAudio.currentTime = 0;
    activeHtmlAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserFallback(
  text: string,
  speechCode: string,
  rate: number,
  onEnd?: () => void
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = speechCode;
  utter.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(speechCode.split('-')[0].toLowerCase()));
  if (match) utter.voice = match;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}

export async function playTargetSpeech({
  text,
  languageName,
  speechCode,
  rate = 1,
  useCloudTts = true,
  onEnd,
}: {
  text: string;
  languageName: string;
  speechCode: string;
  rate?: number;
  useCloudTts?: boolean;
  onEnd?: () => void;
}): Promise<void> {
  stopAllAudio();
  const cleanText = text.trim();
  if (!cleanText) {
    onEnd?.();
    return;
  }

  const cacheKey = `${languageName}::${cleanText}`;

  if (useCloudTts) {
    try {
      let objectUrl = audioBlobCache.get(cacheKey);
      if (!objectUrl) {
        const resp = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText, languageName }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
          if (data.audioBase64) {
            const binary = atob(data.audioBase64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
            objectUrl = URL.createObjectURL(blob);
            audioBlobCache.set(cacheKey, objectUrl);
          }
        }
      }

      if (objectUrl) {
        const audio = new Audio(objectUrl);
        audio.playbackRate = rate;
        activeHtmlAudio = audio;
        audio.onended = () => {
          if (activeHtmlAudio === audio) activeHtmlAudio = null;
          onEnd?.();
        };
        audio.onerror = () => {
          if (activeHtmlAudio === audio) activeHtmlAudio = null;
          speakWithBrowserFallback(cleanText, speechCode, rate, onEnd);
        };
        await audio.play();
        return;
      }
    } catch {
      // Fall back to Web Speech API transparently if network or TTS quota fails
    }
  }

  speakWithBrowserFallback(cleanText, speechCode, rate, onEnd);
}
