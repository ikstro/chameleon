import { useTokensStore, generateId, generateShades, generateDarkShades } from './store';
import { ColorPalette, SemanticCategory, Component, GlobalTokens, TokenData, ColorShade, ThemeMode } from './types';
import { colord } from 'colord';
import { generateDarkTheme } from './utils/darkThemeGenerator';
import { generateA11yColorShades } from './utils/colorShadeGenerator';
import {
  updateA11yShadesCount
} from './utils/colorShadeGenerator';
import { applyLockedShades } from './utils/shadeLocks';
import { 
  convertGlobalToFigmaVariables as convertGlobalToFigma, 
  convertSemanticToFigmaVariables as convertSemanticToFigma 
} from './modules/export/utils/convertToFigma';
import { 
  convertGlobalToTokenStudio as convertGlobalToTS, 
  convertSemanticToTokenStudio as convertSemanticToTS 
} from './modules/export/utils/convertToTokenStudio';
import { create } from 'zustand';

/**
 * Generates light-theme shades for a single palette, choosing the standard or
 * A11Y algorithm based on `a11yMode`. Centralizes logic previously duplicated
 * across globalTokenActions (base color / shade count / A11Y toggle / recalculate)
 * and the JSON import path. Behavior matches the prior inline blocks exactly:
 * - A11Y: generateA11yColorShades with default options (preserveBaseHue=true),
 *   names taken from existingShades by index, default '50'/`index*100` otherwise.
 * - standard: generateShades (which itself preserves names and sets isBase).
 */
function regenerateLightShades(
  baseColor: string,
  shadeCount: number,
  a11yMode: boolean,
  existingShades?: ColorShade[]
): ColorShade[] {
  let generated: ColorShade[];
  if (a11yMode) {
    const result = generateA11yColorShades(baseColor, shadeCount);
    generated = result.colors.map((color, index) => ({
      name: existingShades && existingShades[index]
        ? existingShades[index].name
        : (index === 0 ? '50' : `${index * 100}`),
      value: color,
      isBase: index === result.baseColorIndex && !result.baseColorClamped,
    }));
  } else {
    generated = generateShades(baseColor, shadeCount, existingShades);
  }
  // Preserve manual shade locks across regeneration (no-op when nothing locked).
  return applyLockedShades(generated, existingShades);
}

