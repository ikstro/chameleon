import * as React from 'react';
import { getColors, radius, controlHeight, font, space } from '../../styles/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isDarkTheme?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
}

/**
 * The single button of the design system. Styled inline from tokens; hover/
 * focus/active/disabled come from `.cham-btn` classes in styles/controls.css.
 * Tokens make it theme-aware via the `isDarkTheme` prop.
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      isDarkTheme = false,
      fullWidth = false,
      leftIcon,
      className,
      style,
      children,
      ...props
    },
    ref
  ) => {
    const c = getColors(isDarkTheme);

    const sizeStyle: Record<ButtonSize, React.CSSProperties> = {
      sm: { height: controlHeight.sm, padding: `0 ${space.md}px`, fontSize: font.size.md },
      md: { height: controlHeight.md, padding: `0 ${space.lg}px`, fontSize: font.size.md },
      lg: { height: controlHeight.lg, padding: `0 ${space.xl}px`, fontSize: font.size.lg },
    };

    const variantStyle: Record<ButtonVariant, React.CSSProperties> = {
      primary: { backgroundColor: c.primary, color: c.primaryText, border: '1px solid transparent' },
      secondary: { backgroundColor: c.surface, color: c.text, border: `1px solid ${c.border}` },
      ghost: { backgroundColor: 'transparent', color: c.text, border: '1px solid transparent' },
      danger: { backgroundColor: c.danger, color: c.dangerText, border: '1px solid transparent' },
    };

    const modifier = variant === 'ghost' ? 'cham-btn--ghost' : 'cham-btn--solid';

    return (
      <button
        ref={ref}
        className={`cham-btn ${modifier}${className ? ` ${className}` : ''}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.sm,
          whiteSpace: 'nowrap',
          borderRadius: radius.md,
          fontFamily: font.family,
          fontWeight: font.weight.medium,
          cursor: 'pointer',
          boxSizing: 'border-box',
          width: fullWidth ? '100%' : undefined,
          ...sizeStyle[size],
          ...variantStyle[variant],
          ...style,
        }}
        {...props}
      >
        {leftIcon}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button };
