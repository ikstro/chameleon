import React, { useState, useRef, useEffect } from 'react';
import ColorBox from './ColorBox';
import { ColorPalette } from '../types';
import ScrollContainer from './ScrollContainer';
import { colord } from 'colord';
import { IconButton, TextInput } from './ui';
import { getColors, radius, space, font } from '../styles/tokens';

interface ColorPaletteRowProps {
  palette: ColorPalette;
  onBaseColorChange: (id: string, color: string) => void;
  onNameChange: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onShadeNameChange?: (paletteId: string, shadeIndex: number, name: string) => void;
  isSelected?: boolean;
  onRowClick?: (paletteId: string) => void;
  isDarkTheme?: boolean;
  // Manual mode: per-shade editing (lock + manual color).
  manualMode?: boolean;
  onSetShadeColor?: (paletteId: string, shadeIndex: number, color: string) => void;
  onToggleShadeLock?: (paletteId: string, shadeIndex: number) => void;
  onResetLocks?: (paletteId: string) => void;
}

const ColorPaletteRow: React.FC<ColorPaletteRowProps> = ({
  palette,
  onBaseColorChange,
  onNameChange,
  onDelete,
  onShadeNameChange,
  isSelected = false,
  onRowClick,
  isDarkTheme = false,
  manualMode = false,
  onSetShadeColor,
  onToggleShadeLock,
  onResetLocks
}) => {
  const c = getColors(isDarkTheme);
  // Reset is only meaningful in manual mode when the row has at least one lock.
  const hasLocks = palette.shades.some(shade => shade.locked);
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

  const handleResetClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onResetLocks?.(palette.id);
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
    width: '22px',
    height: '22px',
    borderRadius: '0px',
    border: `1px solid ${isDarkTheme ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)'}`,
    backgroundColor: palette.baseColor,
    cursor: 'pointer',
    marginRight: space.sm,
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
        borderBottom: `1px solid ${c.border}`,
        backgroundColor: isSelected ? c.surfaceHover : 'transparent',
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
          <TextInput
            value={editName}
            onChange={handleNameChange}
            onBlur={handleNameBlur}
            onKeyDown={handleNameKeyDown}
            onFocus={() => onRowClick && onRowClick(palette.id)}
            autoFocus
            isDarkTheme={isDarkTheme}
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.select();
            }}
            style={{ width: '90%' }}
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
              fontSize: '13px',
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
      
      {/* HEX zone — fixed 104px (input fits the full #rrggbb code + the empty gap
          before the ramp), so the ramp always starts at the same x whether or not
          manual mode is on. The reset ↺ lives absolutely inside the gap, costing zero flow space. */}
      <div style={{ position: 'relative', width: 104, flexShrink: 0, display: 'flex', alignItems: 'center' }}>
        <TextInput
          value={palette.baseColor}
          onChange={handleColorChange}
          onFocus={() => onRowClick && onRowClick(palette.id)}
          isDarkTheme={isDarkTheme}
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.select();
          }}
          style={{ width: 76, background: 'transparent', fontSize: font.size.md }}
        />
        {manualMode && hasLocks && onResetLocks && (
          <IconButton
            isDarkTheme={isDarkTheme}
            size={22}
            onClick={handleResetClick}
            aria-label="Reset palette to default"
            title="Reset row to default"
            style={{ position: 'absolute', right: 2, top: '50%', transform: 'translateY(-50%)', fontSize: 15 }}
          >
            ↺
          </IconButton>
        )}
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
              isBase={
                shade.isBase &&
                colord(shade.value).toHex() === colord(palette.baseColor).toHex()
              }
              isLastColumn={index === palette.shades.length - 1}
              isDarkTheme={isDarkTheme}
              onColorBoxClick={onRowClick ? () => onRowClick(palette.id) : undefined}
              manualMode={manualMode}
              locked={shade.locked}
              shadeName={shade.name}
              onSetColor={onSetShadeColor ? (color) => onSetShadeColor(palette.id, index, color) : undefined}
              onToggleLock={onToggleShadeLock ? () => onToggleShadeLock(palette.id, index) : undefined}
            />
          </div>
        ))}
      </div>
      
      {/* Delete button */}
      <IconButton
        isDarkTheme={isDarkTheme}
        size={24}
        onClick={handleDeleteClick}
        aria-label="Delete palette"
        style={{ marginLeft: 6, fontSize: 16 }}
      >
        ×
      </IconButton>
    </div>
  );
};

export default ColorPaletteRow; 