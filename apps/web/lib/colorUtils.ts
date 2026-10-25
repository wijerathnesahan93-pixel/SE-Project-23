/**
 * Color manipulation and format conversion utilities for
 * the Photoshop-style Solid Color Picker & Dynamic LMS Theming Engine.
 */

export interface HSV {
  h: number; // 0 - 360 degrees
  s: number; // 0 - 100 percent
  v: number; // 0 - 100 percent
}

export interface RGB {
  r: number; // 0 - 255
  g: number; // 0 - 255
  b: number; // 0 - 255
}

export function hsvToRgb(h: number, s: number, v: number): RGB {
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const val = Math.max(0, Math.min(100, v)) / 100;
  const hue = ((h % 360) + 360) % 360;

  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let r1 = 0, g1 = 0, b1 = 0;
  if (hue >= 0 && hue < 60) {
    r1 = c; g1 = x; b1 = 0;
  } else if (hue >= 60 && hue < 120) {
    r1 = x; g1 = c; b1 = 0;
  } else if (hue >= 120 && hue < 180) {
    r1 = 0; g1 = c; b1 = x;
  } else if (hue >= 180 && hue < 240) {
    r1 = 0; g1 = x; b1 = c;
  } else if (hue >= 240 && hue < 300) {
    r1 = x; g1 = 0; b1 = c;
  } else {
    r1 = c; g1 = 0; b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rNorm = Math.max(0, Math.min(255, r)) / 255;
  const gNorm = Math.max(0, Math.min(255, g)) / 255;
  const bNorm = Math.max(0, Math.min(255, b)) / 255;

  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === rNorm) {
      h = 60 * (((gNorm - bNorm) / delta) % 6);
    } else if (max === gNorm) {
      h = 60 * ((bNorm - rNorm) / delta + 2);
    } else {
      h = 60 * ((rNorm - gNorm) / delta + 4);
    }
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : (delta / max) * 100;
  const v = max * 100;

  return {
    h: Math.round(h),
    s: Math.round(s),
    v: Math.round(v),
  };
}

export function hexToRgb(hex: string): RGB {
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num) || clean.length !== 6) {
    return { r: 118, g: 85, b: 201 }; // fallback LPF Purple #7655C9
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToHsv(hex: string): HSV {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHsv(r, g, b);
}

export function hsvToHex(h: number, s: number, v: number): string {
  const { r, g, b } = hsvToRgb(h, s, v);
  return rgbToHex(r, g, b);
}

export function getHoverColor(hex: string, darkenPercent = 14): string {
  const { r, g, b } = hexToRgb(hex);
  const factor = 1 - darkenPercent / 100;
  return rgbToHex(r * factor, g * factor, b * factor);
}

export function getLightTint(hex: string, opacity = 0.12): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

/**
 * Dynamically applies CSS Custom Properties onto :root documentElement
 * so the entire system theme re-renders in real-time.
 */
export function applyThemeVariables(primaryHex: string): void {
  if (typeof document === 'undefined') return;
  const cleanHex = primaryHex && primaryHex.startsWith('#') ? primaryHex : '#7655C9';
  const hoverHex = getHoverColor(cleanHex, 14);
  const lightBg = getLightTint(cleanHex, 0.12);
  const paleBg = getLightTint(cleanHex, 0.05);
  const focusRing = getLightTint(cleanHex, 0.25);
  const subtleBorder = getLightTint(cleanHex, 0.22);

  const root = document.documentElement;
  root.style.setProperty('--brand-primary', cleanHex);
  root.style.setProperty('--brand', cleanHex);
  root.style.setProperty('--brand-strong', hoverHex);
  root.style.setProperty('--brand-hover', hoverHex);
  root.style.setProperty('--brand-soft', lightBg);
  root.style.setProperty('--brand-light', lightBg);
  root.style.setProperty('--brand-pale', paleBg);
  root.style.setProperty('--brand-ring', focusRing);
  root.style.setProperty('--brand-border', subtleBorder);
}
