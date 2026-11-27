import React, { useCallback, useEffect, useRef, useState } from 'react';
import { computeScrollbarMetrics } from '../utils/dormLogic';

const FADE_OUT_DELAY_MS = 1000;

/**
 * Thin, subtle, rounded 3px overlay scroll indicator positioned on the left edge (RTL-correct)
 * with 4px edge inset, no track background, semi-transparent neutral gray (38% light / 36% dark),
 * visible only while scrolling and fading out smoothly ~1 second after scrolling stops.
 */
export const GlobalWindowScrollIndicator: React.FC<{
  topInsetPx?: number;
  bottomInsetPx?: number;
}> = ({ topInsetPx = 62, bottomInsetPx = 70 }) => {
  const [visible, setVisible] = useState(false);
  const [metrics, setMetrics] = useState({
    isScrollable: false,
    thumbHeight: 0,
    thumbTop: 0,
  });
  const hideTimerRef = useRef<number | null>(null);

  const updateMetrics = useCallback(
    (showIndicator: boolean) => {
      if (typeof window === 'undefined') return;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const scrollHeight = Math.max(doc.scrollHeight, document.body.scrollHeight);
      const clientHeight = window.innerHeight;
      const trackHeight = Math.max(0, clientHeight - topInsetPx - bottomInsetPx);

      const next = computeScrollbarMetrics(
        scrollTop,
        scrollHeight,
        clientHeight,
        trackHeight
      );
      setMetrics(next);

      if (showIndicator && next.isScrollable) {
        setVisible(true);
        if (hideTimerRef.current !== null) {
          window.clearTimeout(hideTimerRef.current);
        }
        hideTimerRef.current = window.setTimeout(() => {
          setVisible(false);
        }, FADE_OUT_DELAY_MS);
      } else if (!next.isScrollable) {
        setVisible(false);
      }
    },
    [topInsetPx, bottomInsetPx]
  );

  useEffect(() => {
    updateMetrics(false);

    const handleScroll = () => updateMetrics(true);
    const handleResize = () => updateMetrics(false);

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      ro = new ResizeObserver(() => updateMetrics(false));
      ro.observe(document.body);
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      if (ro) ro.disconnect();
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [updateMetrics]);

  if (!metrics.isScrollable) return null;

  return (
    <div
      aria-hidden="true"
      data-scroll-indicator="window"
      data-visible={visible ? 'true' : 'false'}
      className="fixed left-[4px] z-40 w-[3px] pointer-events-none select-none bg-transparent"
      style={{
        top: `${topInsetPx}px`,
        bottom: `${bottomInsetPx}px`,
      }}
    >
      <div
        className={`w-[3px] rounded-full bg-slate-500/[0.38] dark:bg-slate-300/[0.36] transition-opacity ${
          visible ? 'opacity-100 duration-150' : 'opacity-0 duration-300'
        }`}
        style={{
          height: `${metrics.thumbHeight}px`,
          transform: `translateY(${metrics.thumbTop}px)`,
        }}
      />
    </div>
  );
};

interface CustomScrollAreaProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  insetY?: number;
  indicatorId?: string;
}

/**
 * Reusable scrollable container wrapper that hides the heavy native scrollbar
 * and renders a consistent 3px rounded left-side (RTL) fade-in/out scroll indicator.
 */
export const CustomScrollArea: React.FC<CustomScrollAreaProps> = ({
  children,
  className = '',
  contentClassName = '',
  insetY = 12,
  indicatorId = 'container',
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [metrics, setMetrics] = useState({
    isScrollable: false,
    thumbHeight: 0,
    thumbTop: 0,
  });

  const updateMetrics = useCallback(
    (showIndicator: boolean) => {
      const el = scrollRef.current;
      if (!el) return;
      const trackHeight = Math.max(0, el.clientHeight - insetY * 2);
      const next = computeScrollbarMetrics(
        el.scrollTop,
        el.scrollHeight,
        el.clientHeight,
        trackHeight
      );
      setMetrics(next);

      if (showIndicator && next.isScrollable) {
        setVisible(true);
        if (hideTimerRef.current !== null) {
          window.clearTimeout(hideTimerRef.current);
        }
        hideTimerRef.current = window.setTimeout(() => {
          setVisible(false);
        }, FADE_OUT_DELAY_MS);
      } else if (!next.isScrollable) {
        setVisible(false);
      }
    },
    [insetY]
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateMetrics(false);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updateMetrics(false));
      ro.observe(el);
      if (el.firstElementChild) {
        ro.observe(el.firstElementChild);
      }
    }

    return () => {
      if (ro) ro.disconnect();
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [updateMetrics]);

  return (
    <div className={`relative flex flex-col overflow-hidden ${className}`}>
      <div
        ref={scrollRef}
        onScroll={() => updateMetrics(true)}
        className={`flex-1 min-h-0 max-h-[inherit] w-full overflow-y-auto no-scrollbar ${contentClassName}`}
      >
        {children}
      </div>

      {metrics.isScrollable && (
        <div
          aria-hidden="true"
          data-scroll-indicator={indicatorId}
          data-visible={visible ? 'true' : 'false'}
          className="absolute left-[4px] z-20 w-[3px] pointer-events-none select-none bg-transparent"
          style={{
            top: `${insetY}px`,
            bottom: `${insetY}px`,
          }}
        >
          <div
            className={`w-[3px] rounded-full bg-slate-500/[0.38] dark:bg-slate-300/[0.36] transition-opacity ${
              visible ? 'opacity-100 duration-150' : 'opacity-0 duration-300'
            }`}
            style={{
              height: `${metrics.thumbHeight}px`,
              transform: `translateY(${metrics.thumbTop}px)`,
            }}
          />
        </div>
      )}
    </div>
  );
};
