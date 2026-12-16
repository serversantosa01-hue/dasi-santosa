import React from 'react';
import { hasCustomBackgroundPhoto, normalizeBackgroundOpacity } from '../utils/schoolLogic';

interface CustomBackgroundLayerProps {
  photoUrl?: string | null;
  opacity?: number | null;
  positionClass?: string;
}

export const CustomBackgroundLayer: React.FC<CustomBackgroundLayerProps> = ({
  photoUrl,
  opacity,
  positionClass = 'fixed inset-0',
}) => {
  if (!hasCustomBackgroundPhoto(photoUrl)) return null;
  const normalizedOpacity = normalizeBackgroundOpacity(opacity, 25);

  return (
    <div
      data-testid="custom-background-layer"
      aria-hidden="true"
      className={`${positionClass} pointer-events-none z-0 overflow-hidden transition-opacity duration-300 print:hidden`}
      style={{
        opacity: normalizedOpacity / 100,
      }}
    >
      <img
        src={photoUrl!}
        alt=""
        className="w-full h-full object-cover select-none"
        draggable={false}
      />
    </div>
  );
};
