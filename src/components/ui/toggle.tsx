import React from "react";

interface ToggleProps {
  isChecked: boolean;
  onChange: () => void;
  isDarkTheme: boolean;
}

/**
 * Toggle component with proper styling for both light and dark themes
 */
const Toggle: React.FC<ToggleProps> = ({ isChecked, onChange, isDarkTheme }) => {
  return (
    <div 
      onClick={onChange}
      style={{
        width: '40px',
        height: '20px',
        borderRadius: '10px',
        backgroundColor: isChecked 
          ? '#18A0FB' // Blue when on (for both themes)
          : isDarkTheme ? '#3C3C3C' : '#e5e7eb', // Dark gray in dark theme, light gray in light theme when off
        position: 'relative',
        cursor: 'pointer',
        transition: 'background-color 0.2s',
      }}
    >
      <div 
        style={{
          width: '16px',
          height: '16px',
          borderRadius: '50%',
          backgroundColor: isChecked
            ? (isDarkTheme ? '#2C2C2C' : 'white') // Dark in dark theme, white in light theme when on
            : (isDarkTheme ? '#8E8E8E' : 'white'), // Gray in dark theme, white in light theme when off
          position: 'absolute',
          top: '2px',
          left: isChecked ? '22px' : '2px',
          transition: 'left 0.2s',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)',
        }}
      />
    </div>
  );
};

export { Toggle }; 