// Actions for Global Tokens
export const globalTokenActions = {
  // Update theme name (Light/Dark)
  updateThemeName: (themeName: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme; // Use active theme here
    
    useTokensStore.setState({
      global: {
        ...store.global,
        [theme]: {
          ...store.global[theme],
          themeName: themeName // Update only theme name for active theme
        }
      }
    });
  },
  
  // Toggle A11Y mode
  toggleA11yMode: () => {
    const store = useTokensStore.getState();
    const newA11yMode = !store.a11yMode;
    
    // First update the store
    useTokensStore.setState({
      a11yMode: newA11yMode
    });
    
    // Regenerate all palettes with new algorithm
    const { global } = store;
    const operationalTheme = 'light'; // Always regenerate from light theme
    const { shadeCount } = global[operationalTheme];
    
    // Update each palette with the appropriate generation algorithm
    const updatedPalettes = global[operationalTheme].palettes.map(palette => ({
      ...palette,
      shades: regenerateLightShades(palette.baseColor, shadeCount, newA11yMode, palette.shades)
    }));
    
    // Update all palettes at once
    useTokensStore.setState({
      global: {
        ...global,
        [operationalTheme]: {
          ...global[operationalTheme],
          palettes: updatedPalettes
        }
      }
    });
    
    // Automatically update dark theme
    generateDarkTheme();
  },
  
  // Update collection name
  updateCollectionName: (name: string) => {
    const store = useTokensStore.getState();
    const operationalTheme = 'light'; // Always work with light theme
    
    useTokensStore.setState({
      global: {
        ...store.global,
        [operationalTheme]: {
          ...store.global[operationalTheme],
          name: name // Update collection name
        },
        dark: {
          ...store.global.dark,
          name: name // Synchronize name with dark theme
        }
      }
    });
    
    // Synchronize name with dark theme
    generateDarkTheme();
  },
  
  // Update palette name
  updatePaletteName: (paletteId: string, name: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    const operationalTheme = 'light'; // Always operate on light theme
    
    // If we're in dark theme, find the corresponding palette in light theme
    let targetPaletteId = paletteId;
    if (theme === 'dark') {
      const darkPalette = store.global.dark.palettes.find(p => p.id === paletteId);
      if (darkPalette) {
        const lightPalette = store.global.light.palettes.find(p => p.name === darkPalette.name);
        if (lightPalette) {
          targetPaletteId = lightPalette.id;
        }
      }
    }
    
    useTokensStore.setState({
      global: {
        ...store.global,
        [operationalTheme]: {
          ...store.global[operationalTheme],
          palettes: store.global[operationalTheme].palettes.map(palette => 
            palette.id === targetPaletteId 
              ? { ...palette, name } 
              : palette
          )
        }
      }
    });
    
    // Automatic dark theme update
    generateDarkTheme();
  },
  
  // Update shade name
  updateShadeName: (paletteId: string, shadeIndex: number, name: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    const operationalTheme = 'light'; // Always operate on light theme
    
    // If we're in dark theme, find the corresponding palette in light theme
    let targetPaletteId = paletteId;
    if (theme === 'dark') {
      const darkPalette = store.global.dark.palettes.find(p => p.id === paletteId);
      if (darkPalette) {
        const lightPalette = store.global.light.palettes.find(p => p.name === darkPalette.name);
        if (lightPalette) {
          targetPaletteId = lightPalette.id;
        }
      }
    }
    
    useTokensStore.setState({
      global: {
        ...store.global,
        [operationalTheme]: {
          ...store.global[operationalTheme],
          palettes: store.global[operationalTheme].palettes.map(palette => 
            palette.id === targetPaletteId 
              ? { 
                  ...palette, 
                  shades: palette.shades.map((shade, index) => 
                    index === shadeIndex 
                      ? { ...shade, name } 
                      : shade
                  )
                } 
              : palette
          )
        }
      }
    });
    
    // Automatic dark theme update
    generateDarkTheme();
  },
  
  // Update palette base color
  updatePaletteBaseColor: (paletteId: string, baseColor: string) => {
    const store = useTokensStore.getState();
    const { shadeCount } = store.global.light; // Count is same for both themes
    const isA11yMode = store.a11yMode; // Check if A11Y mode is enabled
    
    // 1. Find the light palette being modified (or its counterpart)
    let lightPaletteId = paletteId;
    let paletteName = "";
    
    const lightPalette = store.global.light.palettes.find(p => p.id === paletteId);
    if (lightPalette) {
      paletteName = lightPalette.name;
    } else {
      const darkPalette = store.global.dark.palettes.find(p => p.id === paletteId);
      if (darkPalette) {
        paletteName = darkPalette.name;
        const correspondingLightPalette = store.global.light.palettes.find(p => p.name === paletteName);
        if (correspondingLightPalette) {
          lightPaletteId = correspondingLightPalette.id;
        }
      }
    }
    
    // If palette name is still unknown, exit
    if (!paletteName) {
      console.error(`Palette not found for ID: ${paletteId}`);
      return;
    }
    
    // 2. Get existing shade names from the light palette to preserve them
    const currentLightPalette = store.global.light.palettes.find(p => p.id === lightPaletteId);
    const existingLightShades = currentLightPalette ? currentLightPalette.shades : [];
    
    // 3. Recalculate shades for the LIGHT theme based on the selected algorithm
    const newLightShades = regenerateLightShades(baseColor, shadeCount, isA11yMode, existingLightShades);
    
    // 4. Recalculate shades for the DARK theme using the same base color
    // Note: We use the *original* base color for dark theme calculation, not the potentially modified dark base color
    const currentDarkPalette = store.global.dark.palettes.find(p => p.name === paletteName);
    const existingDarkShades = currentDarkPalette ? currentDarkPalette.shades : [];
    const newDarkShades = generateDarkShades(baseColor, shadeCount, existingDarkShades);
    
    // 5. Update the state for BOTH themes
    useTokensStore.setState(prevState => ({
      global: {
        ...prevState.global,
        light: {
          ...prevState.global.light,
          palettes: prevState.global.light.palettes.map(palette => 
            palette.id === lightPaletteId
              ? { ...palette, baseColor, shades: newLightShades }
              : palette
          )
        },
        dark: {
          ...prevState.global.dark,
          palettes: prevState.global.dark.palettes.map(palette =>
            palette.name === paletteName // Match by name for dark theme
              ? { ...palette, 
                  // Update dark base color based on the new light base color if needed (optional)
                  baseColor: colord(baseColor).lighten(0.1).toHex(), 
                  shades: newDarkShades }
              : palette
          )
        }
      }
    }));
    
    // Automatic dark theme update
    generateDarkTheme();
  },
  
  // Delete palette
  deletePalette: (paletteId: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    const operationalTheme = 'light'; // Always operate on light theme
    
    let targetPaletteId = paletteId;
    let targetPaletteName = '';
    
    // If we're in dark theme, find the corresponding palette in light theme
    if (theme === 'dark') {
      const darkPalette = store.global.dark.palettes.find(p => p.id === paletteId);
      if (darkPalette) {
        targetPaletteName = darkPalette.name;
        const lightPalette = store.global.light.palettes.find(p => p.name === darkPalette.name);
        if (lightPalette) {
          targetPaletteId = lightPalette.id;
        }
      }
    } else {
      const lightPalette = store.global.light.palettes.find(p => p.id === paletteId);
      if (lightPalette) {
        targetPaletteName = lightPalette.name;
      }
    }
    
    // Delete from light theme
    useTokensStore.setState({
      global: {
        ...store.global,
        [operationalTheme]: {
          ...store.global[operationalTheme],
          palettes: store.global[operationalTheme].palettes.filter(p => p.id !== targetPaletteId)
        }
      }
    });
    
    // Automatic dark theme update
    generateDarkTheme();
  },
  
  // Add new palette
  addPalette: (name: string, baseColor: string, id?: string) => {
    const store = useTokensStore.getState();
    const operationalTheme = 'light'; // Always operate on light theme
    const { shadeCount } = store.global[operationalTheme];
    const isA11yMode = store.a11yMode; // Check if A11Y mode is enabled
    
    // Generate new palette
    const paletteId = id || generateId();
    
    // Generate shades using the appropriate algorithm
    const shades = regenerateLightShades(baseColor, shadeCount, isA11yMode);

    // Create new palette
    const newPalette: ColorPalette = {
      id: paletteId,
      name,
      baseColor,
      shades
    };
    
    // Add to store
    useTokensStore.setState(prevState => ({
      global: {
        ...prevState.global,
        [operationalTheme]: {
          ...prevState.global[operationalTheme],
          palettes: [...prevState.global[operationalTheme].palettes, newPalette]
        }
      }
    }));
    
    // Automatic dark theme update
    generateDarkTheme();
    
    return paletteId;
  },
  
  // Update shade count
  updateShadeCount: (newCount: number) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    const operationalTheme = 'light'; // Always operate on light theme
    const isA11yMode = store.a11yMode; // Check if A11Y mode is enabled
    
    // Ensure newCount is within valid range (5-15)
    const validCount = Math.max(5, Math.min(15, newCount));

    // Regenerate every palette at the new shade count.
    // A11Y branch historically resets shade names to defaults (no existingShades);
    // standard branch passes existing shades to preserve names.
    const updatedPalettes = store.global[operationalTheme].palettes.map(palette => ({
      ...palette,
      shades: regenerateLightShades(
        palette.baseColor,
        validCount,
        isA11yMode,
        isA11yMode ? undefined : palette.shades
      )
    }));

    useTokensStore.setState({
      global: {
        ...store.global,
        [operationalTheme]: {
          ...store.global[operationalTheme],
          shadeCount: validCount,
          palettes: updatedPalettes
        }
      }
    });
    
    // Automatic dark theme update
    generateDarkTheme();
  },

  // Remove a single shade column by index (positional delete).
  // Unlike updateShadeCount, this preserves every other shade's value/name —
  // the ramp becomes non-uniform, like a manual list. Light is source of truth;
  // dark is re-derived per-index by generateDarkTheme(). The index is valid in
  // either theme because shades share order across themes (palettes don't).
  removeShade: (index: number) => {
    const store = useTokensStore.getState();
    const operationalTheme = 'light'; // Always operate on light theme
    const light = store.global[operationalTheme];

    // Enforce minimum of 5 shades.
    if (light.shadeCount <= 5) return;
    if (index < 0 || index >= light.shadeCount) return;

    const updatedPalettes = light.palettes.map(palette => ({
      ...palette,
      shades: palette.shades.filter((_, i) => i !== index)
    }));

    useTokensStore.setState({
      global: {
        ...store.global,
        [operationalTheme]: {
          ...light,
          shadeCount: light.shadeCount - 1,
          palettes: updatedPalettes
        }
      }
    });

    // Automatic dark theme update
    generateDarkTheme();
  },

  // Append one shade at the end (positional add). Existing shades are untouched;
  // the new shade continues the ramp one step darker. Symmetric with removeShade.
  addShade: () => {
    const store = useTokensStore.getState();
    const operationalTheme = 'light'; // Always operate on light theme
    const light = store.global[operationalTheme];

    // Enforce maximum of 15 shades.
    if (light.shadeCount >= 15) return;

    // Next name in the standard sequence, based on the new (appended) index.
    // Mirrors the fallback shadeNames formula in GlobalTokens.
    const nextShadeName = (idx: number): string =>
      idx < 10
        ? ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'][idx]
        : `${(idx - 9) * 100 + 900}`;

    const updatedPalettes = light.palettes.map(palette => {
      const last = palette.shades[palette.shades.length - 1];
      const newShade: ColorShade = {
        name: nextShadeName(palette.shades.length),
        // Darker endpoint; .darken is a core colord method (no plugin needed)
        // and clamps at the lightness floor on its own.
        value: colord(last.value).darken(0.06).toHex(),
        isBase: false
      };
      return { ...palette, shades: [...palette.shades, newShade] };
    });

    useTokensStore.setState({
      global: {
        ...store.global,
        [operationalTheme]: {
          ...light,
          shadeCount: light.shadeCount + 1,
          palettes: updatedPalettes
        }
      }
    });

    // Automatic dark theme update
    generateDarkTheme();
  },

  updateShadeNames: (shadeNames: string[]) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    const operationalTheme = 'light'; // Always operate on light theme
    
    // Update shades for all palettes in light theme
    const updatedPalettes = store.global[operationalTheme].palettes.map(palette => ({
      ...palette,
      shades: palette.shades.map(shade =>
        shadeNames.includes(shade.name) ? { ...shade } : shade
      )
    }));
    
    // Update light theme
    useTokensStore.setState({
      global: {
        ...store.global,
        [operationalTheme]: {
          ...store.global[operationalTheme],
          palettes: updatedPalettes
        }
      }
    });
    
    // Automatic dark theme update
    generateDarkTheme();
  },
  
  // Recalculates palette layouts based on base colors
  recalculateShades: () => {
    const store = useTokensStore.getState();
    const { shadeCount } = store.global.light;
    const { a11yMode } = store;
    const lightTheme = store.global.light;
    
    // Regenerate shades for all palettes in light theme considering A11Y mode
    const updatedPalettes = lightTheme.palettes.map(palette => ({
      ...palette,
      shades: regenerateLightShades(palette.baseColor, shadeCount, a11yMode, palette.shades)
    }));
    
    // Update light theme
    useTokensStore.setState({
      global: {
        ...store.global,
        light: {
          ...lightTheme,
          palettes: updatedPalettes
        }
      }
    });
    
    // Update dark theme based on light theme
    generateDarkTheme();
  },

  // Toggle manual editing mode (gates per-shade editing + lock badges in UI)
  toggleManualMode: () => {
    const store = useTokensStore.getState();
    useTokensStore.setState({ manualMode: !store.manualMode });
  },

  // Manual mode: set a shade's color and lock it (acts as interpolation anchor).
  // Light theme is authoritative → edit light, regenerate dark.
  // Dark theme keeps its own locks → edit dark directly, no dark regeneration.
  setShadeColor: (paletteId: string, shadeIndex: number, color: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    const { shadeCount } = store.global.light;
    const isA11yMode = store.a11yMode;

    if (theme === 'dark') {
      // Pin the color directly in the dark palette, then re-interpolate around it.
      useTokensStore.setState({
        global: {
          ...store.global,
          dark: {
            ...store.global.dark,
            palettes: store.global.dark.palettes.map(palette => {
              if (palette.id !== paletteId) return palette;
              const updated = palette.shades.map((shade, index) =>
                index === shadeIndex
                  ? { ...shade, value: color, locked: true }
                  : shade
              );
              return { ...palette, shades: applyLockedShades(updated, updated) };
            })
          }
        }
      });
      return;
    }

    // Light theme: map by id, pin + lock, regenerate the ramp, then dark.
    const targetPalette = store.global.light.palettes.find(p => p.id === paletteId);
    if (!targetPalette) {
      console.error(`Palette not found for ID: ${paletteId}`);
      return;
    }
    const lockedShades = targetPalette.shades.map((shade, index) =>
      index === shadeIndex ? { ...shade, value: color, locked: true } : shade
    );
    const newShades = regenerateLightShades(targetPalette.baseColor, shadeCount, isA11yMode, lockedShades);

    useTokensStore.setState({
      global: {
        ...store.global,
        light: {
          ...store.global.light,
          palettes: store.global.light.palettes.map(palette =>
            palette.id === paletteId ? { ...palette, shades: newShades } : palette
          )
        }
      }
    });

    generateDarkTheme();
  },

  // Manual mode: toggle a shade's lock. Locking pins the current color;
  // unlocking returns the shade to its algorithmic value and re-flows the segment.
  toggleShadeLock: (paletteId: string, shadeIndex: number) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    const { shadeCount } = store.global.light;
    const isA11yMode = store.a11yMode;

    if (theme === 'dark') {
      const palette = store.global.dark.palettes.find(p => p.id === paletteId);
      if (!palette) return;
      const willUnlock = palette.shades[shadeIndex]?.locked === true;
      const toggled = palette.shades.map((shade, index) =>
        index === shadeIndex ? { ...shade, locked: !shade.locked } : shade
      );

      // Write the toggled lock state into the dark palette first.
      useTokensStore.setState({
        global: {
          ...store.global,
          dark: {
            ...store.global.dark,
            palettes: store.global.dark.palettes.map(p =>
              p.id === paletteId ? { ...p, shades: toggled } : p
            )
          }
        }
      });

      if (willUnlock) {
        // Revert the shade to algorithmic: regenerate dark from light, which
        // re-derives unlocked dark shades and preserves the remaining dark locks.
        generateDarkTheme();
      } else {
        // Newly locked: re-anchor and re-interpolate around it.
        useTokensStore.setState(prev => ({
          global: {
            ...prev.global,
            dark: {
              ...prev.global.dark,
              palettes: prev.global.dark.palettes.map(p =>
                p.id === paletteId ? { ...p, shades: applyLockedShades(p.shades, p.shades) } : p
              )
            }
          }
        }));
      }
      return;
    }

    // Light theme: toggle, regenerate (unlocked shade reverts), then dark.
    const palette = store.global.light.palettes.find(p => p.id === paletteId);
    if (!palette) return;
    const toggled = palette.shades.map((shade, index) =>
      index === shadeIndex ? { ...shade, locked: !shade.locked } : shade
    );
    const newShades = regenerateLightShades(palette.baseColor, shadeCount, isA11yMode, toggled);

    useTokensStore.setState({
      global: {
        ...store.global,
        light: {
          ...store.global.light,
          palettes: store.global.light.palettes.map(p =>
            p.id === paletteId ? { ...p, shades: newShades } : p
          )
        }
      }
    });

    generateDarkTheme();
  },

  // Manual mode: reset a whole palette row to its default (algorithmic) ramp by
  // clearing every lock in the ACTIVE theme. Locks are per-theme, so the other
  // theme's locks are untouched.
  resetPaletteLocks: (paletteId: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    const { shadeCount } = store.global.light;
    const isA11yMode = store.a11yMode;

    if (theme === 'dark') {
      const palette = store.global.dark.palettes.find(p => p.id === paletteId);
      if (!palette) return;
      const cleared = palette.shades.map(shade => ({ ...shade, locked: false }));
      useTokensStore.setState({
        global: {
          ...store.global,
          dark: {
            ...store.global.dark,
            palettes: store.global.dark.palettes.map(p =>
              p.id === paletteId ? { ...p, shades: cleared } : p
            )
          }
        }
      });
      // Re-derive this palette's dark shades from light; other dark locks survive.
      generateDarkTheme();
      return;
    }

    // Light: drop all locks, regenerate a purely algorithmic ramp, then dark.
    const palette = store.global.light.palettes.find(p => p.id === paletteId);
    if (!palette) return;
    const cleared = palette.shades.map(shade => ({ ...shade, locked: false }));
    const newShades = regenerateLightShades(palette.baseColor, shadeCount, isA11yMode, cleared);

    useTokensStore.setState({
      global: {
        ...store.global,
        light: {
          ...store.global.light,
          palettes: store.global.light.palettes.map(p =>
            p.id === paletteId ? { ...p, shades: newShades } : p
          )
        }
      }
    });

    generateDarkTheme();
  }
};

