import React from 'react';

interface DasiLogoProps {
  customLogoUrl?: string;
  size?: number;
  className?: string;
}

export const DasiLogo: React.FC<DasiLogoProps> = ({
  customLogoUrl,
  size = 44,
  className = '',
}) => {
  if (customLogoUrl) {
    return (
      <img
        src={customLogoUrl}
        alt="Logo Dasi Santosa"
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className={`rounded-xl object-contain bg-white p-0.5 ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Logo Dasi Santosa"
      className={className}
    >
      <defs>
        <linearGradient id="dsBadgeGrad" x1="12" y1="10" x2="108" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="55%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="108" height="108" rx="22" fill="url(#dsBadgeGrad)" />
      <circle cx="60" cy="54" r="36" stroke="#93C5FD" strokeOpacity="0.45" strokeWidth="2.5" />
      <path
        d="M60 15L62.2 20.5H68L63.3 23.9L65.1 29.4L60 26L54.9 29.4L56.7 23.9L52 20.5H57.8L60 15Z"
        fill="#FBBF24"
      />
      <text
        x="60"
        y="68"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="40"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, sans-serif"
        letterSpacing="-2"
      >
        DS
      </text>
      <text
        x="60"
        y="102"
        textAnchor="middle"
        fill="#E0F2FE"
        fontSize="11.5"
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        Dasi Santosa
      </text>
    </svg>
  );
};

interface LoadingSplashProps {
  customLogoUrl?: string;
}

export const LoadingSplash: React.FC<LoadingSplashProps> = ({ customLogoUrl }) => {
  return (
    <div
      data-testid="loading-splash"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--theme-bg)] text-[var(--theme-text)]"
    >
      <div className="relative flex items-center justify-center w-36 h-36">
        <div
          className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-[var(--theme-accent)] border-r-[var(--theme-accent)] animate-ds-orbit"
          aria-hidden="true"
        />
        <div
          className="absolute inset-2.5 rounded-full border-2 border-dashed border-[var(--theme-accent)]/40 animate-ds-orbit-reverse"
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-center justify-center w-24 h-24 rounded-full bg-[var(--theme-surface)] shadow-md border border-[var(--theme-border)]">
          <DasiLogo customLogoUrl={customLogoUrl} size={64} />
        </div>
      </div>
      <div className="mt-6 text-center">
        <h1 className="text-lg font-bold tracking-tight">DASI SANTOSA</h1>
        <p className="text-xs text-[var(--theme-text-muted)] mt-1">
          Data dan Administrasi Sekolah Integrasi
        </p>
      </div>
    </div>
  );
};
