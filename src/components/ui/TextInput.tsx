import * as React from 'react';
import { getColors, radius, controlHeight, font, space } from '../../styles/tokens';

export type TextInputSize = 'sm' | 'md';

export interface TextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  isDarkTheme?: boolean;
  size?: TextInputSize;
}

/**
 * Unified single-line text/hex input. Focus ring comes from `.cham-input`
 * in styles/controls.css; base look is token-driven and theme-aware.
 */
const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(
  ({ isDarkTheme = false, size = 'md', className, style, ...props }, ref) => {
    const c = getColors(isDarkTheme);
    const height = size === 'sm' ? controlHeight.sm : controlHeight.md;
    return (
      <input
        ref={ref}
        className={`cham-input${className ? ` ${className}` : ''}`}
        style={{
          height,
          padding: `0 ${space.sm}px`,
          boxSizing: 'border-box',
          background: c.surface,
          color: c.text,
          border: `1px solid ${c.border}`,
          borderRadius: radius.md,
          fontFamily: font.family,
          fontSize: font.size.lg,
          ...style,
        }}
        {...props}
      />
    );
  }
);
TextInput.displayName = 'TextInput';

export { TextInput };
