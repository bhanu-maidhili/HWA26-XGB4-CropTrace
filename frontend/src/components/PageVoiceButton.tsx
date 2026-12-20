import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { speak, stop } from '../utils/speakText';

interface PageVoiceButtonProps {
  text: string;
  label?: string;
  className?: string;
}

export function PageVoiceButton({ text, label, className = '' }: PageVoiceButtonProps) {
  const { lang, t } = useLanguage();
  const { pathname } = useLocation();
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    stop();
    setSpeaking(false);
    setNotice('');
  }, [lang, pathname]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6500);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleToggle = () => {
    if (speaking) {
      stop();
      setSpeaking(false);
      return;
    }
    setNotice('');
    const res = speak(text, lang, {
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
      onMissingVoice: () => setNotice(t.voice.noOsVoice),
    });
    if (!res.supported) {
      setNotice(t.voice.unsupported);
      setSpeaking(false);
      return;
    }
    setSpeaking(res.speaking);
  };

  const listenLabel = label || t.voice.listen;
  const stopLabel = t.voice.stop;

  return (
    <div className="inline-flex max-w-full flex-col items-start gap-1.5 print:hidden">
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={speaking}
        aria-label={speaking ? `${stopLabel} — ${t.voice.listen}` : listenLabel}
        className={`inline-flex min-h-[42px] max-w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-1 ${
          speaking
            ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
            : 'border-[#166534]/30 bg-[#DCFCE7]/70 text-[#166534] hover:bg-[#DCFCE7]'
        } ${className}`}
      >
        {speaking ? (
          <>
            <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{stopLabel}</span>
          </>
        ) : (
          <>
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{listenLabel}</span>
          </>
        )}
      </button>
      {notice && (
        <span
          role="status"
          className="max-w-[280px] sm:max-w-xs break-words rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-3 py-1.5 text-[11px] font-medium leading-snug text-[#92400E] shadow-sm"
        >
          {notice}
        </span>
      )}
    </div>
  );
}
