import React, { useState } from 'react';

export const STYLE_ZONE_BANNER_PATH =
  '/assets/aistudio/Screenshot_2026-12-27_123137_27e28dea.png';

interface BrandLogoProps {
  variant?: 'compact' | 'banner';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const [bannerError, setBannerError] = useState(false);

  if (variant === 'banner' && !bannerError) {
    return (
      <div
        className={`overflow-hidden rounded-2xl border-2 border-[#F5C518] bg-[#061C5C] shadow-lg ${className}`}
      >
        <img
          src={STYLE_ZONE_BANNER_PATH}
          alt="Style ZONE SALOON — ستيل زون صالون"
          referrerPolicy="no-referrer"
          onError={() => setBannerError(true)}
          className="h-auto w-full object-contain"
        />
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}
    >
      <span
        aria-hidden="true"
        className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#F5C518] bg-gradient-to-br from-[#F5C518] to-[#B8924A] text-[10px] font-bold tracking-tight text-[#061C5C]"
      >
        NB
      </span>
      <span className="flex flex-col leading-none">
        <span className="flex items-baseline gap-1">
          <span className="font-display text-base font-bold italic text-[#F5C518]">
            Style
          </span>
          <span className="text-sm font-bold tracking-wider text-white">
            ZONE SALOON
          </span>
        </span>
        <span className="mt-0.5 text-[10px] font-medium tracking-wide text-white/80">
          ستيل زون صالون
        </span>
      </span>
    </span>
  );
};
