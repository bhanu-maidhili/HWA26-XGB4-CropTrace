import React from 'react';

interface StatCardProps {
  label: string;
  value: string;
  sublabel?: string;
  icon: React.ReactNode;
  tone?: 'green' | 'amber' | 'neutral' | 'blue';
  onClick?: () => void;
}

const TONE_MAP = {
  green: 'bg-[#DCFCE7] text-[#166534]',
  amber: 'bg-[#FEF3C7] text-[#92400E]',
  neutral: 'bg-[#F1F5F1] text-[#111827]',
  blue: 'bg-[#DBEAFE] text-[#1D4ED8]',
};

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'green',
  onClick,
}: StatCardProps) {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`h-full w-full flex flex-col justify-between text-left bg-white rounded-2xl border border-[#E2E8E2] p-3.5 sm:p-5 shadow-sm card-hover-lift ${
        onClick
          ? 'hover:border-[#166534]/40 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2'
          : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4B5563] leading-snug lg:whitespace-nowrap min-w-0">
          {label}
        </p>
        <div className={`shrink-0 rounded-xl p-1.5 sm:p-2 ${TONE_MAP[tone]}`}>{icon}</div>
      </div>
      <div className="mt-2">
        <p
          className={`font-heading text-base sm:text-2xl font-bold tracking-tight tabular-nums leading-tight break-words ${
            tone === 'amber' ? 'text-[#B45309]' : 'text-[#111827]'
          }`}
        >
          {value}
        </p>
        {sublabel && (
          <p className="mt-1 text-[11px] sm:text-xs text-[#4B5563] leading-snug break-words">
            {sublabel}
          </p>
        )}
      </div>
    </Wrapper>
  );
}
