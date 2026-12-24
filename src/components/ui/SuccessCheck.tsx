import React from 'react';

/** Check que se desenha: o círculo primeiro, depois o traço (estilos em index.css). */
export const SuccessCheck: React.FC = () => (
  <svg viewBox="0 0 80 80" aria-hidden="true" className="success-check mx-auto mb-4 h-20 w-20 text-success">
    <circle className="success-check__fill" cx="40" cy="40" r="36" fill="currentColor" opacity="0.12" />
    <circle
      className="success-check__ring"
      cx="40" cy="40" r="36" pathLength={1}
      fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"
      transform="rotate(-90 40 40)"
    />
    <path
      className="success-check__mark"
      d="M25 41.5 35.5 52 56 30" pathLength={1}
      fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
    />
  </svg>
);
