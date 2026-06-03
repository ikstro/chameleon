import React, { useState, useRef, useEffect } from 'react';
import ColorBox from './ColorBox';
import { ColorPalette } from '../types';
import ScrollContainer from './ScrollContainer';
import { colord } from 'colord';

interface ColorPaletteRowProps {
  palette: ColorPalette;
  onBaseColorChange: (id: string, color: string) => void;
  onNameChange: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onShadeNameChange?: (paletteId: string, shadeIndex: number, name: string) => void;
  isSelected?: boolean;
  onRowClick?: (paletteId: string) => void;
  isDarkTheme?: boolean;
}

const ColorPaletteRow: React.FC<ColorPaletteRowProps> = ({ 
  palette, 
  onBaseColorChange, 
  onNameChange, 
  onDelete,
  onShadeNameChange,
  isSelected = false,
  onRowClick,
  isDarkTheme = false
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(palette.name);
  const [editingShadeIndex, setEditingShadeIndex] = useState<number | null>(null);
  const [editShadeName, setEditShadeName] = useState('');
  
  const rowRef = useRef<HTMLDivElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  
  // Автоматическая прокрутка к выбранной палитре
  useEffect(() => {
    if (isSelected && rowRef.current) {
      // Используем scrollIntoView для прокрутки к выбранной палитре
      rowRef.current.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'nearest' 
      });
    }
  }, [isSelected]);
  
  const handleNameClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsEditing(true);
  };
  
  const handleNameBlur = () => {
    setIsEditing(false);
    if (editName.trim() !== '') {
      onNameChange(palette.id, editName);
    } else {
      setEditName(palette.name);
    }
  };
  
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditName(e.target.value);
  };
  
  const handleNameKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleNameBlur();
    }
  };
  
  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    let colorValue = e.target.value.trim();
    
    // Если введенный цвет выглядит как HEX (состоит из допустимых символов), но без #, добавляем его
    if (!colorValue.startsWith('#') && /^[0-9A-Fa-f]{3,8}$/.test(colorValue)) {
      colorValue = '#' + colorValue;
    }
    
    onBaseColorChange(palette.id, colorValue);
  };
  
  const handleRowClick = () => {
    if (onRowClick) {
      onRowClick(palette.id);
    }
  };
  
  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(palette.id);
  };
  
  const handleShadeNameClick = (index: number) => {
    if (!onShadeNameChange) return;
    
    setEditingShadeIndex(index);
    setEditShadeName(palette.shades[index].name);
  };
  
  const handleShadeNameBlur = () => {
    if (editingShadeIndex === null || !onShadeNameChange) return;
    
    if (editShadeName.trim() !== '') {
      onShadeNameChange(palette.id, editingShadeIndex, editShadeName);
    }
    
    setEditingShadeIndex(null);
  };
  
  const handleShadeNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditShadeName(e.target.value);
  };
  
  const handleShadeNameKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleShadeNameBlur();
    }
  };
  
  // Стиль для кнопки цветового пикера (как ColorBox)
  const colorPickerButtonStyle = {
    width: '28px',
    height: '28px',
    borderRadius: '0px',
    border: '1px solid rgba(0, 0, 0, 0.1)',
    backgroundColor: palette.baseColor,
    cursor: 'pointer',
    marginRight: '8px',
    flexShrink: 0,
    position: 'relative' as const,
    overflow: 'hidden',
  };
  
  const hiddenColorInputStyle = {
    opacity: 0,
    position: 'absolute' as const,
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    cursor: 'pointer',
    zIndex: 2,
  };
  
  return (
    <div 
      ref={rowRef}
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '4px 0 4px 4px',
        borderBottom: `1px solid ${isDarkTheme ? '#3C3C3C' : '#e5e7eb'}`,
        backgroundColor: isSelected ? (isDarkTheme ? '#2C2C2C' : '#f3f4f6') : 'transparent',
        cursor: 'pointer',
        borderRadius: '0px',
        width: '100%',
        height: '44px',
        boxSizing: 'border-box'
      }}
      onClick={handleRowClick}
    >
      {/* Palette name */}
      <div style={{ width: '80px', marginRight: '8px', flexShrink: 0, marginLeft: '4px' }}>
        {isEditing ? (
          <input
            type="text"
            value={editName}
            onChange={handleNameChange}
            onBlur={handleNameBlur}
            onKeyDown={handleNameKeyDown}
            onFocus={() => onRowClick && onRowClick(palette.id)}
            autoFocus
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.select();
            }}
            style={{
              width: '90%',
              padding: '2px 4px',
              border: `1px solid ${isDarkTheme ? '#4b5563' : '#d1d5db'}`,
              borderRadius: '4px',
              fontSize: '14px',
              background: isDarkTheme ? '#1e1e1e' : '#ffffff',
              color: isDarkTheme ? '#ffffff' : '#000000'
            }}
          />
        ) : (
          <div 
            onClick={handleNameClick}
            style={{
              fontWeight: 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              fontSize: '14px',
              color: isDarkTheme ? '#ffffff' : 'inherit'
            }}
          >
            {palette.name}
          </div>
        )}
      </div>
      
      {/* Кнопка цветового пикера (стилизованная как обычный ColorBox) */}
      <div style={colorPickerButtonStyle} title="Click to open color picker">
        <input
          ref={colorInputRef}
          type="color"
          value={palette.baseColor}
          onChange={handleColorChange}
          onClick={(e) => e.stopPropagation()}
          style={hiddenColorInputStyle}
        />
      </div>
      
      {/* Color input */}
      <div style={{ marginRight: '32px', width: '72px', flexShrink: 0 }}>
        <input
          type="text"
          value={palette.baseColor}
          onChange={handleColorChange}
          onFocus={() => onRowClick && onRowClick(palette.id)}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.select();
          }}
          style={{
            width: '100%',
            padding: '4px',
            border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
            borderRadius: '4px',
            fontSize: '14px',
            background: 'transparent',
            color: isDarkTheme ? '#FFFFFF' : '#000000'
          }}
        />
      </div>
      
      {/* Shades */}
      <div 
        style={{ 
          display: 'flex',
          gap: palette.shades.length > 12 ? '1px' : (palette.shades.length > 10 ? '2px' : '6px'),
          flexGrow: 1,
          width: '100%',
          justifyContent: 'space-between',
          pointerEvents: 'all',
          position: 'relative',
          zIndex: 1,
          overflow: 'hidden'
        }}
      >
        {palette.shades.map((shade, index) => (
          <div 
            key={index} 
            style={{ 
              display: 'flex', 
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              pointerEvents: 'all',
              position: 'relative',
              marginBottom: '2px'
            }}
          >
            <ColorBox 
              color={shade.value} 
              size="small"
              isBase={shade.isBase} 
              isLastColumn={index === palette.shades.length - 1}
              isDarkTheme={isDarkTheme}
              onColorBoxClick={onRowClick ? () => onRowClick(palette.id) : undefined}
            />
          </div>
        ))}
      </div>
      
      {/* Delete button */}
      <button
        onClick={handleDeleteClick}
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: isDarkTheme ? '#B3B3B3' : '#6b7280',
          fontSize: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '4px',
          borderRadius: '4px',
          marginLeft: '6px',
          marginRight: '0px',
          flexShrink: 0,
          width: '24px'
        }}
      >
        ×
      </button>
    </div>
  );
};

export default ColorPaletteRow; 