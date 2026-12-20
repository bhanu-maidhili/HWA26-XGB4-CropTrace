import { LanguagePreference } from '../data/types';

export interface SpeakResult {
  supported: boolean;
  speaking: boolean;
  missingVoice?: boolean;
  message?: string;
}

export const LANG_LOCALE_MAP: Record<LanguagePreference, 'en-IN' | 'te-IN' | 'hi-IN'> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

let activeSpeechId = 0;

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeaking(): void {
  activeSpeechId += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore synthesis cancel errors
    }
  }
}

export function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguagePreference
): SpeechSynthesisVoice | undefined {
  const locale = LANG_LOCALE_MAP[lang].toLowerCase();
  const short = lang.toLowerCase();
  const keyword = lang === 'te' ? 'telugu' : lang === 'hi' ? 'hindi' : 'english';

  return (
    voices.find((v) => v.lang.toLowerCase() === locale) ||
    voices.find(
      (v) => v.lang.toLowerCase() === short || v.lang.toLowerCase().startsWith(`${short}-`)
    ) ||
    voices.find((v) => v.name.toLowerCase().includes(keyword)) ||
    (lang === 'en' ? voices.find((v) => v.lang.toLowerCase().startsWith('en')) : undefined)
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
    setTimeout(finish, 750);
  });
}

export function speakText(
  text: string,
  lang: LanguagePreference = 'en',
  onEnd?: () => void,
  onNoVoice?: () => void
): SpeakResult {
  if (!isSpeechSupported()) {
    return {
      supported: false,
      speaking: false,
      message: 'Voice playback is not supported in this browser.',
    };
  }

  const clean = text.trim();
  if (!clean) {
    return { supported: true, speaking: false };
  }

  try {
    const synth = window.speechSynthesis;
    activeSpeechId += 1;
    const speechId = activeSpeechId;
    synth.cancel();

    const locale = LANG_LOCALE_MAP[lang] ?? 'en-IN';
    const speakWithVoices = (voices: SpeechSynthesisVoice[]): SpeakResult => {
      if (speechId !== activeSpeechId) {
        return { supported: true, speaking: false };
      }

      const matchedVoice = pickBestVoice(voices, lang);
      if ((lang === 'te' || lang === 'hi') && !matchedVoice) {
        onNoVoice?.();
        onEnd?.();
        return {
          supported: true,
          speaking: false,
          missingVoice: true,
          message: 'No Telugu/Hindi voice installed on this device — showing translated text.',
        };
      }

      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = locale;
      utterance.rate = 0.95;
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
      if (onEnd) {
        utterance.onend = onEnd;
        utterance.onerror = onEnd;
      }
      synth.speak(utterance);
      return { supported: true, speaking: true };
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
    return {
      supported: false,
      speaking: false,
      message: 'Unable to start voice playback on this device.',
    };
  }
}
