import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { speakText, stopSpeaking } from '../utils/speakText';

interface SpeakButtonProps {
  text: string;
  label?: string;
  className?: string;
}

export function SpeakButton({ text, label, className = '' }: SpeakButtonProps) {
  const { lang, t } = useLanguage();
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
    setNotice('');
  }, [lang]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5500);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleToggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setNotice('');
    const res = speakText(
      text,
      lang,
      () => setSpeaking(false),
      () => {
        setSpeaking(false);
        setNotice(t.voice.noOsVoice);
      }
    );
    if (!res.supported) {
      setNotice(res.message || t.voice.unsupported);
      setSpeaking(false);
      return;
    }
    if (res.missingVoice) {
      setNotice(t.voice.noOsVoice);
      setSpeaking(false);
      return;
    }
    setSpeaking(res.speaking);
  };

  const listenLabel = label || t.voice.listen;
  const stopLabel = t.voice.stop;

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={speaking ? `${stopLabel} voice playback` : `${listenLabel} aloud`}
        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
          speaking
            ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
            : 'border-[#166534]/30 bg-[#DCFCE7]/60 text-[#166534] hover:bg-[#DCFCE7]'
        } ${className}`}
      >
        {speaking ? (
          <>
            <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{stopLabel}</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{listenLabel}</span>
          </>
        )}
      </button>
      {notice && (
        <span
          role="status"
          className="rounded-lg border border-[#FDE68A] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-medium text-[#92400E]"
        >
          {notice}
        </span>
      )}
    </div>
  );
}
