import * as React from 'react';
import { getColors, radius, font } from '../../styles/tokens';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isDarkTheme?: boolean;
  /** Square size in px. Default 28. */
  size?: number;
  /** Tints the icon with the danger color (e.g. delete actions). */
  danger?: boolean;
}

/**
 * Square, transparent-background button for icon-only actions (×, +, −, close).
 * Hover/focus/disabled come from `.cham-icon-btn` in styles/controls.css.
 */
const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ isDarkTheme = false, size = 28, danger = false, className, style, children, ...props }, ref) => {
    const c = getColors(isDarkTheme);
    return (
      <button
        ref={ref}
        className={`cham-icon-btn${className ? ` ${className}` : ''}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          flexShrink: 0,
          padding: 0,
          background: 'transparent',
          border: 'none',
          borderRadius: radius.sm,
          color: danger ? c.danger : c.textMuted,
          fontSize: font.size.lg,
          lineHeight: 1,
          cursor: 'pointer',
          boxSizing: 'border-box',
          ...style,
        }}
        {...props}
      >
        {children}
      </button>
    );
  }
);
IconButton.displayName = 'IconButton';

export { IconButton };
