import * as React from 'react';
import { getColors, radius, font, space } from '../../styles/tokens';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  isDarkTheme?: boolean;
  tone?: 'neutral' | 'primary';
}

/** Small pill label (e.g. "Beta"). */
const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ isDarkTheme = false, tone = 'neutral', style, children, ...props }, ref) => {
    const c = getColors(isDarkTheme);
    const tones: Record<'neutral' | 'primary', React.CSSProperties> = {
      neutral: { backgroundColor: c.surfaceHover, color: c.textMuted },
      primary: { backgroundColor: c.primary, color: c.primaryText },
    };
    return (
      <span
        ref={ref}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: `2px ${space.sm}px`,
          borderRadius: radius.pill,
          fontFamily: font.family,
          fontSize: font.size.sm,
          fontWeight: font.weight.medium,
          lineHeight: 1.4,
          ...tones[tone],
          ...style,
        }}
        {...props}
      >
        {children}
      </span>
    );
  }
);
Badge.displayName = 'Badge';

export { Badge };
