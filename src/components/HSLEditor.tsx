import React, { useState, useEffect } from 'react';
import { colord, HslaColor } from 'colord';
import { getColors, space } from '../styles/tokens';

interface HSLEditorProps {
  color: string;
  onChange: (color: string) => void;
  isDarkTheme?: boolean;
}

const HSLEditor: React.FC<HSLEditorProps> = ({ color, onChange, isDarkTheme = false }) => {
  const [hsl, setHsl] = useState<HslaColor>(colord(color).toHsl());

  // Update HSL when color prop changes
  useEffect(() => {
    setHsl(colord(color).toHsl());
  }, [color]);
  
  // Update color when HSL changes
  const handleHueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newHue = parseInt(e.target.value);
    const newHsl = { ...hsl, h: newHue };
    setHsl(newHsl);
    onChange(colord(newHsl).toHex());
  };
  
  const handleSaturationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newSaturation = parseInt(e.target.value);
    const newHsl = { ...hsl, s: newSaturation };
    setHsl(newHsl);
    onChange(colord(newHsl).toHex());
  };
  
  const handleLightnessChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newLightness = parseInt(e.target.value);
    const newHsl = { ...hsl, l: newLightness };
    setHsl(newHsl);
    onChange(colord(newHsl).toHex());
  };
  
  // Create gradient backgrounds for sliders
  const hueBackground = `linear-gradient(to right, 
    hsl(0, ${hsl.s}%, ${hsl.l}%), 
    hsl(60, ${hsl.s}%, ${hsl.l}%), 
    hsl(120, ${hsl.s}%, ${hsl.l}%), 
    hsl(180, ${hsl.s}%, ${hsl.l}%), 
    hsl(240, ${hsl.s}%, ${hsl.l}%), 
    hsl(300, ${hsl.s}%, ${hsl.l}%), 
    hsl(360, ${hsl.s}%, ${hsl.l}%)
  )`;
  
  const saturationBackground = `linear-gradient(to right, 
    hsl(${hsl.h}, 0%, ${hsl.l}%), 
    hsl(${hsl.h}, 100%, ${hsl.l}%)
  )`;
  
  const lightnessBackground = `linear-gradient(to right, 
    hsl(${hsl.h}, ${hsl.s}%, 0%), 
    hsl(${hsl.h}, ${hsl.s}%, 50%), 
    hsl(${hsl.h}, ${hsl.s}%, 100%)
  )`;
  
  const sliderStyle = {
    width: '100%',
    height: '8px',
    appearance: 'none' as const,
    borderRadius: '999px',
    outline: 'none',
  };
  
  const c = getColors(isDarkTheme);

  const containerStyle = {
    display: 'flex',
    gap: space.lg,
    padding: '10px 8px 0px 8px',
    backgroundColor: isDarkTheme ? 'transparent' : c.bg,
    borderTop: `1px solid ${c.border}`,
  };
  
  const sliderContainerStyle = {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '2px',
    flex: 1,
  };
  
  const labelStyle = {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '11px',
    color: c.textMuted,
  };
  
  // Style for slider markers (thumb)
  const thumbColor = colord(color).toHex();
  
  return (
    <div style={containerStyle}>
      <div style={sliderContainerStyle}>
        <div style={labelStyle}>
          <span>Hue</span>
          <span>{Math.round(hsl.h)}°</span>
        </div>
        <input
          type="range"
          min="0"
          max="360"
          value={Math.round(hsl.h)}
          onChange={handleHueChange}
          style={{
            ...sliderStyle,
            background: hueBackground,
          }}
        />
      </div>
      
      <div style={sliderContainerStyle}>
        <div style={labelStyle}>
          <span>Saturation</span>
          <span>{Math.round(hsl.s)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={Math.round(hsl.s)}
          onChange={handleSaturationChange}
          style={{
            ...sliderStyle,
            background: saturationBackground,
          }}
        />
      </div>
      
      <div style={sliderContainerStyle}>
        <div style={labelStyle}>
          <span>Lightness</span>
          <span>{Math.round(hsl.l)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={Math.round(hsl.l)}
          onChange={handleLightnessChange}
          style={{
            ...sliderStyle,
            background: lightnessBackground,
          }}
        />
      </div>
      
      {/* Styles for slider markers and animations */}
      <style>
        {`
          input[type=range]::-webkit-slider-thumb {
            appearance: none;
            -webkit-appearance: none;
            width: 18px;
            height: 18px;
            border-radius: 50%;
            background: ${thumbColor};
            border: 3px solid #fff;
            box-shadow: 0 0 0 1px rgba(0,0,0,.22), 0 1px 3px rgba(0,0,0,.35);
            cursor: pointer;
            transition: transform .12s ease;
          }
          input[type=range]::-webkit-slider-thumb:hover {
            transform: scale(1.12);
          }

          input[type=range]::-moz-range-thumb {
            width: 18px;
            height: 18px;
            border-radius: 50%;
            background: ${thumbColor};
            border: 3px solid #fff;
            box-shadow: 0 0 0 1px rgba(0,0,0,.22), 0 1px 3px rgba(0,0,0,.35);
            cursor: pointer;
            transition: transform .12s ease;
          }
          input[type=range]::-moz-range-thumb:hover {
            transform: scale(1.12);
          }
        `}
      </style>
    </div>
  );
};

export default HSLEditor; 