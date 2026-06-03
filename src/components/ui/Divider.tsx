import * as React from 'react';
import { getColors, space } from '../../styles/tokens';

export interface DividerProps {
  isDarkTheme?: boolean;
  orientation?: 'horizontal' | 'vertical';
  /** Margin along the main axis (px). Default 0. */
  spacing?: number;
  style?: React.CSSProperties;
}

/** 1px hairline separator built from the border token. */
const Divider: React.FC<DividerProps> = ({
  isDarkTheme = false,
  orientation = 'horizontal',
  spacing = 0,
  style,
}) => {
  const c = getColors(isDarkTheme);
  if (orientation === 'vertical') {
    return (
      <div
        style={{
          width: 1,
          alignSelf: 'stretch',
          backgroundColor: c.border,
          margin: `0 ${spacing}px`,
          flexShrink: 0,
          ...style,
        }}
      />
    );
  }
  return (
    <div
      style={{
        height: 1,
        width: '100%',
        backgroundColor: c.border,
        margin: `${spacing}px 0`,
        ...style,
      }}
    />
  );
};

export { Divider };
