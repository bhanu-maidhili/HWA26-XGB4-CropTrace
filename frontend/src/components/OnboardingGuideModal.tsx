import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, IndianRupee, QrCode, ShieldCheck, Sprout, Truck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Modal } from './Modal';
import { PageVoiceButton } from './PageVoiceButton';

export const ONBOARDING_DONE_KEY = 'croptrace_onboarding_done_v1';

export function triggerOnboardingTour(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('croptrace:open-tour'));
  }
}

export function isOnboardingCompleted(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === 'true';
  } catch {
    return true;
  }
}

export function markOnboardingCompleted(): void {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, 'true');
  } catch {
    // ignore storage errors
  }
}

const STEP_ICONS = [Sprout, QrCode, Truck, ShieldCheck, IndianRupee];

interface OnboardingGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function OnboardingGuideModal({ open, onClose }: OnboardingGuideModalProps) {
  const { t } = useLanguage();
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  const steps = t.onboarding.steps;
  const current = steps[stepIdx] ?? steps[0];
  const Icon = STEP_ICONS[stepIdx] ?? Sprout;
  const isLast = stepIdx === steps.length - 1;

  const finishAndClose = () => {
    markOnboardingCompleted();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={finishAndClose}
      title={t.onboarding.title}
      subtitle={t.onboarding.subtitle}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-bold text-[#166534]">
            {t.onboarding.badge}
          </span>
          <span className="font-semibold text-[#4B5563] tabular-nums">
            {t.onboarding.stepOf} {stepIdx + 1} / {steps.length}
          </span>
        </div>

        {/* Step dots */}
        <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= stepIdx ? 'bg-[#166534]' : 'bg-[#E2E8E2]'
              }`}
            />
          ))}
        </div>

        <div className="rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <PageVoiceButton
              key={stepIdx}
              text={t.voiceScripts.onboardingSteps[stepIdx] || `${current.title}. ${current.desc}`}
            />
          </div>
          <h3 className="font-heading text-base sm:text-lg font-extrabold text-[#111827]">
            {current.title}
          </h3>
          <p className="text-xs sm:text-sm leading-relaxed text-[#4B5563]">{current.desc}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8E2]">
          <button
            type="button"
            onClick={finishAndClose}
            className="min-h-[40px] rounded-xl px-3 py-2 text-xs font-semibold text-[#4B5563] hover:text-[#111827]"
          >
            {t.onboarding.skip}
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3.5 py-2 text-xs font-bold text-[#111827]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {t.onboarding.back}
              </button>
            )}
            {isLast ? (
              <button
                type="button"
                onClick={finishAndClose}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t.onboarding.finish}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white"
              >
                {t.onboarding.next}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
