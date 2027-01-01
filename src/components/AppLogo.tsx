interface Props {
  size?: number;
  className?: string;
}

export default function AppLogo({ size = 34, className = '' }: Props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ms-logo-bg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="42%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
        <linearGradient id="ms-logo-gloss" x1="12" y1="4" x2="48" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ms-logo-tile" x1="18" y1="10" x2="46" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#fff1f2" />
        </linearGradient>
        <linearGradient id="ms-logo-chun" x1="24" y1="17" x2="40" y2="47" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id="ms-logo-gold" x1="44" y1="10" x2="56" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#ms-logo-bg)" />
      <rect x="3" y="3" width="58" height="58" rx="14" stroke="#ffffff" strokeOpacity="0.24" strokeWidth="1.5" />
      <path
        d="M17 3H47C54.732 3 61 9.268 61 17V24C48 29 22 30 3 23V17C3 9.268 9.268 3 17 3Z"
        fill="url(#ms-logo-gloss)"
      />

      <rect x="16" y="13" width="32" height="42" rx="6.5" fill="#7f1d1d" fillOpacity="0.45" />
      <rect x="16" y="10" width="32" height="42" rx="6.5" fill="#fda4af" />
      <rect x="16" y="9" width="32" height="40" rx="6" fill="url(#ms-logo-tile)" />
      <rect x="17" y="10" width="30" height="38" rx="5" stroke="#fecdd3" strokeWidth="1.2" />

      <rect x="29.6" y="14.5" width="4.8" height="29" rx="2.2" fill="url(#ms-logo-chun)" />
      <rect
        x="21.5"
        y="21"
        width="21"
        height="13.5"
        rx="3"
        stroke="url(#ms-logo-chun)"
        strokeWidth="4.2"
        fill="none"
      />

      <path
        d="M51 9L52.8 13.2L57 15L52.8 16.8L51 21L49.2 16.8L45 15L49.2 13.2L51 9Z"
        fill="url(#ms-logo-gold)"
      />
    </svg>
  );
}