import React, { useState, useEffect } from 'react';
import { useTokensStore } from '../store';
import { globalTokenActions } from '../storeActions';
import ColorPaletteRow from './ColorPaletteRow';
import HSLEditor from './HSLEditor';
import ScrollContainer from './ScrollContainer';
import { Toggle } from './ui/toggle';
import { IconButton, TextInput, Divider } from './ui';
import { getColors, space, font } from '../styles/tokens';

// Gap between shade swatches — tightens as the ramp gets denser.
// Shared by the column-header ramp, the row ramp (ColorPaletteRow uses the same
// thresholds) and the window-width calculation below.
const shadeGap = (count: number): number => (count > 12 ? 1 : count > 10 ? 2 : 6);

// The plugin window grows/shrinks so the fixed columns + shade ramp always fit
// without overflowing. Swatches stay a constant 30px; only the window adapts.
// Layout constants: non-ramp content = Name(96) + Base(30) + HEX(104) + delete(30) = 260,
// GlobalTokens side padding = 24, swatch cell = 30, +8 safety buffer. Clamped 656–800.
const SWATCH_CELL = 30;
const fitWindowWidth = (count: number): number => {
  const ramp = count * SWATCH_CELL + (count - 1) * shadeGap(count);
  return Math.max(656, Math.min(800, 284 + ramp + 8));
};

