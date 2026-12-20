import React, { useState } from 'react';

export const SipenaLogo: React.FC<{ compact?: boolean; light?: boolean }> = ({
  compact = false,
  light = false,
}) => {
  return (
    <div className="flex items-center gap-3 shrink-0">
      <svg
        width="36"
        height="36"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={light ? '#FFFFFF' : '#0F2744'}
        />
        <path
          d="M11 13.5C11 12.1193 12.1193 11 13.5 11H19V28H13.5C12.1193 28 11 26.8807 11 25.5V13.5Z"
          fill={light ? '#D6E8FA' : '#3B82F6'}
          fillOpacity="0.9"
        />
        <path
          d="M21 11H26.5C27.8807 11 29 12.1193 29 13.5V25.5C29 26.8807 27.8807 28 26.5 28H21V11Z"
          fill="#86EFAC"
        />
        <circle cx="20" cy="14" r="3" fill="#F97316" />
        <path
          d="M15 21.5L18.5 25L25.5 17.5"
          stroke={light ? '#0F2744' : '#FFFFFF'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <div className="min-w-0">
          <div
            className={`font-display font-bold text-lg leading-tight tracking-tight whitespace-nowrap ${
              light ? 'text-white' : 'text-[#0F2744]'
            }`}
          >
            SIPENA
          </div>
          <div
            className={`text-[11px] leading-tight whitespace-nowrap ${
              light ? 'text-sky-200/90' : 'text-slate-500'
            }`}
          >
            Kemandirian Anak Usia Dini
          </div>
        </div>
      )}
    </div>
  );
};

export const UserAvatar: React.FC<{
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}> = ({ name, src, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-14 h-14 text-lg'
        : size === 'xl'
          ? 'w-20 h-20 text-xl'
          : 'w-10 h-10 text-sm';

  const initials = (name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${dims} rounded-xl object-cover border border-slate-200 bg-slate-100 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-xl bg-[#E8F2FC] text-[#0F2744] border border-sky-200 font-display font-semibold flex items-center justify-center shrink-0`}
      aria-label={name}
    >
      {initials}
    </div>
  );
};
