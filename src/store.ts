import { create } from 'zustand';
import { ThemeMode, ColorPalette, ColorShade, GlobalTokens, SemanticTokens, TokenStoreActions } from './types';
import { colord, extend } from 'colord';
import mixPlugin from 'colord/plugins/mix';
import namesPlugin from 'colord/plugins/names';
import { generateColorShades, generateA11yColorShades, validateAndCorrectColor } from './utils/colorShadeGenerator';
import { persist } from 'zustand/middleware';
import { generateDarkTheme } from './utils/darkThemeGenerator';
import { applyLockedShades } from './utils/shadeLocks';

// Initialize colord plugins
extend([mixPlugin, namesPlugin]);

// Helper function to generate an ID
export const generateId = (): string => {
  return Math.random().toString(36).substring(2, 9);
};

// Default shade names
const defaultShadeNames = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'];

// Generate shades for a color, preserving existing shade names if provided
export const generateShades = (
  baseColor: string, 
  count: number = 10, 
  existingShades: ColorShade[] = []
): ColorShade[] => {
  // Check and correct the base color if needed
  const { color: correctedBaseColor, corrected } = validateAndCorrectColor(baseColor);
  
  // Generate shades using the new algorithm
  const { colors, baseColorIndex, baseColorClamped } = generateColorShades(
    correctedBaseColor, 
    count,
    {
      clampBaseColor: true,
      preserveBaseHue: true,
      maintainContrast: true,
      saturationPattern: 'gradual'
    }
  );
  
  // Create an array of shades, preserving existing names
  const shades: ColorShade[] = [];
  
  for (let i = 0; i < count; i++) {
    // Determine shade name from existing ones or use default
    let shadeName = '';
    if (i < existingShades.length) {
      shadeName = existingShades[i].name;
    } else if (i < defaultShadeNames.length) {
      shadeName = defaultShadeNames[i];
    } else {
      // For shades greater than 900 (when i >= 10), define name by formula
      shadeName = `${1000 + (i - 10) * 100}`;
    }
    
    // Add shade to result
    shades.push({
      name: shadeName,
      value: colors[i],
      isBase: i === baseColorIndex // Mark the base color
    });
  }
  
  return shades;
};

// Generate dark theme shades from light theme
export const generateDarkShades = (
  baseColor: string,
  count: number = 10,
  existingShades: ColorShade[] = []
): ColorShade[] => {
  const shades: ColorShade[] = [];
  const color = colord(baseColor);
  const colorHsl = color.toHsl();
  
  // Adjust base color for dark theme (usually brighter)
  const darkBaseColor = colord({
    h: colorHsl.h,
    s: Math.min(colorHsl.s + 5, 100), // Slightly more saturated
    l: Math.min(colorHsl.l + 10, 90)  // Brighter
  }).toHex();
  
  // Find the base position (usually around 500)
  const basePosition = Math.floor(count * 0.5);
  
  // Set values for extreme shades in dark theme
  const darkestBlackAmount = 0.8;  // 80% black for shade 50 (darkest in dark theme)
  const lightestBlackAmount = 0.25; // 25% black for shade 900 (lightest in dark theme)
  
  for (let i = 0; i < count; i++) {
    const isBase = i === basePosition;
    
    // Use existing shade name if available, otherwise use default
    let shadeName;
    if (i < existingShades.length) {
      shadeName = existingShades[i].name;
    } else if (i < defaultShadeNames.length) {
      shadeName = defaultShadeNames[i];
    } else {
      // For shades greater than 900 (when i >= 10), define name by formula
      shadeName = `${1000 + (i - 10) * 100}`;
    }
    
    // For dark theme, we reverse the ordering (darkest become lightest)
    const reversedIndex = count - 1 - i;
    
    // Normalize position from 0 to 1 across entire range
    const position = reversedIndex / (count - 1);
    
    let shadeColor;
    const darkColor = colord(darkBaseColor);
    
    if (position === 0) {
      // Darkest shade in dark theme (reversed 900)
      shadeColor = darkColor.mix('black', lightestBlackAmount).toHex();
    } else if (position === 1) {
      // Lightest shade in dark theme (reversed 50)
      shadeColor = darkColor.mix('black', darkestBlackAmount).toHex();
    } else {
      // Linear interpolation between light and dark
      const blackAmount = lightestBlackAmount + (position * (darkestBlackAmount - lightestBlackAmount));
      shadeColor = darkColor.mix('black', blackAmount).toHex();
    }
    
    shades.push({
      name: shadeName,
      value: shadeColor,
      isBase
    });
  }
  
  return shades;
};

// Create default palettes
const createDefaultPalettes = (): ColorPalette[] => {
  const defaultColors = [
    { name: 'primary', color: '#0062ff' },
    { name: 'secondary', color: '#6316e9' },
    { name: 'tertiary', color: '#12abed' },
    { name: 'positive', color: '#71be41' },
    { name: 'negative', color: '#e91616' },
    { name: 'highlight', color: '#ff8400' },
    { name: 'attention', color: '#ffb300' },
    { name: 'info', color: '#0062ff' },
    { name: 'system', color: '#0062ff' },
    { name: 'neutral', color: '#808080' },
  ];
  
  return defaultColors.map(({ name, color }) => ({
    id: generateId(),
    name,
    baseColor: color,
    shades: generateShades(color)
  }));
};

