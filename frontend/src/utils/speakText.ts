import { LanguagePreference } from '../data/types';

export interface SpeakResult {
  supported: boolean;
  speaking: boolean;
  missingVoice?: boolean;
  message?: string;
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message?: string) => void;
  onMissingVoice?: () => void;
}

export const LANG_LOCALE_MAP: Record<LanguagePreference, 'en-IN' | 'te-IN' | 'hi-IN'> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

const SPEECH_RATE = 0.92;
let activeSpeechId = 0;
let activeSpeaking = false;
let activeCancelCallback: (() => void) | null = null;

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function isSpeaking(): boolean {
  if (!isSpeechSupported()) return false;
  return activeSpeaking || Boolean(window.speechSynthesis.speaking);
}

export function stop(): void {
  activeSpeechId += 1;
  activeSpeaking = false;
  const notifyPrevious = activeCancelCallback;
  activeCancelCallback = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore synthesis cancel errors
    }
  }
  notifyPrevious?.();
}

export const stopSpeaking = stop;

export function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguagePreference
): SpeechSynthesisVoice | undefined {
  const locale = LANG_LOCALE_MAP[lang].toLowerCase();
  const short = lang.toLowerCase();
  const keyword = lang === 'te' ? 'telugu' : lang === 'hi' ? 'hindi' : 'english';

  if (lang === 'en') {
    return (
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
      voices.find(
        (v) => v.lang.toLowerCase() === 'en' || v.lang.toLowerCase().startsWith('en-')
      ) ||
      voices.find((v) => v.name.toLowerCase().includes(keyword))
    );
  }

  return (
    voices.find((v) => v.lang.toLowerCase() === locale) ||
    voices.find(
      (v) => v.lang.toLowerCase() === short || v.lang.toLowerCase().startsWith(`${short}-`)
    ) ||
    voices.find((v) => v.name.toLowerCase().includes(keyword))
  );
}

function waitForVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const current = synth.getVoices?.() ?? [];
  if (current.length > 0) return Promise.resolve(current);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', finish);
      }
      resolve(synth.getVoices?.() ?? []);
    };

    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', finish, { once: true });
    } else {
      synth.onvoiceschanged = finish;
    }
    setTimeout(finish, 800);
  });
}

export async function hasVoiceForLang(lang: LanguagePreference): Promise<boolean> {
  if (!isSpeechSupported()) return false;
  const voices = await waitForVoices(window.speechSynthesis);
  return Boolean(pickBestVoice(voices, lang));
}

export function speak(
  text: string,
  lang: LanguagePreference = 'en',
  callbacks?: SpeakCallbacks
): SpeakResult {
  if (!isSpeechSupported()) {
    const msg = 'Voice playback is not supported in this browser.';
    callbacks?.onError?.(msg);
    return { supported: false, speaking: false, message: msg };
  }

  const clean = text.trim();
  if (!clean) {
    return { supported: true, speaking: false };
  }

  try {
    const synth = window.speechSynthesis;
    const previousCancel = activeCancelCallback;
    activeCancelCallback = null;
    activeSpeechId += 1;
    const speechId = activeSpeechId;
    synth.cancel();
    previousCancel?.();

    activeSpeaking = true;
    activeCancelCallback = () => {
      callbacks?.onEnd?.();
    };

    const locale = LANG_LOCALE_MAP[lang] ?? 'en-IN';
    const speakWithVoices = (voices: SpeechSynthesisVoice[]): SpeakResult => {
      if (speechId !== activeSpeechId) {
        return { supported: true, speaking: false };
      }

      const matchedVoice = pickBestVoice(voices, lang);
      const missingVoice = (lang === 'te' || lang === 'hi') && !matchedVoice;

      // Keep utterance.lang set even if no OS voice matched; never substitute an English voice for te/hi.
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = matchedVoice?.lang || locale;
      utterance.rate = SPEECH_RATE;
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      if (missingVoice) {
        callbacks?.onMissingVoice?.();
      }

      const finish = (errored: boolean) => {
        if (speechId !== activeSpeechId) return;
        activeSpeaking = false;
        activeCancelCallback = null;
        if (errored) {
          callbacks?.onError?.();
        }
        callbacks?.onEnd?.();
      };

      utterance.onstart = () => {
        if (speechId !== activeSpeechId) return;
        activeSpeaking = true;
        callbacks?.onStart?.();
      };
      utterance.onend = () => finish(false);
      utterance.onerror = () => finish(true);

      synth.speak(utterance);
      return { supported: true, speaking: true, missingVoice };
    };

    const immediateVoices = synth.getVoices?.() ?? [];
    if (immediateVoices.length > 0) {
      return speakWithVoices(immediateVoices);
    }

    void waitForVoices(synth).then((loadedVoices) => {
      speakWithVoices(loadedVoices);
    });
    return { supported: true, speaking: true };
  } catch {
    activeSpeaking = false;
    activeCancelCallback = null;
    const msg = 'Unable to start voice playback on this device.';
    callbacks?.onError?.(msg);
    return { supported: false, speaking: false, message: msg };
  }
}

export function speakText(
  text: string,
  lang: LanguagePreference = 'en',
  onEnd?: () => void,
  onNoVoice?: () => void
): SpeakResult {
  return speak(text, lang, { onEnd, onMissingVoice: onNoVoice });
}
