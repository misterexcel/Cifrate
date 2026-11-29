interface CifrateLogoProps {
  size?: number;
  showWordmark?: boolean;
}

export function CifrateLogo({
  size = 32,
  showWordmark = false
}: CifrateLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 128 128"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_0_12px_rgba(20,184,166,0.3)]"
      >
        <defs>
          <linearGradient
            id="cifrateBrandShield"
            x1="24"
            y1="18"
            x2="104"
            y2="112"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="55%" stopColor="#14b8a6" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient
            id="cifrateBrandCore"
            x1="48"
            y1="42"
            x2="80"
            y2="86"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#99f6e4" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="30" fill="#0f172a" />
        <path
          d="M64 18 102 33v30c0 24.5-16.2 43.2-38 49-21.8-5.8-38-24.5-38-49V33L64 18Z"
          fill="#0b1324"
          stroke="url(#cifrateBrandShield)"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M64 33 88 43v19c0 16-10.3 28.4-24 33-13.7-4.6-24-17-24-33V43l24-10Z"
          fill="#112236"
          stroke="#14b8a6"
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        <circle cx="64" cy="56" r="10.5" fill="url(#cifrateBrandCore)" />
        <path d="M58 64h12l3 18H55l3-18Z" fill="url(#cifrateBrandCore)" />
        <circle cx="64" cy="56" r="4" fill="#0f172a" />
        <circle cx="64" cy="24" r="3" fill="#34d399" />
        <circle cx="38" cy="40" r="2.5" fill="#14b8a6" />
        <circle cx="90" cy="40" r="2.5" fill="#14b8a6" />
      </svg>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-white">
            Cifrate
          </span>
          <span className="text-[10px] font-medium tracking-wider text-teal-400 uppercase">
            TEE Safety
          </span>
        </span>
      )}
    </span>
  );
}
