import React, { useId } from 'react';

interface PropiedadesIconoRed {
  className?: string;
}

/**
 * Ícono oficial de Instagram con su degradado de marca original.
 */
export const IconoInstagram: React.FC<PropiedadesIconoRed> = ({ className = 'w-4 h-4' }) => {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#FDF497" />
          <stop offset="5%" stopColor="#FDF497" />
          <stop offset="45%" stopColor="#FD5949" />
          <stop offset="60%" stopColor="#D6249F" />
          <stop offset="90%" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill={`url(#${gradId})`} />
      <rect
        x="5.6"
        y="5.6"
        width="12.8"
        height="12.8"
        rx="3.6"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.75"
      />
      <circle
        cx="12"
        cy="12"
        r="3.1"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.75"
      />
      <circle cx="15.8" cy="8.2" r="0.95" fill="#FFFFFF" />
    </svg>
  );
};

/**
 * Ícono oficial de Facebook con su azul de marca original (#1877F2).
 */
export const IconoFacebook: React.FC<PropiedadesIconoRed> = ({ className = 'w-4 h-4' }) => {
  const clipId = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="10.5" />
        </clipPath>
      </defs>
      <circle cx="12" cy="12" r="10.5" fill="#1877F2" />
      <path
        clipPath={`url(#${clipId})`}
        fill="#FFFFFF"
        d="M15.8 14.95l.47-3.05h-2.92V9.92c0-.83.41-1.65 1.72-1.65h1.33V5.67s-1.21-.21-2.36-.21c-2.41 0-3.98 1.46-3.98 4.1v2.34H7.38v3.05h2.68v8.1h3.29v-8.1h2.45z"
      />
    </svg>
  );
};
