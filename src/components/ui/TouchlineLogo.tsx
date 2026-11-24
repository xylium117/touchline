import React from 'react';

interface TouchlineLogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  showText?: boolean;
}

export function TouchlineLogo({ size = 32, showText = false, className = '', ...props }: TouchlineLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        viewBox="0 0 48 48"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        {...props}
      >
        <defs>
          <linearGradient id="tlGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="tlAccent" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>

        {/* Shield / App tile background */}
        <rect x="2" y="2" width="44" height="44" rx="12" fill="#0f172a" stroke="#1e293b" strokeWidth="1.5" />
        
        {/* Subtle Pitch Touchline Frame */}
        <rect x="7" y="7" width="34" height="34" rx="8" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />

        {/* Tactical 'T' Touchline Structure */}
        <line x1="12" y1="14" x2="36" y2="14" stroke="url(#tlGrad)" strokeWidth="4" strokeLinecap="round" />
        <line x1="24" y1="14" x2="24" y2="38" stroke="url(#tlGrad)" strokeWidth="4" strokeLinecap="round" />

        {/* Tactical Passing Vector */}
        <path d="M 24 26 Q 31 28 34 34" stroke="url(#tlAccent)" strokeWidth="2" strokeDasharray="2.5 2" strokeLinecap="round" opacity="0.9" />

        {/* Tactical Nodes */}
        <circle cx="24" cy="14" r="2.5" fill="#ffffff" />
        <circle cx="24" cy="26" r="3" fill="#34d399" stroke="#ffffff" strokeWidth="1" />
        <circle cx="34" cy="34" r="2" fill="#38bdf8" />
        <circle cx="24" cy="38" r="2" fill="#059669" />
      </svg>

      {showText && (
        <span className="font-display font-black tracking-tight text-lg text-white">
          Touchline
        </span>
      )}
    </div>
  );
}

export default TouchlineLogo;
