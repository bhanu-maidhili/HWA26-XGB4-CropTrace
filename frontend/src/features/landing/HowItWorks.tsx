import {
  ArrowRight,
  BadgeIndianRupee,
  CheckCircle2,
  Handshake,
  Leaf,
  QrCode,
  ScanSearch,
  ShieldCheck,
  Sprout,
  Truck,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const FALLBACK_IMG = '/images/crop-field.jpg';

const STEP_VISUALS = [
  { icon: Sprout, image: '/images/step-land-logs.jpg', hasQrOverlay: false },
  { icon: QrCode, image: '/images/step-harvest-qr.jpg', hasQrOverlay: true },
  { icon: Handshake, image: '/images/step-buyer-procurement.jpg', hasQrOverlay: false },
];

const FEATURE_VISUALS = [
  { icon: ShieldCheck, badgeTone: 'bg-[#DCFCE7] text-[#166534]', thumb: '/images/feat-qr-trace.jpg' },
  { icon: BadgeIndianRupee, badgeTone: 'bg-[#FEF3C7] text-[#B45309]', thumb: '/images/feat-mandi-market.jpg' },
  { icon: ScanSearch, badgeTone: 'bg-[#DCFCE7] text-[#166534]', thumb: '/images/chilli-leaf.jpg' },
  { icon: CheckCircle2, badgeTone: 'bg-[#FEF3C7] text-[#B45309]', thumb: '/images/feat-negotiation.jpg' },
  { icon: Truck, badgeTone: 'bg-[#DCFCE7] text-[#166534]', thumb: '/images/feat-dispatch-truck.jpg' },
  { icon: Leaf, badgeTone: 'bg-[#FEF3C7] text-[#B45309]', thumb: '/images/feat-rural-mobile.jpg' },
];

export function HowItWorks() {
  const { t } = useLanguage();

  return (
    <div className="bg-transparent">
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
            {t.howItWorks.title}
          </h2>
          <p className="mt-2 text-sm sm:text-base font-medium text-[#111827]">
            {t.howItWorks.subtitle}
          </p>
        </div>

        <div className="mt-8 sm:mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {t.howItWorks.steps.map((item, idx) => {
            const visual = STEP_VISUALS[idx] || STEP_VISUALS[0];
            const Icon = visual.icon;
            const stepNum = `0${idx + 1}`;
            const hasNext = idx < t.howItWorks.steps.length - 1;
            return (
              <div key={stepNum} className="relative flex">
                <div className="flex flex-1 flex-col justify-between rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                  <div>
                    <div className="relative mb-4 overflow-hidden rounded-xl border border-[#E2E8E2]">
                      <img
                        src={visual.image}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                        className="h-36 w-full object-cover rounded-xl"
                      />
                      {visual.hasQrOverlay && (
                        <div className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-bold text-[#166534] shadow-sm border border-[#E2E8E2]">
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>CT-104</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="inline-flex items-center rounded-full bg-[#166534] px-3 py-1 font-heading text-xs font-extrabold tracking-wider text-white">
                        {stepNum}
                      </span>
                    </div>
                    <h3 className="mt-4 font-heading text-lg font-bold text-[#111827]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm font-medium leading-relaxed text-[#4B5563]">
                      {item.desc}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E2E8E2] flex items-center justify-between">
                    <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold text-[#92400E]">
                      {item.tag}
                    </span>
                    <span className="text-[11px] font-bold text-[#166534]/70">
                      {t.howItWorks.stepPrefix} {stepNum}
                    </span>
                  </div>
                </div>

                {hasNext && (
                  <div
                    aria-hidden="true"
                    className="hidden md:flex absolute -right-4 top-1/2 -translate-y-1/2 z-10 h-7 w-7 items-center justify-center rounded-full border border-[#E2E8E2] bg-white text-[#166534] shadow-sm"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section id="features" className="bg-transparent">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
              {t.howItWorks.featuresTitle}
            </h2>
          </div>

          <div className="mt-8 sm:mt-10 grid grid-cols-1 gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {t.howItWorks.features.map((feat, idx) => {
              const visual = FEATURE_VISUALS[idx] || FEATURE_VISUALS[0];
              const Icon = visual.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="relative mb-4 overflow-hidden rounded-xl border border-[#E2E8E2]">
                      <img
                        src={visual.thumb}
                        alt={feat.title}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                        className="h-36 w-full object-cover rounded-xl"
                      />
                      <span
                        className={`absolute bottom-2 left-2 inline-flex h-9 w-9 items-center justify-center rounded-xl shadow-sm border border-white/80 ${visual.badgeTone}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                    <h3 className="font-heading text-base font-bold text-[#111827]">
                      {feat.title}
                    </h3>
                    <p className="mt-1.5 text-sm font-medium text-[#4B5563] leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="bg-transparent">
        <div className="mx-auto flex max-w-7xl items-center justify-center px-4 py-6 text-xs font-medium text-[#111827] sm:px-6 text-center">
          <p>{t.howItWorks.footer}</p>
        </div>
      </footer>
    </div>
  );
}