const GlobalTokens: React.FC = () => {
  const store = useTokensStore.getState();
  const theme = store.activeTheme;
  const a11yMode = store.a11yMode;
  const manualMode = store.manualMode;
  const globalTokens = store.global[theme];
  const otherTheme = theme === 'light' ? 'dark' : 'light';
  
  // Selected palette for HSL editor
  const [selectedPaletteId, setSelectedPaletteId] = useState<string | null>(
    globalTokens.palettes.length > 0 ? globalTokens.palettes[0].id : null
  );
  
  // Collection / theme name editing (always-on inputs, committed on blur/Enter)
  const [editingCollectionName, setEditingCollectionName] = useState(globalTokens.name);
  const [editingThemeName, setEditingThemeName] = useState(globalTokens.themeName || (theme === 'light' ? 'Light' : 'Dark'));

  // Resize the plugin window so the shade ramp always fits (runs on mount too,
  // honoring the shade count restored from storage / after an import).
  useEffect(() => {
    parent.postMessage(
      { pluginMessage: { type: 'RESIZE_WINDOW', width: fitWindowWidth(globalTokens.shadeCount) } },
      '*'
    );
  }, [globalTokens.shadeCount]);
  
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
  
  // Handle add a single shade at the end of the ramp
  const handleAddShade = () => {
    globalTokenActions.addShade();
  };

  // Handle remove a single shade column by index
  const handleRemoveShade = (index: number) => {
    globalTokenActions.removeShade(index);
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
  
  // Commit collection name on blur / Enter
  const handleCollectionNameBlur = () => {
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
  
  // Commit theme name on blur / Enter
  const handleThemeNameBlur = () => {
    if (editingThemeName.trim() !== '') {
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

  // Handle Manual mode toggle (per-shade editing + lock badges)
  const handleManualToggle = () => {
    globalTokenActions.toggleManualMode();
  };

  // Manual mode: set a shade's color (auto-locks it)
  const handleSetShadeColor = (paletteId: string, shadeIndex: number, color: string) => {
    globalTokenActions.setShadeColor(paletteId, shadeIndex, color);
  };

  // Manual mode: toggle a shade's lock
  const handleToggleShadeLock = (paletteId: string, shadeIndex: number) => {
    globalTokenActions.toggleShadeLock(paletteId, shadeIndex);
  };

  // Manual mode: reset a whole row to default (clear locks in the active theme)
  const handleResetLocks = (paletteId: string) => {
    globalTokenActions.resetPaletteLocks(paletteId);
  };
  
  const isDark = theme === 'dark';
  const c = getColors(isDark);

  const getControlStyles = () => {
    return {
      infoBar: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: `${space.xs}px 0`,
        marginBottom: '0',
      },
      headerContainer: {
        display: 'flex',
        alignItems: 'center',
        padding: '4px 0 4px 0',
        width: '100%',
        marginBottom: space.sm,
        fontSize: font.size.sm,
        color: c.textMuted,
        fontWeight: font.weight.medium,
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
        // Match the row swatch cell width (ColorBox containerSize = 22 + 8) so
        // the numbers sit centered over the swatches.
        width: '30px',
        fontSize: font.size.sm,
        fontWeight: font.weight.medium,
      },
    };
  };

  const styles = getControlStyles();

  return (
    <div style={{
      padding: `${space.md}px ${space.md}px`,
      color: c.text,
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
    }}>
      {/* Info bar */}
      <div style={styles.infoBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {/* Collection name — always an input (like HEX) so it reads as editable */}
          <TextInput
            value={editingCollectionName}
            onChange={handleCollectionNameChange}
            onBlur={handleCollectionNameBlur}
            onKeyDown={handleCollectionNameKeyDown}
            isDarkTheme={isDark}
            size="sm"
            title="Rename collection"
            style={{ width: 140, fontSize: font.size.md, fontWeight: 500 }}
          />
          {/* Theme name — same treatment */}
          <TextInput
            value={editingThemeName}
            onChange={handleThemeNameChange}
            onBlur={handleThemeNameBlur}
            onKeyDown={handleThemeNameKeyDown}
            isDarkTheme={isDark}
            size="sm"
            title="Rename theme"
            style={{ width: 140, fontSize: font.size.md }}
          />
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Theme Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: 16,
              lineHeight: 1,
              fontSize: font.size.md,
              filter: theme === 'dark' ? 'grayscale(100%)' : 'none',
              opacity: theme === 'dark' ? 0.5 : 1
            }}>☀️</span>
            <Toggle
              isChecked={theme === 'dark'}
              onChange={handleThemeToggle}
              isDarkTheme={theme === 'dark'}
            />
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: 16,
              lineHeight: 1,
              fontSize: font.size.md,
              filter: theme === 'light' ? 'grayscale(100%)' : 'none',
              opacity: theme === 'light' ? 0.5 : 1
            }}>🌙</span>
          </div>

          <Divider isDarkTheme={isDark} orientation="vertical" style={{ height: 20, alignSelf: 'center' }} />

          {/* Manual Mode Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: font.size.sm, fontWeight: 500 }}>Manual</span>
            <Toggle
              isChecked={manualMode}
              onChange={handleManualToggle}
              isDarkTheme={theme === 'dark'}
            />
          </div>

          <Divider isDarkTheme={isDark} orientation="vertical" style={{ height: 20, alignSelf: 'center' }} />

          {/* A11Y Mode Checkbox */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: font.size.sm, fontWeight: 500 }}>A11Y</span>
            <Toggle
              isChecked={a11yMode}
              onChange={handleA11yToggle}
              isDarkTheme={theme === 'dark'}
            />
          </div>
        </div>
      </div>

      {/* Line separator after info bar */}
      <Divider isDarkTheme={isDark} spacing={6} />

      {/* Column headers */}
      <div style={styles.headerContainer}>
        {/* Name header */}
        <div style={{ ...styles.headerColumn, width: '80px', marginRight: '8px', marginLeft: '8px' }}>
          Name
        </div>
        
        {/* Base color header */}
        <div style={{ ...styles.headerColumn, marginRight: '8px', width: '22px', textAlign: 'center' }}>
          Base
        </div>

        {/* HEX header — width+marginRight must equal the row HEX zone (104px) so the ramp aligns */}
        <div style={{ ...styles.headerColumn, width: '72px', marginRight: '32px', textAlign: 'center' }}>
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
                <TextInput
                  value={editingShadeValue}
                  onChange={handleShadeNameInputChange}
                  onBlur={handleShadeNameBlur}
                  onKeyDown={handleShadeNameKeyDown}
                  autoFocus
                  isDarkTheme={isDark}
                  size="sm"
                  style={{ width: 28, height: 22, fontSize: 10, padding: 2, textAlign: 'center' }}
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
      <Divider isDarkTheme={isDark} style={{ marginBottom: 10 }} />
      
      {/* Palette list - use ScrollContainer */}
      <ScrollContainer 
        style={{ 
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          marginBottom: '0',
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
            manualMode={manualMode}
            onSetShadeColor={handleSetShadeColor}
            onToggleShadeLock={handleToggleShadeLock}
            onResetLocks={handleResetLocks}
          />
        ))}
      </ScrollContainer>

      {/* Shade-management row, mirrors the column layout of the header so each ×
          sits under its shade column: Add Palette (left zone) | per-shade × | add-shade + */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '5px 0' }}>
        {/* Left zone — fixed 230px = header Name(96)+Base(30)+HEX(104), so the ramp aligns */}
        <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0, width: '230px', paddingLeft: '8px', boxSizing: 'border-box' }}>
          <button
            onClick={handleAddPalette}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              height: '24px',
              padding: '0 12px',
              flexShrink: 0,
              border: `1px dashed ${c.border}`,
              borderRadius: '6px',
              background: 'transparent',
              color: c.textMuted,
              fontSize: font.size.md,
              fontWeight: font.weight.medium,
              cursor: 'pointer',
            }}
          >
            <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
            Add Palette
          </button>
        </div>

        {/* Per-shade delete column — one × per shade, aligned under the swatches */}
        <div style={styles.headerShades}>
          {shadeNames.map((_, index) => (
            <div key={index} style={{ ...styles.headerItem, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IconButton
                isDarkTheme={isDark}
                size={22}
                onClick={() => handleRemoveShade(index)}
                disabled={globalTokens.shadeCount <= 5}
                aria-label={`Remove shade ${shadeNames[index]}`}
                title="Remove shade"
                style={{ fontSize: 14 }}
              >
                ×
              </IconButton>
            </div>
          ))}
        </div>

        {/* Add-shade slot — sits in the palette delete-column position */}
        <div style={{ width: '24px', marginLeft: '6px', flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
          <IconButton
            isDarkTheme={isDark}
            size={24}
            onClick={handleAddShade}
            disabled={globalTokens.shadeCount >= 15}
            aria-label="Add shade"
            title="Add shade"
            style={{ border: `1px dashed ${c.border}`, borderRadius: 6, background: 'transparent', color: c.textMuted, fontSize: 16 }}
          >
            +
          </IconButton>
        </div>
      </div>

      {/* HSL editor for selected palette - fixed at bottom */}
      <div>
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