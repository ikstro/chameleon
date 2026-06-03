import React from 'react';
import { getColors } from '../../styles/tokens';

interface ToggleProps {
  isChecked: boolean;
  onChange: () => void;
  isDarkTheme: boolean;
}

/**
 * Toggle switch — themed via tokens (brand blue when on, consistent with the
 * rest of the design system).
 */
const Toggle: React.FC<ToggleProps> = ({ isChecked, onChange, isDarkTheme }) => {
  const c = getColors(isDarkTheme);
  return (
    <div
      onClick={onChange}
      style={{
        width: '32px',
        height: '16px',
        borderRadius: '8px',
        backgroundColor: isChecked ? c.primary : c.border,
        position: 'relative',
        cursor: 'pointer',
        transition: 'background-color 0.2s',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          width: '12px',
          height: '12px',
          borderRadius: '50%',
          backgroundColor: isChecked
            ? isDarkTheme
              ? c.surface
              : '#ffffff'
            : isDarkTheme
              ? '#8E8E8E'
              : '#ffffff',
          position: 'absolute',
          top: '2px',
          left: isChecked ? '18px' : '2px',
          transition: 'left 0.2s',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)',
        }}
      />
    </div>
  );
};

export { Toggle };
