import React from 'react';
import { Star } from 'lucide-react';
import { RATING_LABELS } from '../../utils/barberServices';

interface StarRatingBadgeProps {
  rating: number;
  count: number;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  light?: boolean;
}

export const StarRatingBadge: React.FC<StarRatingBadgeProps> = ({
  rating,
  count,
  size = 'sm',
  showLabel = true,
  light = false,
}) => {
  const iconCls =
    size === 'xs' ? 'w-3 h-3' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const textCls =
    size === 'xs' ? 'text-[11px]' : size === 'md' ? 'text-sm' : 'text-xs';

  if (count === 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 ${textCls} ${
          light ? 'text-white/65' : 'text-[#7A7A76]'
        }`}
      >
        <Star className={`${iconCls} opacity-50`} />
        <span>No reviews yet</span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 ${textCls}`}>
      <span className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${iconCls} ${
              star <= Math.round(rating)
                ? 'fill-[#F5C518] text-[#F5C518]'
                : light
                ? 'text-white/25'
                : 'text-[#D6D6D1]'
            }`}
          />
        ))}
      </span>
      <span
        className={`font-mono font-bold tabular-nums ${
          light ? 'text-white' : 'text-[#1A1A1A]'
        }`}
      >
        {rating.toFixed(1)}
      </span>
      {showLabel && (
        <span className={light ? 'text-white/70' : 'text-[#555552]'}>
          ({count} {count === 1 ? 'review' : 'reviews'})
        </span>
      )}
    </span>
  );
};

interface StarRatingInputProps {
  value: number;
  onChange: (rating: number) => void;
}

export const StarRatingInput: React.FC<StarRatingInputProps> = ({
  value,
  onChange,
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= value;
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              className="p-1.5 rounded-lg border border-[#E6E6E1] hover:border-[#F5C518] transition-colors cursor-pointer bg-white"
              aria-label={`Rate ${star} star${star > 1 ? 's' : ''} — ${RATING_LABELS[star]}`}
            >
              <Star
                className={`w-6 h-6 transition-colors ${
                  active
                    ? 'fill-[#F5C518] text-[#F5C518]'
                    : 'text-[#C8C8C2]'
                }`}
              />
            </button>
          );
        })}
        <span className="ml-2 text-sm font-semibold text-[#061C5C]">
          {value} {value === 1 ? 'Star' : 'Stars'} — {RATING_LABELS[value]}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#7A7A76]">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={value === n ? 'text-[#061C5C] font-semibold' : ''}>
            {n}★ {RATING_LABELS[n]}
          </span>
        ))}
      </div>
    </div>
  );
};