// Helper function to update semantic tokens that reference a particular global palette
function updateRelatedSemanticTokens(paletteId: string) {
  // This is a placeholder for the future implementation
  console.log(`Updating semantic tokens that reference palette ${paletteId}`);
}

// Actions for Semantic Tokens
export const semanticTokenActions = {
  // Add semantic category
  addCategory: () => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    
    const newCategory: SemanticCategory = {
      id: generateId(),
      name: 'New Category',
      tokens: []
    };
    
    useTokensStore.setState({
      semantic: {
        ...store.semantic,
        [theme]: {
          ...store.semantic[theme],
          categories: [...store.semantic[theme].categories, newCategory]
        }
      }
    });
    
    return newCategory.id;
  },
  
  // Update category name
  updateCategoryName: (categoryId: string, name: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    
    useTokensStore.setState({
      semantic: {
        ...store.semantic,
        [theme]: {
          ...store.semantic[theme],
          categories: store.semantic[theme].categories.map(category => 
            category.id === categoryId 
              ? { ...category, name } 
              : category
          )
        }
      }
    });
  },
  
  // Delete category
  deleteCategory: (categoryId: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    
    useTokensStore.setState({
      semantic: {
        ...store.semantic,
        [theme]: {
          ...store.semantic[theme],
          categories: store.semantic[theme].categories.filter(category => category.id !== categoryId)
        }
      }
    });
  },

  // Add or update token
  updateToken: (categoryId: string, token: any) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    
    // Find the category
    const categories = [...store.semantic[theme].categories];
    const categoryIndex = categories.findIndex(c => c.id === categoryId);
    
    if (categoryIndex !== -1) {
      const category = { ...categories[categoryIndex] };
      const tokens = [...category.tokens];
      const tokenIndex = tokens.findIndex(t => t.id === token.id);
      
      if (tokenIndex !== -1) {
        // Update existing token
        tokens[tokenIndex] = token;
      } else {
        // Add new token
        tokens.push(token);
      }
      
      category.tokens = tokens;
      categories[categoryIndex] = category;
      
      useTokensStore.setState({
        semantic: {
          ...store.semantic,
          [theme]: {
            ...store.semantic[theme],
            categories
          }
        }
      });

      return token.id;
    }
    
    return null;
  },

  // Add a new token
  addToken: (categoryId: string, name: string, value: string, description: string = '') => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    
    const newToken = {
      id: generateId(),
      name,
      value,
      description
    };
    
    return semanticTokenActions.updateToken(categoryId, newToken);
  },

  // Delete token
  deleteToken: (categoryId: string, tokenId: string) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    
    // Find the category
    const categories = [...store.semantic[theme].categories];
    const categoryIndex = categories.findIndex(c => c.id === categoryId);
    
    if (categoryIndex !== -1) {
      const category = { ...categories[categoryIndex] };
      category.tokens = category.tokens.filter(t => t.id !== tokenId);
      categories[categoryIndex] = category;
      
      useTokensStore.setState({
        semantic: {
          ...store.semantic,
          [theme]: {
            ...store.semantic[theme],
            categories
          }
        }
      });
    }
  },

  // Update all semantic tokens (useful for bulk operations)
  updateSemanticTokens: (semanticTokens: any) => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    
    useTokensStore.setState({
      semantic: {
        ...store.semantic,
        [theme]: semanticTokens[theme]
      }
    });
  }
};

