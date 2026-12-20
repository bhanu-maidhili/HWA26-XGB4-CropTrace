import { ImageOff } from 'lucide-react';

interface PhotoPlaceholderProps {
  className?: string;
  label?: string;
}

export function PhotoPlaceholder({
  className = 'h-40 w-full',
  label = 'No photo uploaded',
}: PhotoPlaceholderProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-1.5 bg-[#EEF2EE] text-[#4B5563] border border-[#E2E8E2] ${className}`}
    >
      <ImageOff className="h-6 w-6 text-[#166534]/50" aria-hidden="true" />
      <span className="text-[11px] font-medium text-[#4B5563]">{label}</span>
    </div>
  );
}
