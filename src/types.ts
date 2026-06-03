// Types for token management
export interface TokenData {
  id: string;
  name: string;
  value: string;
  description?: string;
  reference?: string;
}

// Type for tab data
export interface TabData {
  id: string;
  label: string;
}

// Theme type
export type ThemeMode = 'light' | 'dark';

// Color shade definition
export interface ColorShade {
  name: string;
  value: string;
  isBase?: boolean;
  // Manual mode: when true, the shade holds a user-picked color and acts as an
  // interpolation anchor; unlocked shades around it are recalculated.
  locked?: boolean;
}

// Color palette definition
export interface ColorPalette {
  id: string;
  name: string;
  baseColor: string;
  shades: ColorShade[];
}

// Global tokens collection
export interface GlobalTokens {
  name: string;
  themeName: string;
  shadeCount: number;
  palettes: ColorPalette[];
  a11yMode?: boolean;
}

// Semantic token category
export interface SemanticCategory {
  id: string;
  name: string;
  tokens: TokenData[];
}

// Semantic tokens collection
export interface SemanticTokens {
  name: string;
  categories: SemanticCategory[];
}

// Component token state
export interface ComponentState {
  id: string;
  name: string;
  tokens: TokenData[];
}

// Component definition
export interface Component {
  id: string;
  name: string;
  states: ComponentState[];
}

// Component tokens collection
export interface ComponentTokens {
  name: string;
  components: Component[];
}

// Store actions interface
export interface TokenStoreActions {
  initializeStore: () => void;
  setActiveTheme: (theme: ThemeMode) => void;
}

// Complete tokens store
export interface TokensStore {
  global: {
    light: GlobalTokens;
    dark: GlobalTokens;
  };
  semantic: {
    light: SemanticTokens;
    dark: SemanticTokens;
  };
  component: {
    light: ComponentTokens;
    dark: ComponentTokens;
  };
  activeTheme: ThemeMode;
  a11yMode: boolean;
  // Manual editing mode: gates per-shade editing (popover) and lock badges.
  // Does NOT gate the locks themselves — locks always affect generation.
  manualMode: boolean;
  setActiveTheme: (theme: ThemeMode) => void;
  setA11yMode: (enabled: boolean) => void;
  setManualMode: (enabled: boolean) => void;
  resetStore: () => boolean;
  actions?: TokenStoreActions;
}

// Interface for messages between UI and plugin code
export interface PluginMessage {
  type: 'GET_COLLECTIONS' | 'RESIZE_WINDOW' | 'TOGGLE_UI_MODE' | 'THEME_CHANGED' | 'RESET_PLUGIN_DATA' | 'CLEAR_LOCAL_STORAGE' | 
        'GET_SELECTION' | 'CREATE_STYLE' | 'PLUGIN_LOADED' | 'EXPORT_STARTED' | 'IMPORT_COMPLETED' | 'EXPORT_COMPLETED' | 
        'NOTIFY' | 'CLOSE_PLUGIN' | 'SELECTION_RESULT' | 'GET_FIGMA_COLLECTIONS' | 'FIGMA_COLLECTIONS_RESULT' | 
        'FIGMA_COLLECTIONS_ERROR' | 'IMPORT_FIGMA_COLLECTION' | 'FIGMA_COLLECTION_IMPORTED' | 'FIGMA_COLLECTION_IMPORT_ERROR' |
        'STORAGE_RESET_COMPLETED';
  payload?: any;
  message?: string;
  shouldRestart?: boolean;
  timeout?: number;
  theme?: string;
  collectionId?: string;
  collections?: any[];
  data?: any;
  success?: boolean;
  error?: string;
} 