// Actions for Component Tokens
export const componentTokenActions = {
  // Add component
  addComponent: () => {
    const store = useTokensStore.getState();
    const theme = store.activeTheme;
    
    const newComponent: Component = {
      id: generateId(),
      name: 'New Component',
      states: [
        {
          id: generateId(),
          name: 'Default',
          tokens: []
        }
      ]
    };
    
    useTokensStore.setState({
      component: {
        ...store.component,
        [theme]: {
          ...store.component[theme],
          components: [...store.component[theme].components, newComponent]
        }
      }
    });
    
    return newComponent.id;
  }
};

const hexToRgb = (hex: string): { r: number; g: number; b: number; a: number } => {
  const hex6 = hex.replace('#', '');
  
  const r = parseInt(hex6.substring(0, 2), 16) / 255;
  const g = parseInt(hex6.substring(2, 4), 16) / 255;
  const b = parseInt(hex6.substring(4, 6), 16) / 255;
  
  return { r, g, b, a: 1 };
};

// Actions for exporting/importing tokens
export const exportActions = {
  // Export tokens to JSON
  exportToJson: () => {
    const store = useTokensStore.getState();
    
    const exportData = {
      global: {
        ...store.global,
        palette_mode: store.a11yMode ? "a11y" : "base"
      },
      semantic: store.semantic,
      component: store.component,
    };
    
    return JSON.stringify(exportData, null, 2);
  },
  
  // Import tokens from JSON
  importFromJson: (jsonData: string) => {
    try {
      const importData = JSON.parse(jsonData);
      
      // Validate the data structure
      if (!importData.global || !importData.semantic || !importData.component) {
        throw new Error('Invalid token data structure');
      }
      
      // Check for palette_mode in the global object
      const palette_mode = importData.global.palette_mode;
      const a11yMode = palette_mode === "a11y";
      
      // Remove palette_mode from global as it's not part of the actual data structure
      if (importData.global.palette_mode) {
        delete importData.global.palette_mode;
      }
      
      // Update the store with A11Y mode first if it differs from current
      if (a11yMode !== useTokensStore.getState().a11yMode) {
        useTokensStore.setState({
          a11yMode: a11yMode
        });
        
        // Regenerate all palettes according to the imported A11Y mode
        const store = useTokensStore.getState();
        const { global } = store;
        const operationalTheme = 'light';
        const { shadeCount } = global[operationalTheme];
        
        // Update each palette with the appropriate algorithm
        const updatedPalettes = global[operationalTheme].palettes.map(palette => ({
          ...palette,
          shades: regenerateLightShades(palette.baseColor, shadeCount, a11yMode, palette.shades)
        }));
        
        // Update all palettes at once
        useTokensStore.setState({
          global: {
            ...global,
            [operationalTheme]: {
              ...global[operationalTheme],
              palettes: updatedPalettes
            }
          }
        });
        
        // Generate dark theme based on updated light theme
        generateDarkTheme();
      }
      
      // Update the store with token data
      useTokensStore.setState({
        global: importData.global,
        semantic: importData.semantic,
        component: importData.component
      });
      
      return true;
    } catch (error) {
      console.error('Error importing tokens:', error);
      return false;
    }
  },
  
  // Export to Figma
  exportToFigma: (options?: { 
    collections?: Record<string, { light: boolean; dark: boolean }> | Record<string, boolean>;
    format?: 'figma' | 'tokenStudio';
    mode?: 'apply' | 'download';
  }) => {
    const store = useTokensStore.getState();
    
    // Преобразуем старый формат collections в новый, если нужно
    let normalizedCollections: Record<string, { light: boolean; dark: boolean }> = {};
    
    if (options?.collections) {
      // Проверяем формат collections
      const isNewFormat = Object.values(options.collections).some(value => 
        typeof value === 'object' && (value as any).light !== undefined
      );
      
      if (isNewFormat) {
        // Новый формат уже в правильной структуре
        normalizedCollections = options.collections as Record<string, { light: boolean; dark: boolean }>;
      } else {
        // Конвертируем старый формат в новый
        // Преобразуем старые ключи в новые
        const keyMapping: Record<string, string> = {
          'globalColors': 'globalColors',
          'semanticTokens': 'semantic',
          'componentTokens': 'component'
        };
        
        Object.entries(options.collections).forEach(([key, value]) => {
          const newKey = keyMapping[key] || key;
          normalizedCollections[newKey] = { 
            light: !!value, 
            dark: !!value 
          };
        });
      }
    } else {
      // Значения по умолчанию
      normalizedCollections = { 
        globalColors: { light: true, dark: true },
        semantic: { light: true, dark: true },
        component: { light: true, dark: true }
      };
    }
    
    const format = options?.format || 'figma';
    const mode = options?.mode || 'apply';
    
    // Результирующий объект для экспорта
    let exportData: Record<string, any> = {};
    
    // Конвертируем Global Colors в Figma Variables формат
    if (normalizedCollections.globalColors && (normalizedCollections.globalColors.light || normalizedCollections.globalColors.dark)) {
      // Выбираем формат в зависимости от опции
      if (format === 'figma') {
        // Добавляем Global Colors в результат в формате Figma Variables
        const globalData = convertGlobalToFigma(store.global, normalizedCollections.globalColors);
        Object.assign(exportData, globalData);

        // Обработка Semantic Tokens - выполняем после Global, чтобы иметь доступ к ID глобальных переменных
        if (normalizedCollections.semantic && (normalizedCollections.semantic.light || normalizedCollections.semantic.dark)) {
          // Добавляем семантические токены с алиасами на глобальные
          const semanticData = convertSemanticToFigma(store.semantic, normalizedCollections.semantic, globalData);
          Object.assign(exportData, semanticData);
        }
      } else if (format === 'tokenStudio') {
        // Добавляем Global Colors в результат в формате Token Studio
        exportData = convertGlobalToTS(store.global, normalizedCollections.globalColors);
        
        // Обработка Semantic Tokens для Token Studio
        if (normalizedCollections.semantic && (normalizedCollections.semantic.light || normalizedCollections.semantic.dark)) {
          // Для формата Token Studio
          if (typeof exportData === 'object') {
            const semanticData = convertSemanticToTS(store.semantic, normalizedCollections.semantic);
            exportData = {
              ...exportData,
              ...(semanticData as Record<string, any>)
            };
          }
        }
      }
    } else {
      // If Global Colors are not selected, but Semantic are
      if (normalizedCollections.semantic && (normalizedCollections.semantic.light || normalizedCollections.semantic.dark)) {
        console.warn('Exporting semantic tokens without globals may result in incorrect references in Figma');
        
        if (format === 'figma') {
          // Add semantic tokens in Figma Variables format
          const semanticData = convertSemanticToFigma(store.semantic, normalizedCollections.semantic);
          Object.assign(exportData, semanticData);
        } else if (format === 'tokenStudio') {
          // For Token Studio format
          if (typeof exportData === 'object') {
            const semanticData = convertSemanticToTS(store.semantic, normalizedCollections.semantic);
            exportData = {
              ...exportData,
              ...(semanticData as Record<string, any>)
            };
          } else {
            exportData = convertSemanticToTS(store.semantic, normalizedCollections.semantic);
          }
        }
      }
    }
    
    // Обработка Component Tokens
    if (normalizedCollections.component && (normalizedCollections.component.light || normalizedCollections.component.dark)) {
      // TODO: Реализовать экспорт для Component Tokens
      // Логика будет аналогична Global Colors, но для компонентных токенов
    }
    
    // Определяем имя файла в зависимости от формата
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    let filename = format === 'figma' 
      ? `figma-native-variables-${dateStr}.json` 
      : `token-studio-${dateStr}.json`; // Добавляем дату к имени файла Token Studio
    
    // Если выбран режим применения напрямую к Figma
    if (mode === 'apply') {
      // Отправляем сообщение в плагин
      parent.postMessage({ 
        pluginMessage: { 
          type: 'EXPORT_TO_FIGMA',
          variables: exportData,
          format: format
        } 
      }, '*');
    }
    
    // Если выбран ТОЛЬКО режим скачивания файла
    if (mode === 'download') {
      // Создаем скачиваемый JSON файл
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      
      // Очищаем ресурсы
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
    }
  },
  
  // Adding Token Studio collections
  addTokenStudioCollection: (collectionKey: string, tokens: Record<string, any>[]) => {
    // Code for the collection
  }
};

