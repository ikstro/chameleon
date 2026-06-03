/**
 * Utilities for checking contrast according to WCAG 2.1 standard
 */

/**
 * Calculates relative luminance of a color according to WCAG 2.1 standard
 * @param hexColor Color hex code (with or without #)
 * @returns Relative luminance value (from 0 to 1)
 */
export function getLuminance(hexColor: string): number {
  // Remove # from hex code if present
  const hex = hexColor.replace('#', '');
  
  // Convert hex to RGB and normalize to range [0, 1]
  let r = parseInt(hex.substr(0, 2), 16) / 255;
  let g = parseInt(hex.substr(2, 2), 16) / 255;
  let b = parseInt(hex.substr(4, 2), 16) / 255;
  
  // Apply gamma correction (sRGB)
  r = r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4);
  g = g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4);
  b = b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4);
  
  // Calculate relative luminance
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Calculates contrast ratio between two colors according to WCAG 2.1 standard
 * @param color1 First color hex code
 * @param color2 Second color hex code
 * @returns Contrast ratio value (from 1 to 21)
 */
export function getContrastRatio(color1: string, color2: string): number {
  const luminance1 = getLuminance(color1);
  const luminance2 = getLuminance(color2);
  
  // WCAG contrast formula
  const ratio = (Math.max(luminance1, luminance2) + 0.05) / 
                (Math.min(luminance1, luminance2) + 0.05);
  
  return ratio;
}

/**
 * Checks compliance with accessibility contrast standards
 * @param backgroundColor Background color hex code
 * @returns Object with contrast information
 */
export function checkContrastCompliance(backgroundColor: string) {
  // Standard text colors
  const WHITE = '#FFFFFF';
  const BLACK = '#000000';
  
  // Calculate contrast with white and black text
  const whiteContrast = getContrastRatio(backgroundColor, WHITE);
  const blackContrast = getContrastRatio(backgroundColor, BLACK);
  
  // Check compliance with AA and AAA standards
  // AA: ≥ 4.5:1 for normal text, ≥ 3:1 for large text
  // AAA: ≥ 7:1 for normal text, ≥ 4.5:1 for large text
  const whiteAA = whiteContrast >= 4.5;
  const whiteAAA = whiteContrast >= 7;
  const blackAA = blackContrast >= 4.5;
  const blackAAA = blackContrast >= 7;
  
  // Determine which text color is better to use
  const bestTextColor = whiteContrast > blackContrast ? WHITE : BLACK;
  
  // Format information for tooltip
  const formatRatio = (ratio: number) => ratio.toFixed(2) + ':1';
  const formatCompliance = (aa: boolean, aaa: boolean) => {
    return `AA ${aa ? '✓' : '✗'}, AAA ${aaa ? '✓' : '✗'}`;
  };
  
  // New format for tooltip with icons
  const getComplianceIcon = (isCompliant: boolean) => {
    if (isCompliant) {
      return '<span style="color: #00CC00; font-weight: bold">✓</span>';
    } else {
      return '<span style="color: #FF0000; font-weight: bold">✗</span>';
    }
  };
  
  return {
    backgroundColor,
    bestTextColor,
    whiteTextInfo: {
      contrast: whiteContrast,
      formattedContrast: formatRatio(whiteContrast),
      compliance: formatCompliance(whiteAA, whiteAAA),
      passesAA: whiteAA,
      passesAAA: whiteAAA
    },
    blackTextInfo: {
      contrast: blackContrast,
      formattedContrast: formatRatio(blackContrast),
      compliance: formatCompliance(blackAA, blackAAA),
      passesAA: blackAA,
      passesAAA: blackAAA
    },
    tooltip: `${backgroundColor.toUpperCase()}
White: ${formatRatio(whiteContrast)} | AA ${getComplianceIcon(whiteAA)} | AAA ${getComplianceIcon(whiteAAA)}
Black: ${formatRatio(blackContrast)} | AA ${getComplianceIcon(blackAA)} | AAA ${getComplianceIcon(blackAAA)}`
  };
} 