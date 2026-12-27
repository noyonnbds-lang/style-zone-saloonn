import React, { useState } from 'react';
import { Scissors, User } from 'lucide-react';

interface MediaFallbackProps {
  src?: string;
  alt: string;
  className?: string;
  variant?: 'barber' | 'customer' | 'service' | 'hero';
  label?: string;
  compact?: boolean;
}

export const MediaFallback: React.FC<MediaFallbackProps> = ({
  src,
  alt,
  className = '',
  variant = 'service',
  label,
  compact = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const initials = (label || alt)
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('');

    if (compact) {
      return (
        <div
          role="img"
          aria-label={alt}
          className={`flex items-center justify-center bg-[#061C5C] text-xs font-semibold text-[#F5C518] select-none ${className}`}
        >
          {initials || <User className="h-4 w-4" />}
        </div>
      );
    }

    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#16161A] via-[#0D0D0F] to-[#231F18] text-[#D4B06A] select-none ${className}`}
      >
        {variant === 'barber' || variant === 'customer' ? (
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#B8924A]/40 bg-[#B8924A]/10 font-display text-xl text-[#D4B06A]">
              {initials || <User className="h-6 w-6" />}
            </div>
            <span className="text-xs tracking-wide text-white/60">{label || alt}</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 text-center">
            <Scissors className="h-7 w-7 text-[#B8924A]" strokeWidth={1.5} />
            <span className="font-display text-lg text-white/90">{label || alt}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