/**
 * Создаёт семантические токены в соответствии с предоставленной структурой
 */
export const createSemanticTokens = (theme: ThemeMode = 'light') => {
  const store = useTokensStore.getState();
  
  // Очищаем старые категории
  const emptyCategories: SemanticCategory[] = [];
  
  // Подготавливаем новые категории и токены
  const actionCategory: SemanticCategory = {
    id: generateId(),
    name: 'Action',
    tokens: [
      {
        id: generateId(),
        name: 'primary',
        value: '{global.primary.500}',
        description: 'Main blue',
        reference: 'global.primary.500'
      },
      {
        id: generateId(),
        name: 'secondary',
        value: '{global.secondary.500}',
        description: 'Purple',
        reference: 'global.secondary.500'
      },
      {
        id: generateId(),
        name: 'tertiary',
        value: '{global.neutral.500}',
        description: 'Medium gray',
        reference: 'global.neutral.500'
      },
      {
        id: generateId(),
        name: 'danger',
        value: '{global.negative.500}',
        description: 'Red',
        reference: 'global.negative.500'
      },
      {
        id: generateId(),
        name: 'disabled',
        value: '{global.neutral.200}',
        description: 'Light gray',
        reference: 'global.neutral.200'
      },
      {
        id: generateId(),
        name: 'primaryHover',
        value: '{global.primary.600}',
        description: 'For hover (darker than main)',
        reference: 'global.primary.600'
      },
      {
        id: generateId(),
        name: 'primaryActive',
        value: '{global.primary.700}',
        description: 'For active state (even darker)',
        reference: 'global.primary.700'
      },
      {
        id: generateId(),
        name: 'secondaryHover',
        value: '{global.secondary.600}',
        description: 'Hover for secondary actions',
        reference: 'global.secondary.600'
      },
      {
        id: generateId(),
        name: 'secondaryActive',
        value: '{global.secondary.700}',
        description: 'Active for secondary actions',
        reference: 'global.secondary.700'
      },
      {
        id: generateId(),
        name: 'dangerHover',
        value: '{global.negative.600}',
        description: 'Hover for danger actions',
        reference: 'global.negative.600'
      },
      {
        id: generateId(),
        name: 'dangerActive',
        value: '{global.negative.700}',
        description: 'Active for danger actions',
        reference: 'global.negative.700'
      },
      {
        id: generateId(),
        name: 'ghost',
        value: 'transparent',
        description: 'For ghost buttons without background'
      }
    ]
  };
  
  const textCategory: SemanticCategory = {
    id: generateId(),
    name: 'Text',
    tokens: [
      {
        id: generateId(),
        name: 'primary',
        value: '{global.neutral.900}',
        description: 'Almost black',
        reference: 'global.neutral.900'
      },
      {
        id: generateId(),
        name: 'secondary',
        value: '{global.neutral.700}',
        description: 'Dark gray',
        reference: 'global.neutral.700'
      },
      {
        id: generateId(),
        name: 'tertiary',
        value: '{global.neutral.500}',
        description: 'Medium gray',
        reference: 'global.neutral.500'
      },
      {
        id: generateId(),
        name: 'onLight',
        value: '{global.neutral.900}',
        description: 'Text on light background',
        reference: 'global.neutral.900'
      },
      {
        id: generateId(),
        name: 'onDark',
        value: '{global.white}',
        description: 'White text on dark background',
        reference: 'global.white'
      },
      {
        id: generateId(),
        name: 'disabled',
        value: '{global.neutral.400}',
        description: 'Gray (for inactive elements)',
        reference: 'global.neutral.400'
      },
      {
        id: generateId(),
        name: 'link',
        value: '{global.primary.500}',
        description: 'For links',
        reference: 'global.primary.500'
      },
      {
        id: generateId(),
        name: 'linkHover',
        value: '{global.primary.600}',
        description: 'For link hover',
        reference: 'global.primary.600'
      },
      {
        id: generateId(),
        name: 'linkVisited',
        value: '{global.secondary.500}',
        description: 'For visited links',
        reference: 'global.secondary.500'
      },
      {
        id: generateId(),
        name: 'error',
        value: '{global.negative.700}',
        description: 'Error text',
        reference: 'global.negative.700'
      },
      {
        id: generateId(),
        name: 'success',
        value: '{global.positive.700}',
        description: 'Success text',
        reference: 'global.positive.700'
      },
      {
        id: generateId(),
        name: 'inverse',
        value: '{global.white}',
        description: 'Inverse text',
        reference: 'global.white'
      }
    ]
  };
  
  const backgroundCategory: SemanticCategory = {
    id: generateId(),
    name: 'Background',
    tokens: [
      {
        id: generateId(),
        name: 'primary',
        value: '{global.white}',
        description: 'White background',
        reference: 'global.white'
      },
      {
        id: generateId(),
        name: 'secondary',
        value: '{global.neutral.50}',
        description: 'Very light gray',
        reference: 'global.neutral.50'
      },
      {
        id: generateId(),
        name: 'tertiary',
        value: '{global.neutral.100}',
        description: 'Light gray',
        reference: 'global.neutral.100'
      },
      {
        id: generateId(),
        name: 'inverse',
        value: '{global.neutral.900}',
        description: 'Inverse background',
        reference: 'global.neutral.900'
      },
      {
        id: generateId(),
        name: 'selected',
        value: '{global.primary.50}',
        description: 'Selected element background',
        reference: 'global.primary.50'
      }
    ]
  };
  
  const borderCategory: SemanticCategory = {
    id: generateId(),
    name: 'Border',
    tokens: [
      {
        id: generateId(),
        name: 'default',
        value: '{global.neutral.200}',
        description: 'Light gray',
        reference: 'global.neutral.200'
      },
      {
        id: generateId(),
        name: 'focus',
        value: '{global.primary.400}',
        description: 'Medium blue',
        reference: 'global.primary.400'
      },
      {
        id: generateId(),
        name: 'error',
        value: '{global.negative.500}',
        description: 'Red',
        reference: 'global.negative.500'
      },
      {
        id: generateId(),
        name: 'hover',
        value: '{global.primary.300}',
        description: 'Border on hover',
        reference: 'global.primary.300'
      },
      {
        id: generateId(),
        name: 'active',
        value: '{global.primary.400}',
        description: 'Border on press',
        reference: 'global.primary.400'
      },
      {
        id: generateId(),
        name: 'success',
        value: '{global.positive.400}',
        description: 'Border for success states',
        reference: 'global.positive.400'
      },
      {
        id: generateId(),
        name: 'warning',
        value: '{global.attention.400}',
        description: 'Border for warnings',
        reference: 'global.attention.400'
      },
      {
        id: generateId(),
        name: 'info',
        value: '{global.info.400}',
        description: 'Border for informational elements',
        reference: 'global.info.400'
      },
      {
        id: generateId(),
        name: 'strong',
        value: '{global.neutral.400}',
        description: 'Highlighted border',
        reference: 'global.neutral.400'
      },
      {
        id: generateId(),
        name: 'subtle',
        value: '{global.neutral.100}',
        description: 'Subtle border',
        reference: 'global.neutral.100'
      }
    ]
  };
  
  const surfaceCategory: SemanticCategory = {
    id: generateId(),
    name: 'Surface',
    tokens: [
      {
        id: generateId(),
        name: 'primary',
        value: '{global.white}',
        description: 'White background',
        reference: 'global.white'
      },
      {
        id: generateId(),
        name: 'secondary',
        value: '{global.neutral.50}',
        description: 'Very light gray',
        reference: 'global.neutral.50'
      },
      {
        id: generateId(),
        name: 'tertiary',
        value: '{global.neutral.100}',
        description: 'Light gray',
        reference: 'global.neutral.100'
      },
      {
        id: generateId(),
        name: 'elevated',
        value: '{global.white}',
        description: 'White (with shadow in component tokens)',
        reference: 'global.white'
      },
      {
        id: generateId(),
        name: 'inverse',
        value: '{global.neutral.900}',
        description: 'Almost black',
        reference: 'global.neutral.900'
      },
      {
        id: generateId(),
        name: 'selected',
        value: '{global.primary.50}',
        description: 'Background for selected elements',
        reference: 'global.primary.50'
      },
      {
        id: generateId(),
        name: 'hover',
        value: '{global.neutral.50}',
        description: 'Background on hover',
        reference: 'global.neutral.50'
      },
      {
        id: generateId(),
        name: 'active',
        value: '{global.neutral.100}',
        description: 'Background on press',
        reference: 'global.neutral.100'
      },
      {
        id: generateId(),
        name: 'success',
        value: '{global.positive.50}',
        description: 'Background for success states',
        reference: 'global.positive.50'
      },
      {
        id: generateId(),
        name: 'error',
        value: '{global.negative.50}',
        description: 'Background for errors',
        reference: 'global.negative.50'
      },
      {
        id: generateId(),
        name: 'warning',
        value: '{global.attention.50}',
        description: 'Background for warnings',
        reference: 'global.attention.50'
      },
      {
        id: generateId(),
        name: 'info',
        value: '{global.info.50}',
        description: 'Background for informational elements',
        reference: 'global.info.50'
      }
    ]
  };
  
  const stateCategory: SemanticCategory = {
    id: generateId(),
    name: 'State',
    tokens: [
      {
        id: generateId(),
        name: 'success.bg',
        value: '{global.positive.50}',
        description: 'Very light green',
        reference: 'global.positive.50'
      },
      {
        id: generateId(),
        name: 'success.text',
        value: '{global.positive.700}',
        description: 'Dark green',
        reference: 'global.positive.700'
      },
      {
        id: generateId(),
        name: 'success.border',
        value: '{global.positive.300}',
        description: 'Light green',
        reference: 'global.positive.300'
      },
      {
        id: generateId(),
        name: 'success.icon',
        value: '{global.positive.500}',
        description: 'Medium green',
        reference: 'global.positive.500'
      },
      {
        id: generateId(),
        name: 'error.bg',
        value: '{global.negative.50}',
        description: 'Very light red',
        reference: 'global.negative.50'
      },
      {
        id: generateId(),
        name: 'error.text',
        value: '{global.negative.700}',
        description: 'Dark red',
        reference: 'global.negative.700'
      },
      {
        id: generateId(),
        name: 'error.border',
        value: '{global.negative.300}',
        description: 'Light red',
        reference: 'global.negative.300'
      },
      {
        id: generateId(),
        name: 'error.icon',
        value: '{global.negative.500}',
        description: 'Medium red',
        reference: 'global.negative.500'
      },
      {
        id: generateId(),
        name: 'warning.bg',
        value: '{global.attention.50}',
        description: 'Very light orange',
        reference: 'global.attention.50'
      },
      {
        id: generateId(),
        name: 'warning.text',
        value: '{global.attention.700}',
        description: 'Dark orange',
        reference: 'global.attention.700'
      },
      {
        id: generateId(),
        name: 'warning.border',
        value: '{global.attention.300}',
        description: 'Light orange',
        reference: 'global.attention.300'
      },
      {
        id: generateId(),
        name: 'warning.icon',
        value: '{global.attention.500}',
        description: 'Medium orange',
        reference: 'global.attention.500'
      },
      {
        id: generateId(),
        name: 'info.bg',
        value: '{global.info.50}',
        description: 'Very light blue',
        reference: 'global.info.50'
      },
      {
        id: generateId(),
        name: 'info.text',
        value: '{global.info.700}',
        description: 'Dark blue',
        reference: 'global.info.700'
      },
      {
        id: generateId(),
        name: 'info.border',
        value: '{global.info.300}',
        description: 'Light blue',
        reference: 'global.info.300'
      },
      {
        id: generateId(),
        name: 'info.icon',
        value: '{global.info.500}',
        description: 'Medium blue',
        reference: 'global.info.500'
      },
      {
        id: generateId(),
        name: 'highlight.bg',
        value: '{global.highlight.50}',
        description: 'Very light yellow',
        reference: 'global.highlight.50'
      },
      {
        id: generateId(),
        name: 'highlight.text',
        value: '{global.highlight.800}',
        description: 'Dark yellow',
        reference: 'global.highlight.800'
      },
      {
        id: generateId(),
        name: 'highlight.border',
        value: '{global.highlight.200}',
        description: 'Light yellow',
        reference: 'global.highlight.200'
      }
    ]
  };
  
  const focusCategory: SemanticCategory = {
    id: generateId(),
    name: 'Focus',
    tokens: [
      {
        id: generateId(),
        name: 'ring',
        value: '{global.primary.300}',
        description: 'Light blue',
        reference: 'global.primary.300'
      },
      {
        id: generateId(),
        name: 'outline',
        value: '{global.primary.200}',
        description: 'Very light blue',
        reference: 'global.primary.200'
      },
      {
        id: generateId(),
        name: 'width',
        value: '2px',
        description: 'Border width of focus'
      },
      {
        id: generateId(),
        name: 'offset',
        value: '2px',
        description: 'Border offset of focus'
      }
    ]
  };
  
  const utilityCategory: SemanticCategory = {
    id: generateId(),
    name: 'Utility',
    tokens: [
      {
        id: generateId(),
        name: 'overlay',
        value: 'rgba(0, 0, 0, 0.5)',
        description: 'Semi-transparent black'
      },
      {
        id: generateId(),
        name: 'divider',
        value: '{global.neutral.200}',
        description: 'Light gray',
        reference: 'global.neutral.200'
      },
      {
        id: generateId(),
        name: 'skeleton',
        value: '{global.neutral.100}',
        description: 'Light gray',
        reference: 'global.neutral.100'
      },
      {
        id: generateId(),
        name: 'skeletonHighlight',
        value: '{global.neutral.50}',
        description: 'Very light gray',
        reference: 'global.neutral.50'
      },
      {
        id: generateId(),
        name: 'backdrop',
        value: 'rgba(0, 0, 0, 0.3)',
        description: 'Background under modals'
      },
      {
        id: generateId(),
        name: 'shadow',
        value: 'rgba(0, 0, 0, 0.1)',
        description: 'For creating shadows'
      },
      {
        id: generateId(),
        name: 'focus',
        value: 'rgba(59, 130, 246, 0.5)',
        description: 'Semi-transparent focus'
      },
      {
        id: generateId(),
        name: 'highlight',
        value: '{global.highlight.100}',
        description: 'For highlighting current elements',
        reference: 'global.highlight.100'
      },
      {
        id: generateId(),
        name: 'placeholder',
        value: '{global.neutral.300}',
        description: 'For placeholder text',
        reference: 'global.neutral.300'
      }
    ]
  };
  
  const interactionCategory: SemanticCategory = {
    id: generateId(),
    name: 'Interaction',
    tokens: [
      {
        id: generateId(),
        name: 'hover',
        value: '{global.neutral.50}',
        description: 'General hover effect',
        reference: 'global.neutral.50'
      },
      {
        id: generateId(),
        name: 'active',
        value: '{global.neutral.100}',
        description: 'General active effect',
        reference: 'global.neutral.100'
      },
      {
        id: generateId(),
        name: 'selected',
        value: '{global.primary.100}',
        description: 'Selected state',
        reference: 'global.primary.100'
      },
      {
        id: generateId(),
        name: 'selectedText',
        value: '{global.primary.800}',
        description: 'Text of selected element',
        reference: 'global.primary.800'
      }
    ]
  };
  
  const feedbackCategory: SemanticCategory = {
    id: generateId(),
    name: 'Feedback',
    tokens: [
      {
        id: generateId(),
        name: 'progress',
        value: '{global.primary.500}',
        description: 'Progress bars, loading',
        reference: 'global.primary.500'
      },
      {
        id: generateId(),
        name: 'progressTrack',
        value: '{global.neutral.100}',
        description: 'Progress bar track',
        reference: 'global.neutral.100'
      },
      {
        id: generateId(),
        name: 'loading',
        value: '{global.neutral.400}',
        description: 'For loading indicators',
        reference: 'global.neutral.400'
      },
      {
        id: generateId(),
        name: 'rating',
        value: '{global.highlight.300}',
        description: 'For ratings, stars',
        reference: 'global.highlight.300'
      }
    ]
  };
  
  // Объединяем все категории в один массив
  const categories = [
    actionCategory,
    textCategory,
    backgroundCategory,
    borderCategory,
    surfaceCategory,
    stateCategory,
    focusCategory,
    utilityCategory,
    interactionCategory,
    feedbackCategory
  ];
  
  // Обновляем семантические токены в хранилище для выбранной темы
  useTokensStore.setState({
    semantic: {
      ...store.semantic,
      [theme]: {
        name: 'Semantic Tokens',
        categories: categories
      }
    }
  });
  
  // Для удобства возвращаем созданные категории
  return categories;
};

/**
 * Инициализирует все семантические токены в обеих темах
 */
export const initializeSemanticTokens = () => {
  // Создаем токены для светлой темы
  createSemanticTokens('light');
  
  // Создаем токены для темной темы
  createSemanticTokens('dark');
  
  console.log('Semantic tokens initialized for both themes');
}; 