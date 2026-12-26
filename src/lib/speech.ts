import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativeTtsPluginInterface {
  isAvailable(): Promise<{ available: boolean; japaneseAvailable: boolean }>;
  speak(options: { text: string; rate?: number }): Promise<{ ok: boolean; reason?: string }>;
  stop(): Promise<void>;
}

const NativeTts = registerPlugin<NativeTtsPluginInterface>('NativeTts');

let cachedJaVoice: SpeechSynthesisVoice | null = null;
let voiceListenerBound = false;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let webSpeakTimer: number | null = null;

function hasWebSpeech(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function isSpeechSupported(): boolean {
  if (Capacitor.isNativePlatform()) {
    return true;
  }
  return hasWebSpeech();
}

function pickJapaneseVoice(): SpeechSynthesisVoice | null {
  if (!hasWebSpeech()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  const exactOffline = voices.find(
    (v) => v.lang.toLowerCase() === 'ja-jp' && v.localService,
  );
  if (exactOffline) return exactOffline;
  const exact = voices.find((v) => v.lang.toLowerCase() === 'ja-jp');
  if (exact) return exact;
  const prefix = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
  return prefix ?? null;
}

function ensureVoiceSync() {
  if (!hasWebSpeech() || voiceListenerBound) return;
  voiceListenerBound = true;
  cachedJaVoice = pickJapaneseVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    cachedJaVoice = pickJapaneseVoice();
  });
}

export function stopSpeech(): void {
  if (webSpeakTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(webSpeakTimer);
    webSpeakTimer = null;
  }
  activeUtterance = null;
  if (Capacitor.isNativePlatform()) {
    NativeTts.stop().catch(() => {});
    return;
  }
  if (!hasWebSpeech()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors
  }
}

export async function speakJapanese(
  text: string,
  rate = 1,
): Promise<{ ok: boolean; reason?: string }> {
  const clampedRate = Math.min(1.5, Math.max(0.6, rate));

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await NativeTts.speak({ text, rate: clampedRate });
      if (res && typeof res.ok === 'boolean') {
        return res;
      }
      return { ok: true };
    } catch {
      return {
        ok: false,
        reason: 'Gagal memutar suara Jepang pada perangkat Android.',
      };
    }
  }

  if (!hasWebSpeech()) {
    return {
      ok: false,
      reason: 'Browser atau perangkat ini tidak mendukung Speech Synthesis (TTS).',
    };
  }

  ensureVoiceSync();

  try {
    const synth = window.speechSynthesis;
    if (webSpeakTimer !== null) {
      window.clearTimeout(webSpeakTimer);
      webSpeakTimer = null;
    }

    const wasBusy = synth.speaking || synth.pending;
    if (wasBusy) {
      synth.cancel();
    }
    if (synth.paused) {
      synth.resume();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = clampedRate;
    const voice = cachedJaVoice ?? pickJapaneseVoice();
    if (voice) {
      utterance.voice = voice;
    }
    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = null;
    };
    utterance.onerror = () => {
      if (activeUtterance === utterance) activeUtterance = null;
    };
    activeUtterance = utterance;

    if (wasBusy) {
      await new Promise<void>((resolve) => {
        webSpeakTimer = window.setTimeout(() => {
          webSpeakTimer = null;
          synth.speak(utterance);
          resolve();
        }, 40);
      });
    } else {
      synth.speak(utterance);
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: 'Gagal memutar suara Jepang pada perangkat ini.',
    };
  }
}
