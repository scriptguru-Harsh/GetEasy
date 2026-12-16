import React from 'react';

interface GeteasilyLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function GeteasilyLogo({
  size = 'sm',
  className = '',
}: GeteasilyLogoProps) {
  const heightClass =
    size === 'lg' ? 'h-24' : size === 'md' ? 'h-20' : 'h-16';

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${heightClass} ${className}`}
    >
      <img
        src="/assets/aistudio/geteasily_logo_7329d6a4.png"
        alt="Geteasily"
        className="h-full w-auto object-contain"
      />
    </span>
  );
}
