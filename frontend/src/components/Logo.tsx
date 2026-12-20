import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  light?: boolean;
  compact?: boolean;
  variant?: 'header' | 'sidebar';
}

export function Logo({ to = '/', light = false, compact = false, variant }: LogoProps) {
  const isSidebar = variant === 'sidebar' || light;

  const emblem = (
    <img
      src="/icons/logo.png"
      alt="CropTrace"
      width={56}
      height={56}
      loading="eager"
      decoding="sync"
      className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-full shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
    />
  );

  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded-xl"
    >
      {isSidebar ? (
        <span className="inline-flex items-center justify-center rounded-full bg-white p-1 shadow-sm shrink-0">
          {emblem}
        </span>
      ) : (
        emblem
      )}
      {!compact && (
        <span
          className={`font-heading text-2xl sm:text-3xl font-extrabold tracking-tight leading-none whitespace-nowrap ${
            light ? 'text-white' : 'text-[#111827]'
          }`}
        >
          Crop<span className={light ? 'text-[#DCFCE7]' : 'text-[#166534]'}>Trace</span>
        </span>
      )}
    </Link>
  );
}
