/**
 * Color conversion utilities
 * Contains functions for converting between RGB and HSV color formats
 */

/**
 * Convert RGB to HSV
 * @param {number} r - Red component (0-255)
 * @param {number} g - Green component (0-255)
 * @param {number} b - Blue component (0-255)
 * @returns {Object} HSV color object with h (0-360), s (0-100), v (0-100)
 */
export function rgbToHsv(r, g, b) {
  // Normalize RGB values to 0-1 range
  r = r / 255;
  g = g / 255;
  b = b / 255;
  
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  
  // Calculate Value (brightness)
  const v = max;
  
  // Calculate Saturation
  let s = max === 0 ? 0 : delta / max;
  
  // Calculate Hue
  let h = 0;
  if (delta !== 0) {
    if (max === r) {
      h = ((g - b) / delta) % 6;
    } else if (max === g) {
      h = (b - r) / delta + 2;
    } else { // max === b
      h = (r - g) / delta + 4;
    }
    
    h = h * 60; // Convert to degrees
    if (h < 0) h += 360;
  }
  
  // Return values in typical ranges
  return {
    h: Math.round(h),        // 0-360 degrees
    s: Math.round(s * 100),  // 0-100 percent
    v: Math.round(v * 100)   // 0-100 percent
  };
}

/**
 * Convert HSV to RGB
 * @param {number} h - Hue (0-360)
 * @param {number} s - Saturation (0-100)
 * @param {number} v - Value (0-100)
 * @returns {Object} RGB color object with r, g, b (0-255)
 */
export function hsvToRgb(h, s, v) {
  // Normalize HSV values
  h = h % 360;
  s = s / 100;
  v = v / 100;
  
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  
  let r = 0, g = 0, b = 0;
  
  if (h >= 0 && h < 60) {
    r = c; g = x; b = 0;
  } else if (h >= 60 && h < 120) {
    r = x; g = c; b = 0;
  } else if (h >= 120 && h < 180) {
    r = 0; g = c; b = x;
  } else if (h >= 180 && h < 240) {
    r = 0; g = x; b = c;
  } else if (h >= 240 && h < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }
  
  // Convert back to 0-255 range
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255)
  };
}

/**
 * Convert RGB hex string to HSV
 * @param {string} hex - Hex color code (e.g., "#FF5500" or "#F50")
 * @returns {Object} HSV color object with h, s, v
 */
export function hexToHsv(hex) {
  // Remove # if present
  hex = hex.replace(/^#/, '');
  
  // Convert shorthand (3 digits) to full form (6 digits)
  if (hex.length === 3) {
    hex = hex.split('').map(char => char + char).join('');
  }
  
  // Parse the hex values
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  
  // Convert to HSV
  return rgbToHsv(r, g, b);
}

/**
 * Convert HSV to hex color string
 * @param {number} h - Hue (0-360)
 * @param {number} s - Saturation (0-100)
 * @param {number} v - Value (0-100)
 * @returns {string} Hex color code (e.g., "#FF5500")
 */
export function hsvToHex(h, s, v) {
  const { r, g, b } = hsvToRgb(h, s, v);
  
  // Convert to hex
  return '#' + 
    (r | 1 << 8).toString(16).slice(1) + 
    (g | 1 << 8).toString(16).slice(1) + 
    (b | 1 << 8).toString(16).slice(1);
} 