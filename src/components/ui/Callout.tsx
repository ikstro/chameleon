import * as React from 'react';
import { getColors, radius, font, space } from '../../styles/tokens';

export type CalloutTone = 'error' | 'success';

export interface CalloutProps extends React.HTMLAttributes<HTMLDivElement> {
  isDarkTheme?: boolean;
  tone?: CalloutTone;
}

/** Inline message block for errors / success — one consistent look everywhere. */
const Callout: React.FC<CalloutProps> = ({
  isDarkTheme = false,
  tone = 'error',
  style,
  children,
  ...props
}) => {
  const c = getColors(isDarkTheme);
  const tones: Record<CalloutTone, React.CSSProperties> = {
    error: { backgroundColor: c.errorBg, color: c.errorText },
    success: { backgroundColor: c.successBg, color: c.successText },
  };
  return (
    <div
      style={{
        padding: `${space.sm}px ${space.md}px`,
        borderRadius: radius.md,
        fontFamily: font.family,
        fontSize: font.size.md,
        lineHeight: 1.4,
        ...tones[tone],
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
};

export { Callout };
