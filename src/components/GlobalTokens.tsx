import React, { useState, useEffect } from 'react';
import { useTokensStore } from '../store';
import { globalTokenActions } from '../storeActions';
import ColorPaletteRow from './ColorPaletteRow';
import HSLEditor from './HSLEditor';
import ScrollContainer from './ScrollContainer';
import { Toggle } from './ui/toggle';

const GlobalTokens: React.FC = () => {
  const store = useTokensStore.getState();
  const theme = store.activeTheme;
  const a11yMode = store.a11yMode;
  const globalTokens = store.global[theme];
  const otherTheme = theme === 'light' ? 'dark' : 'light';
  
  // Selected palette for HSL editor
  const [selectedPaletteId, setSelectedPaletteId] = useState<string | null>(
    globalTokens.palettes.length > 0 ? globalTokens.palettes[0].id : null
  );
  
  // For collection name editing
  const [isEditingCollectionName, setIsEditingCollectionName] = useState(false);
  const [editingCollectionName, setEditingCollectionName] = useState(globalTokens.name);
  
  // For theme name editing
  const [isEditingThemeName, setIsEditingThemeName] = useState(false);
  const [editingThemeName, setEditingThemeName] = useState(globalTokens.themeName || (theme === 'light' ? 'Light' : 'Dark'));
  
  // Get the selected palette
  const selectedPalette = selectedPaletteId 
    ? globalTokens.palettes.find(p => p.id === selectedPaletteId) || null
    : null;
  
  // Get default shade names from the first palette or use defaults
  const shadeNames = globalTokens.palettes.length > 0 
    ? globalTokens.palettes[0].shades.map(s => s.name) 
    : Array.from({ length: globalTokens.shadeCount }, (_, i) => {
        if (i < 10) {
          return ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'][i];
        } else {
          // For shades above 900, generate names using the pattern: 1000, 1100, 1200, etc.
          return `${(i - 9) * 100 + 900}`;
        }
      });
  
  // For shade name editing
  const [editingShadeIndex, setEditingShadeIndex] = useState<number | null>(null);
  const [editingShadeValue, setEditingShadeValue] = useState('');
  
  // Update collection name when it changes in the store
  useEffect(() => {
    setEditingCollectionName(globalTokens.name);
  }, [globalTokens.name]);
  
  // Update theme name when it changes in the store
  useEffect(() => {
    setEditingThemeName(globalTokens.themeName || (theme === 'light' ? 'Light' : 'Dark'));
  }, [globalTokens.themeName, theme]);
  
  // Event handler for selecting the first palette
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const message = event.data.pluginMessage;
      
      if (message && message.type === 'SELECT_FIRST_PALETTE') {
        console.log('Received SELECT_FIRST_PALETTE message', globalTokens.palettes);
        if (globalTokens.palettes.length > 0) {
          console.log('Setting first palette as selected:', globalTokens.palettes[0].id);
          setSelectedPaletteId(globalTokens.palettes[0].id);
        }
      }
    };
    
    // Add event listener
    window.addEventListener('message', handleMessage);
    
    // Clean up listener when unmounting
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [globalTokens.palettes]);
  
  // When theme changes, select the first palette
  useEffect(() => {
    if (globalTokens.palettes.length > 0) {
      // Try to find the corresponding palette in the new theme
      const previousTheme = theme === 'light' ? 'dark' : 'light';
      const previousPalettes = store.global[previousTheme].palettes;
      
      if (selectedPaletteId) {
        // Find the currently selected palette in the previous theme
        const previousPalette = previousPalettes.find(p => p.id === selectedPaletteId);
        
        if (previousPalette) {
          // Find the corresponding palette in the new theme by name
          const correspondingPalette = globalTokens.palettes.find(p => p.name === previousPalette.name);
          
          if (correspondingPalette) {
            setSelectedPaletteId(correspondingPalette.id);
            return;
          }
        }
      }
      
      // If we didn't find a corresponding palette, select the first one
      setSelectedPaletteId(globalTokens.palettes[0].id);
    }
  }, [theme]);
  
  // Handle base color change
  const handleBaseColorChange = (paletteId: string, color: string) => {
    let colorValue = color.trim();
    
    // Если введенный цвет выглядит как HEX (состоит из допустимых символов), но без #, добавляем его
    if (!colorValue.startsWith('#') && /^[0-9A-Fa-f]{3,8}$/.test(colorValue)) {
      colorValue = '#' + colorValue;
    }
    
    globalTokenActions.updatePaletteBaseColor(paletteId, colorValue);
  };
  
  // Handle palette name change
  const handleNameChange = (paletteId: string, name: string) => {
    globalTokenActions.updatePaletteName(paletteId, name);
  };
  
  // Handle palette deletion
  const handleDelete = (paletteId: string) => {
    if (paletteId === selectedPaletteId) {
      const remainingPalettes = globalTokens.palettes.filter(p => p.id !== paletteId);
      setSelectedPaletteId(remainingPalettes.length > 0 ? remainingPalettes[0].id : null);
    }
    
    globalTokenActions.deletePalette(paletteId);
  };
  
  // Handle add new palette
  const handleAddPalette = () => {
    const newPaletteId = globalTokenActions.addPalette('New Palette', '#3b82f6');
    setSelectedPaletteId(newPaletteId);
  };
  
  // Handle shade count change
  const handleShadeCountChange = (change: number) => {
    // Calculate new shade count (from 5 to 15)
    const currentCount = globalTokens.shadeCount;
    const newCount = Math.max(5, Math.min(15, currentCount + change));
    
    // Check if we need to make any changes
    if (newCount === currentCount) {
      return; // No changes needed, exit
    }
    
    // Call the function to change the shade count
    globalTokenActions.updateShadeCount(newCount);
  };
  
  // Handle HSL editor color change
  const handleHSLColorChange = (color: string) => {
    if (selectedPaletteId) {
      handleBaseColorChange(selectedPaletteId, color);
    }
  };
  
  // Find the corresponding palette in the light theme for editing in HSL editor
  const getLightPaletteForHSL = (): { baseColor: string, id: string } | null => {
    if (!selectedPalette) return null;
    
    if (theme === 'light') {
      return { baseColor: selectedPalette.baseColor, id: selectedPalette.id };
    } else {
      // In dark theme, look for the corresponding palette in light theme
      const lightPalette = store.global.light.palettes.find(p => 
        p.name === selectedPalette.name
      );
      
      if (lightPalette) {
        return { baseColor: lightPalette.baseColor, id: lightPalette.id };
      }
      
      return null;
    }
  };
  
  // Handle shade name edit start
  const handleShadeNameClick = (index: number, name: string) => {
    setEditingShadeIndex(index);
    setEditingShadeValue(name);
  };
  
  // Handle shade name edit end
  const handleShadeNameBlur = () => {
    if (editingShadeIndex !== null && selectedPaletteId) {
      // Apply name change to all palettes to keep consistency
      globalTokens.palettes.forEach(palette => {
        globalTokenActions.updateShadeName(palette.id, editingShadeIndex, editingShadeValue);
      });
      setEditingShadeIndex(null);
    }
  };
  
  const handleShadeNameInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditingShadeValue(e.target.value);
  };
  
  // Handle shade name change
  const handleShadeNameChange = (paletteId: string, shadeIndex: number, name: string) => {
    globalTokenActions.updateShadeName(paletteId, shadeIndex, name);
  };
  
  // Handle shade name keyboard events
  const handleShadeNameKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleShadeNameBlur();
    }
  };
  
  // Handle collection name edit start
  const handleCollectionNameClick = () => {
    setIsEditingCollectionName(true);
  };
  
  // Handle collection name edit end
  const handleCollectionNameBlur = () => {
    setIsEditingCollectionName(false);
    
    if (editingCollectionName.trim() !== '') {
      globalTokenActions.updateCollectionName(editingCollectionName);
    } else {
      setEditingCollectionName(globalTokens.name);
    }
  };
  
  // Handle collection name change
  const handleCollectionNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditingCollectionName(e.target.value);
  };
  
  // Handle collection name keyboard events
  const handleCollectionNameKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleCollectionNameBlur();
    }
  };
  
  // Handle theme name edit start
  const handleThemeNameClick = () => {
    setIsEditingThemeName(true);
  };
  
  // Handle theme name edit end
  const handleThemeNameBlur = () => {
    setIsEditingThemeName(false);
    
    if (editingThemeName.trim() !== '') {
      // Update theme name
      globalTokenActions.updateThemeName(editingThemeName.trim());
    } else {
      setEditingThemeName(globalTokens.themeName || (theme === 'light' ? 'Light' : 'Dark'));
    }
  };
  
  // Handle theme name change
  const handleThemeNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditingThemeName(e.target.value);
  };
  
  // Handle theme name keyboard events
  const handleThemeNameKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleThemeNameBlur();
    }
  };
  
  // Handle row click (to select palette)
  const handleRowClick = (paletteId: string) => {
    setSelectedPaletteId(paletteId);
  };
  
  // Theme toggle handler
  const handleThemeToggle = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    store.setActiveTheme(newTheme);
  };
  
  // Handle A11Y mode toggle
  const handleA11yToggle = () => {
    globalTokenActions.toggleA11yMode();
  };
  
  const getControlStyles = () => {
    return {
      controlButton: {
        width: '24px',
        height: '24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: `1px solid ${theme === 'light' ? '#d1d5db' : '#3C3C3C'}`,
        borderRadius: '4px',
        background: 'transparent',
        color: theme === 'light' ? '#1e1e1e' : '#FFFFFF',
        cursor: 'pointer',
      },
      addPaletteButton: {
        width: 'auto',
        height: '24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: `1px solid ${theme === 'light' ? '#d1d5db' : '#3C3C3C'}`,
        borderRadius: '4px',
        background: 'transparent',
        color: theme === 'light' ? '#1e1e1e' : '#FFFFFF',
        cursor: 'pointer',
        fontSize: '12px',
        fontWeight: '500',
        padding: '0 10px',
      },
      infoBar: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 0',
        marginBottom: '0',
      },
      themeLabel: {
        backgroundColor: theme === 'light' ? '#ffffff' : '#1e1e1e',
        color: theme === 'light' ? '#000000' : '#ffffff',
        padding: '2px 8px',
        borderRadius: '4px',
        fontSize: '14px',
      },
      inputField: {
        padding: '2px 4px',
        border: `1px solid ${theme === 'light' ? '#d1d5db' : '#4b5563'}`,
        borderRadius: '4px',
        fontSize: '14px',
        width: '150px',
        background: theme === 'light' ? '#ffffff' : '#1e1e1e',
        color: theme === 'light' ? '#000000' : '#ffffff',
      },
      shadeNameInput: {
        width: '24px',
        fontSize: '10px',
        padding: '2px',
        textAlign: 'center' as const,
        border: `1px solid ${theme === 'light' ? '#d1d5db' : '#4b5563'}`,
        borderRadius: '4px',
        background: theme === 'light' ? '#ffffff' : '#1e1e1e',
        color: theme === 'light' ? '#000000' : '#ffffff',
      },
      headerContainer: {
        display: 'flex',
        alignItems: 'center',
        padding: '4px 4px 4px 0',
        width: '100%',
        marginBottom: '8px',
        fontSize: '12px',
        color: theme === 'light' ? '#6b7280' : '#B3B3B3',
        fontWeight: 500,
      },
      headerColumn: {
        flexShrink: 0
      },
      headerShades: {
        display: 'flex',
        gap: globalTokens.shadeCount > 12 ? '1px' : (globalTokens.shadeCount > 10 ? '2px' : '6px'),
        flexGrow: 1,
        width: '100%',
        justifyContent: 'space-between'
      },
      headerItem: {
        flexShrink: 0,
        textAlign: 'center' as const,
        width: '24px',
        fontSize: '12px',
        fontWeight: 500,
      },
    };
  };
  
  const styles = getControlStyles();
  
  return (
    <div style={{ 
      padding: '16px',
      color: theme === 'light' ? '#1e1e1e' : '#ffffff',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
    }}>
      {/* Info bar */}
      <div style={styles.infoBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ fontWeight: 500, fontSize: '14px' }}>
            {isEditingCollectionName ? (
              <input
                type="text"
                value={editingCollectionName}
                onChange={handleCollectionNameChange}
                onBlur={handleCollectionNameBlur}
                onKeyDown={handleCollectionNameKeyDown}
                autoFocus
                style={styles.inputField}
              />
            ) : (
              <span 
                onClick={handleCollectionNameClick}
                style={{ cursor: 'pointer' }}
              >
                {editingCollectionName}
              </span>
            )}
          </div>
          <div style={{ 
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
          }}>
            {isEditingThemeName ? (
              <input
                type="text"
                value={editingThemeName}
                onChange={handleThemeNameChange}
                onBlur={handleThemeNameBlur}
                onKeyDown={handleThemeNameKeyDown}
                autoFocus
                style={{
                  ...styles.inputField,
                  width: '60px',
                }}
              />
            ) : (
              <span 
                onClick={handleThemeNameClick}
                style={{
                  ...styles.themeLabel,
                  cursor: 'pointer'
                }}
              >
                {editingThemeName}
              </span>
            )}
          </div>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* Theme Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ 
              fontSize: '14px', 
              fontWeight: 500,
              filter: theme === 'dark' ? 'grayscale(100%)' : 'none',
              opacity: theme === 'dark' ? 0.5 : 1
            }}>☀️</span>
            <Toggle 
              isChecked={theme === 'dark'}
              onChange={handleThemeToggle}
              isDarkTheme={theme === 'dark'}
            />
            <span style={{ 
              fontSize: '14px', 
              fontWeight: 500,
              filter: theme === 'light' ? 'grayscale(100%)' : 'none',
              opacity: theme === 'light' ? 0.5 : 1
            }}>🌙</span>
          </div>

          {/* Vertical Divider */}
          <div style={{ 
            height: '24px', 
            width: '1px', 
            backgroundColor: theme === 'light' ? '#e5e7eb' : '#3C3C3C' 
          }} />

          {/* A11Y Mode Checkbox */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '14px', fontWeight: 500 }}>A11Y:</span>
            <Toggle 
              isChecked={a11yMode}
              onChange={handleA11yToggle}
              isDarkTheme={theme === 'dark'}
            />
          </div>

          {/* Vertical Divider */}
          <div style={{ 
            height: '24px', 
            width: '1px', 
            backgroundColor: theme === 'light' ? '#e5e7eb' : '#3C3C3C' 
          }} />

          {/* Shade count controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '14px', fontWeight: 500, marginRight: '4px' }}>Shades:</span>
            <button 
              onClick={() => handleShadeCountChange(-1)}
              style={{
                ...styles.controlButton,
                opacity: globalTokens.shadeCount <= 5 ? 0.5 : 1,
                cursor: globalTokens.shadeCount <= 5 ? 'not-allowed' : 'pointer'
              }}
              disabled={globalTokens.shadeCount <= 5}
            >
              -
            </button>
            <span>{globalTokens.shadeCount}</span>
            <button
              onClick={() => handleShadeCountChange(1)}
              style={{
                ...styles.controlButton,
                opacity: globalTokens.shadeCount >= 15 ? 0.5 : 1,
                cursor: globalTokens.shadeCount >= 15 ? 'not-allowed' : 'pointer'
              }}
              disabled={globalTokens.shadeCount >= 15}
            >
              +
            </button>
          </div>
          
          {/* Vertical Divider */}
          <div style={{ 
            height: '24px', 
            width: '1px', 
            backgroundColor: theme === 'light' ? '#e5e7eb' : '#3C3C3C' 
          }} />
          
          {/* Add palette button */}
          <button
            onClick={handleAddPalette}
            style={styles.addPaletteButton}
          >
            Add Palette
          </button>
        </div>
      </div>
      
      {/* Line separator after info bar */}
      <div style={{
        height: '1px',
        backgroundColor: theme === 'light' ? '#e5e7eb' : '#3C3C3C',
        marginTop: '8px',
        marginBottom: '8px',
      }} />
      
      {/* Column headers */}
      <div style={styles.headerContainer}>
        {/* Name header */}
        <div style={{ ...styles.headerColumn, width: '80px', marginRight: '8px', marginLeft: '8px' }}>
          Name
        </div>
        
        {/* Base color header */}
        <div style={{ ...styles.headerColumn, marginRight: '8px', width: '24px', textAlign: 'center' }}>
          Base
        </div>
        
        {/* HEX header */}
        <div style={{ ...styles.headerColumn, width: '72px', marginRight: '48px', textAlign: 'center' }}>
          HEX
        </div>
        
        {/* Shade headers */}
        <div style={styles.headerShades}>
          {shadeNames.map((name, index) => (
            <div 
              key={index}
              style={styles.headerItem}
              onClick={() => handleShadeNameClick(index, name)}
            >
              {editingShadeIndex === index ? (
                <input
                  type="text"
                  value={editingShadeValue}
                  onChange={handleShadeNameInputChange}
                  onBlur={handleShadeNameBlur}
                  onKeyDown={handleShadeNameKeyDown}
                  autoFocus
                  style={styles.shadeNameInput}
                />
              ) : (
                name
              )}
            </div>
          ))}
        </div>
        
        {/* Empty space for delete button */}
        <div style={{ width: '24px', marginLeft: '6px', flexShrink: 0 }}></div>
      </div>
      
      {/* Line separator */}
      <div style={{
        height: '1px',
        backgroundColor: theme === 'light' ? '#e5e7eb' : '#3C3C3C',
        marginBottom: '10px',
      }} />
      
      {/* Palette list - use ScrollContainer */}
      <ScrollContainer 
        style={{ 
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          marginBottom: '10px',
          flex: 1
        }}
      >
        {globalTokens.palettes.map(palette => (
          <ColorPaletteRow
            key={palette.id}
            palette={palette}
            onBaseColorChange={handleBaseColorChange}
            onNameChange={handleNameChange}
            onDelete={handleDelete}
            onShadeNameChange={handleShadeNameChange}
            isSelected={palette.id === selectedPaletteId}
            onRowClick={handleRowClick}
            isDarkTheme={theme === 'dark'}
          />
        ))}
      </ScrollContainer>
      
      {/* HSL editor for selected palette - fixed at bottom */}
      <div style={{ marginTop: 'auto' }}>
        {selectedPalette && (
          <HSLEditor
            color={getLightPaletteForHSL()?.baseColor || selectedPalette.baseColor}
            onChange={handleHSLColorChange}
            isDarkTheme={theme === 'dark'}
          />
        )}
      </div>
    </div>
  );
};

export default GlobalTokens; 