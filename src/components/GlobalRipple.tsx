import { useEffect } from 'react';

/**
 * Parses an rgb/rgba CSS string and returns relative luminance (0..1) and alpha (0..1).
 */
function parseRgba(colorStr: string): { r: number; g: number; b: number; a: number } | null {
  const match = colorStr.match(
    /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/
  );
  if (!match) return null;
  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
    a: match[4] !== undefined ? Number(match[4]) : 1,
  };
}

function getRippleColor(target: HTMLElement): string {
  const computed = window.getComputedStyle(target);
  const bg = parseRgba(computed.backgroundColor);
  const isDarkMode = document.documentElement.classList.contains('dark');

  // If button has a visible solid background, compute its luminance to decide light vs dark ripple
  if (bg && bg.a > 0.25) {
    const luminance = (0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b) / 255;
    if (luminance < 0.55) {
      return 'rgba(255, 255, 255, 0.30)';
    }
    return isDarkMode ? 'rgba(255, 255, 255, 0.16)' : 'rgba(13, 148, 136, 0.16)';
  }

  // Transparent / ghost buttons: derive softly from text color or theme
  const fg = parseRgba(computed.color);
  if (fg) {
    return `rgba(${fg.r}, ${fg.g}, ${fg.b}, ${isDarkMode ? 0.20 : 0.14})`;
  }
  return isDarkMode ? 'rgba(255, 255, 255, 0.18)' : 'rgba(15, 23, 42, 0.12)';
}

/**
 * Global Telegram-style tap ripple for every interactive button in the app.
 * Starts a circle at the exact pointer coordinates, clips cleanly to the button's
 * border-radius (including rounded pills and circles), expands and fades out over 460ms.
 */
export function GlobalRipple() {
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      const rawTarget = event.target as HTMLElement | null;
      if (!rawTarget) return;

      const button = rawTarget.closest(
        'button, [role="button"], [data-ripple="true"]'
      ) as HTMLElement | null;

      if (!button) return;
      if (
        (button as HTMLButtonElement).disabled ||
        button.getAttribute('aria-disabled') === 'true' ||
        button.dataset.noRipple === 'true'
      ) {
        return;
      }

      const rect = button.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const computedStyle = window.getComputedStyle(button);
      if (computedStyle.position === 'static') {
        button.style.position = 'relative';
      }

      let overlay = button.querySelector(':scope > .tg-ripple-overlay') as HTMLSpanElement | null;
      if (!overlay) {
        overlay = document.createElement('span');
        overlay.className = 'tg-ripple-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        button.appendChild(overlay);
      }

      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const maxX = Math.max(x, rect.width - x);
      const maxY = Math.max(y, rect.height - y);
      const diameter = Math.ceil(Math.hypot(maxX, maxY) * 2);

      const wave = document.createElement('span');
      wave.className = 'tg-ripple-wave';
      wave.style.width = `${diameter}px`;
      wave.style.height = `${diameter}px`;
      wave.style.left = `${x - diameter / 2}px`;
      wave.style.top = `${y - diameter / 2}px`;
      wave.style.backgroundColor = getRippleColor(button);

      overlay.appendChild(wave);

      const cleanup = () => {
        wave.remove();
        if (overlay && overlay.childElementCount === 0) {
          overlay.remove();
        }
      };

      wave.addEventListener('animationend', cleanup, { once: true });
      window.setTimeout(cleanup, 560);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return null;
}
