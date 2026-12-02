import React from 'react';

/**
 * Scrollbars are now governed globally by responsive CSS:
 * - Mobile (< 768px): completely hidden across every screen with clean overscroll containment.
 * - Desktop (>= 768px): 6px rounded accent-tinted custom scrollbar with transparent track.
 */
export const GlobalWindowScrollIndicator: React.FC<{
  topInsetPx?: number;
  bottomInsetPx?: number;
}> = () => null;

interface CustomScrollAreaProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  insetY?: number;
  indicatorId?: string;
}

/**
 * Reusable scrollable container wrapper that applies the unified `.app-scroll` styling:
 * completely hidden on mobile and sleek 6px themed scrollbar on desktop.
 */
export const CustomScrollArea: React.FC<CustomScrollAreaProps> = ({
  children,
  className = '',
  contentClassName = '',
}) => {
  return (
    <div className={`relative flex flex-col overflow-hidden ${className}`}>
      <div
        className={`flex-1 min-h-0 max-h-[inherit] w-full overflow-y-auto app-scroll ${contentClassName}`}
      >
        {children}
      </div>
    </div>
  );
};
