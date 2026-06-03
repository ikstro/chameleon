import React, { forwardRef, InputHTMLAttributes } from 'react';
import { getColors } from '../../styles/tokens';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  indeterminate?: boolean;
  isDarkTheme?: boolean;
}

/** Native checkbox tinted with the brand color via accent-color; theme-aware. */
const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className = '', indeterminate = false, isDarkTheme = false, style, ...props }, ref) => {
    React.useEffect(() => {
      if (ref && 'current' in ref && ref.current) {
        ref.current.indeterminate = indeterminate;
      }
    }, [ref, indeterminate]);

    const c = getColors(isDarkTheme);

    return (
      <input
        type="checkbox"
        ref={ref}
        className={className}
        style={{
          width: 16,
          height: 16,
          margin: 0,
          accentColor: c.primary,
          cursor: 'pointer',
          flexShrink: 0,
          ...style,
        }}
        {...props}
      />
    );
  }
);

Checkbox.displayName = 'Checkbox';

export { Checkbox };