// Default light global tokens
const defaultLightGlobalTokens: GlobalTokens = {
  name: 'Global Colors',
  themeName: 'Light',
  shadeCount: 10,
  palettes: createDefaultPalettes()
};

// Default dark global tokens
const defaultDarkGlobalTokens: GlobalTokens = {
  name: 'Global Colors',
  themeName: 'Dark',
  shadeCount: 10,
  palettes: createDefaultPalettes() // Will be updated by generateDarkTheme
};

// Default light semantic tokens
const defaultLightSemanticTokens: SemanticTokens = {
  name: 'Semantic Tokens',
  categories: [
    {
      id: generateId(),
      name: 'Action',
      tokens: [
        {
          id: generateId(),
          name: 'Primary',
          value: '#2563eb',
          description: 'Primary action color',
          reference: 'global.primary.500'
        }
      ]
    }
  ]
};

// Default dark semantic tokens
const defaultDarkSemanticTokens: SemanticTokens = {
  name: 'Semantic Tokens',
  categories: [
    {
      id: generateId(),
      name: 'Action',
      tokens: [
        {
          id: generateId(),
          name: 'Primary',
          value: '#3b82f6',
          description: 'Primary action color',
          reference: 'global.primary.400'
        }
      ]
    }
  ]
};

// Global token structure for a theme
export interface ThemeGlobalTokens {
  name: string; // Collection name
  themeName: string; // Mode name (Light/Dark)
  shadeCount: number;
  palettes: ColorPalette[];
}

// Create the store
import { TokensStore } from './types';

export const useTokensStore = create<TokensStore>()(
  persist(
    (set, get) => ({
      // Global tokens
      global: {
        light: defaultLightGlobalTokens,
        dark: defaultDarkGlobalTokens,
      },
      
      // Semantic tokens
      semantic: {
        light: defaultLightSemanticTokens,
        dark: defaultDarkSemanticTokens,
      },
      
      // Component tokens
      component: {
        light: {
          name: 'Component Tokens',
          components: []
        },
        dark: {
          name: 'Component Tokens',
          components: []
        }
      },
      
      // Active theme
      activeTheme: 'light',
      
      // A11Y mode
      a11yMode: false,

      // Manual editing mode (UI affordance; not persisted, resets per session)
      manualMode: false,

      // Theme setter
      setActiveTheme: (theme: ThemeMode) =>
        set(() => ({ activeTheme: theme })),

      // Manual mode setter
      setManualMode: (enabled: boolean) =>
        set(() => ({ manualMode: enabled })),
      
      // A11Y mode setter
      setA11yMode: (enabled: boolean) => 
        set((state) => {
          // When changing A11Y mode, both themes need to be recalculated
          const previousState = { a11yMode: enabled };
          
          // Regenerate dark theme considering the new mode
          setTimeout(() => {
            generateDarkTheme();
          }, 0);
          
          return previousState;
        }),
      
      // Reset store to defaults
      resetStore: () => {
        // Reset all state to default values
        set({
          global: {
            light: defaultLightGlobalTokens,
            dark: defaultDarkGlobalTokens,
          },
          semantic: {
            light: defaultLightSemanticTokens,
            dark: defaultDarkSemanticTokens,
          },
          component: {
            light: {
              name: 'Component Tokens',
              components: []
            },
            dark: {
              name: 'Component Tokens',
              components: []
            }
          },
          activeTheme: 'light',
          a11yMode: false,
          manualMode: false,
        });

        console.log('Store reset to default values');
        
        // Recalculate dark theme
        setTimeout(() => {
          generateDarkTheme();
        }, 0);
        
        return true;
      },
      
      // Actions
      actions: {
        initializeStore: () => {
          // Generate dark theme on plugin start
          setTimeout(() => {
            generateDarkTheme();
          }, 0);
        },
        setActiveTheme: (theme: ThemeMode) => 
          set(() => ({ activeTheme: theme })),
        updateShadesBetweenThemes: () => {
          // Implementation of updateShadesBetweenThemes
        },
        syncDarkTheme: () => {
          // Implementation of syncDarkTheme
        }
      }
    }),
    {
      name: 'chameleon-tokens-storage',
      partialize: (state) => ({
        global: state.global,
        semantic: state.semantic,
        component: state.component,
        a11yMode: state.a11yMode
      }),
      // Both modes are OKLab now; the `a11yMode` flag only chooses base placement.
      // Palettes persisted by older builds (HSL, or the previous OKLab tuning) are
      // recomputed on rehydrate with the matching OKLab generator — manual locks
      // preserved — and the dark theme regenerated. Deferred to a macrotask so it runs
      // after the store is constructed, mirroring setA11yMode/toggleA11yMode scheduling.
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        setTimeout(() => {
          const store = useTokensStore.getState();
          const light = store.global.light;
          const generate = store.a11yMode ? generateA11yColorShades : generateColorShades;
          const updatedPalettes = light.palettes.map(palette => {
            const result = generate(palette.baseColor, light.shadeCount);
            const regenerated: ColorShade[] = result.colors.map((color, index) => ({
              name: palette.shades[index]?.name ?? (index === 0 ? '50' : `${index * 100}`),
              value: color,
              isBase: index === result.baseColorIndex && !result.baseColorClamped,
            }));
            return { ...palette, shades: applyLockedShades(regenerated, palette.shades) };
          });
          useTokensStore.setState({
            global: { ...store.global, light: { ...light, palettes: updatedPalettes } },
          });
          generateDarkTheme();
        }, 0);
      },
    }
  )
); 