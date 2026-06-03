import { useTokensStore } from '../../../store';

/**
 * Interfaces for working with Token Studio format
 */
interface TokenStudioShadeValue {
  type?: string;
  value: string;
  description?: string;
  originalIndex?: number;
  metadata?: {
    isBase?: boolean;
    originalHex?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

interface TokenStudioPalette {
  [shadeName: string]: TokenStudioShadeValue;
}

interface TokenStudioTheme {
  [paletteName: string]: TokenStudioPalette;
}

interface TokenStudioGlobal {
  light?: TokenStudioTheme;
  dark?: TokenStudioTheme;
  [key: string]: any;
}

interface TokenStudioData {
  global?: TokenStudioGlobal;
  light?: TokenStudioTheme;
  dark?: TokenStudioTheme;
  $metadata?: {
    tokenSetOrder?: any;
    paletteOrder?: {
      [theme: string]: any;
    };
    shadeOrder?: {
      [theme: string]: {
        [palette: string]: any;
      };
    };
    [key: string]: any;
  };
  [key: string]: any;
}

/**
 * Converts shade name to a normalized index for correct sorting
 * @param shadeName - original shade name
 * @returns - normalized numerical index or original name
 */
const getNormalizedShadeIndex = (shadeName: string): number => {
  // Check if the name is a number
  if (/^\d+$/.test(shadeName)) {
    // If the numerical value is too large, normalize it
    const numValue = parseInt(shadeName, 10);
    if (numValue > 10000) {
      // Return a limited value to prevent hangs
      return 10000;
    }
    return numValue;
  }
  
  // Check and normalize shortened shade names (like 70 -> 700)
  if (shadeName === '70') return 700;
  if (shadeName === '80' || shadeName === '80rere0') return 800;
  
  // Check for known shade name formats
  const knownShades: Record<string, number> = {
    '50': 50,
    '100': 100,
    '200': 200,
    '300': 300,
    '400': 400,
    '500': 500,
    '600': 600,
    '700': 700,
    '800': 800,
    '900': 900,
    '950': 950,
    '1000': 1000
  };
  
  if (shadeName in knownShades) {
    return knownShades[shadeName];
  }

  // If it's not a number or not a known format, return a large value
  // for placement at the end of the list when sorting
  return Number.MAX_SAFE_INTEGER;
};

/**
 * Normalizes tokenSetOrder to array format
 * @param tokenSetOrder - tokenSetOrder from metadata 
 * @returns normalized array of strings
 */
const normalizeTokenSetOrder = (tokenSetOrder: any): string[] => {
  if (!tokenSetOrder) return [];
  
  // If it's already an array of strings, return it
  if (Array.isArray(tokenSetOrder) && tokenSetOrder.every(item => typeof item === 'string')) {
    return tokenSetOrder;
  }
  
  // If it's an array of objects, extract the values
  if (Array.isArray(tokenSetOrder) && tokenSetOrder.every(item => typeof item === 'object' && item !== null)) {
    return tokenSetOrder.map(item => String(item.value || ''));
  }
  
  // If it's an object with numeric keys (common in copied JSON from Token Studio)
  if (typeof tokenSetOrder === 'object' && tokenSetOrder !== null && !Array.isArray(tokenSetOrder)) {
    const result: string[] = [];
    
    // Sort keys numerically to preserve order
    const keys = Object.keys(tokenSetOrder).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    
    for (const key of keys) {
      const item = tokenSetOrder[key];
      if (item && typeof item === 'object' && 'value' in item) {
        result.push(String(item.value || ''));
      } else if (typeof item === 'string') {
        result.push(item);
      }
    }
    
    return result;
  }
  
  return [];
};

/**
 * Normalizes theme name to standard format
 * @param themeName - theme name from tokenSetOrder
 * @returns normalized theme name
 */
const normalizeThemeName = (themeName: string): string => {
  // Handle common variations
  if (/^light/i.test(themeName)) return 'Light';
  if (/^dark/i.test(themeName)) return 'Dark';
  if (/lightrere/i.test(themeName)) return 'Light';
  
  return themeName;
};

/**
 * Fixes shade names (70 -> 700, 80rere0 -> 800) in token data
 * @param themeData - theme data from token studio
 */
const normalizeShadeNames = (themeData: any): void => {
  if (!themeData || typeof themeData !== 'object') return;
  
  // For each palette
  Object.keys(themeData).forEach(paletteName => {
    const palette = themeData[paletteName];
    if (!palette || typeof palette !== 'object') return;
    
    // Check for irregular shade names and fix them
    const shadesToFix: {[key: string]: string} = {};
    
    Object.keys(palette).forEach(shadeName => {
      let newShadeName = shadeName;
      
      // Fix known issues
      if (shadeName === '70') newShadeName = '700';
      else if (shadeName === '80' || shadeName === '80rere0') newShadeName = '800';
      
      if (newShadeName !== shadeName) {
        shadesToFix[shadeName] = newShadeName;
      }
    });
    
    // Apply fixes
    Object.entries(shadesToFix).forEach(([oldName, newName]) => {
      // Copy the value
      palette[newName] = palette[oldName];
      // Update the description
      if (palette[newName].description) {
        palette[newName].description = palette[newName].description.replace(oldName, newName);
      }
      // Delete the old key
      delete palette[oldName];
    });
  });
};

/**
 * Checks and normalizes Token Studio data structure
 * @param data - JSON data in Token Studio format
 * @returns Normalized data or null in case of error
 */
const normalizeTokenStudioData = (data: any): TokenStudioData | null => {
  if (!data) return null;
  
  try {
    // Normalize metadata if exists
    if (data.$metadata) {
      // Normalize tokenSetOrder to array format
      if (data.$metadata.tokenSetOrder) {
        data.$metadata.tokenSetOrder = normalizeTokenSetOrder(data.$metadata.tokenSetOrder);
      } else {
        data.$metadata.tokenSetOrder = [];
      }
    } else {
      data.$metadata = { tokenSetOrder: [] };
    }
    
    // Проверяем структуру с вложенными именами
    if (data.$metadata && data.$metadata.tokenSetOrder && data.$metadata.tokenSetOrder.length > 0) {
      // Формат с коллекциями: {"$metadata": {}, "CollectionName": { "Light": {}, "Dark": {} }}
      // Получаем имя коллекции из tokenSetOrder или первой коллекции в объекте
      let collectionNames = Object.keys(data).filter(key => key !== '$metadata');
      
      if (collectionNames.length > 0) {
        // Получаем имя коллекции из первого поля tokenSetOrder
        // Это может быть в формате "CollectionName.Light"
        const parts = data.$metadata.tokenSetOrder[0].split('.');
        if (parts.length > 0) {
          // Используем первую часть как имя коллекции
          const collectionName = parts[0];
          
          // Проверяем, что такая коллекция существует
          if (data[collectionName]) {
            // Normalize theme names (Light/Dark) - fix variations like "Lightrere"
            const themes: {[key: string]: any} = {};
            Object.keys(data[collectionName]).forEach(themeName => {
              const normalizedThemeName = normalizeThemeName(themeName);
              themes[normalizedThemeName] = data[collectionName][themeName];
              
              // Fix shade names like 70 -> 700, 80rere0 -> 800
              normalizeShadeNames(themes[normalizedThemeName]);
            });
            
            // Создаем структуру global для нашего формата
            return {
              global: {
                light: themes['Light'] || {},
                dark: themes['Dark'] || {}
              },
              $metadata: data.$metadata
            };
          }
        }
        
        // Если не нашли из tokenSetOrder, используем первую коллекцию
        const collectionName = collectionNames[0];
        
        // Check if this is a collection with themes
        const possibleThemes = Object.keys(data[collectionName] || {})
          .filter(key => /^(light|dark|lightrere)/i.test(key));
        
        if (possibleThemes.length > 0) {
          // Normalize theme names (Light/Dark) - fix variations like "Lightrere"
          const themes: {[key: string]: any} = {};
          possibleThemes.forEach(themeName => {
            const normalizedThemeName = normalizeThemeName(themeName);
            themes[normalizedThemeName] = data[collectionName][themeName];
            
            // Fix shade names like 70 -> 700, 80rere0 -> 800
            normalizeShadeNames(themes[normalizedThemeName]);
          });
          
          return {
            global: {
              light: themes['Light'] || {},
              dark: themes['Dark'] || {}
            },
            $metadata: data.$metadata
          };
        }
      }
    }
    
    // Проверка стандартных форматов
    if (!data.global) {
      // Если global нет, проверяем, есть ли light/dark на верхнем уровне
      if (data.light || data.dark) {
        // Fix shade names like 70 -> 700, 80rere0 -> 800
        normalizeShadeNames(data.light);
        normalizeShadeNames(data.dark);
        
        // Оборачиваем в global
        return {
          global: {
            light: data.light || {},
            dark: data.dark || {}
          },
          $metadata: data.$metadata || {}
        };
      }
      
      // Look for collections directly in the data
      const possibleCollections = Object.keys(data)
        .filter(key => key !== '$metadata' && typeof data[key] === 'object' && data[key] !== null);
      
      if (possibleCollections.length > 0) {
        const collectionName = possibleCollections[0];
        const possibleThemes = Object.keys(data[collectionName] || {})
          .filter(key => /^(light|dark|lightrere)/i.test(key));
        
        if (possibleThemes.length > 0) {
          // Normalize theme names (Light/Dark) - fix variations like "Lightrere"
          const themes: {[key: string]: any} = {};
          possibleThemes.forEach(themeName => {
            const normalizedThemeName = normalizeThemeName(themeName);
            themes[normalizedThemeName] = data[collectionName][themeName];
            
            // Fix shade names like 70 -> 700, 80rere0 -> 800
            normalizeShadeNames(themes[normalizedThemeName]);
          });
          
          return {
            global: {
              light: themes['Light'] || {},
              dark: themes['Dark'] || {}
            },
            $metadata: data.$metadata
          };
        }
      }
      
      // Если нет ни global, ни light/dark - структура неизвестна
      return null;
    }
    
    // Проверяем и нормализуем метаданные
    if (!data.$metadata.paletteOrder) {
      data.$metadata.paletteOrder = {};
    }
    
    if (!data.$metadata.shadeOrder) {
      data.$metadata.shadeOrder = {};
    }
    
    // Проверяем наличие light/dark внутри global
    if (!data.global.light && !data.global.dark) {
      // Возможно, токены находятся непосредственно в global
      const newData = {
        global: {
          light: {},
          dark: {}
        },
        $metadata: data.$metadata
      };
      
      // Копируем все палитры из global в light
      for (const [key, value] of Object.entries(data.global)) {
        if (key !== '$metadata' && key !== 'light' && key !== 'dark') {
          (newData.global.light as Record<string, any>)[key] = value;
        }
      }
      
      // Fix shade names like 70 -> 700, 80rere0 -> 800
      normalizeShadeNames(newData.global.light);
      
      return newData;
    }
    
    // Fix shade names in global.light and global.dark
    normalizeShadeNames(data.global.light);
    normalizeShadeNames(data.global.dark);
    
    return data;
  } catch (error) {
    console.error('Error normalizing Token Studio data:', error);
    return null;
  }
};

/**
 * Imports tokens from Token Studio format
 * @param data - JSON data in Token Studio format
 * @returns Operation result
 */
export const importFromTokenStudioJson = (data: any): { success: boolean; message: string } => {
  try {
    // Normalize input data
    const normalizedData = normalizeTokenStudioData(data);
    if (!normalizedData) {
      return { 
        success: false, 
        message: 'Invalid Token Studio JSON format. Could not find required structure.' 
      };
    }
    
    const store = useTokensStore.getState();
    const updatedStore = { ...store };
    
    // Get metadata about order, if it exists
    const metadata = normalizedData.$metadata || {};
    const paletteOrder = metadata.paletteOrder || {};
    const shadeOrder = metadata.shadeOrder || {};
    
    // Получаем имя коллекции из tokenSetOrder, если есть
    let collectionName = "Global Colors";
    if (metadata.tokenSetOrder && Array.isArray(metadata.tokenSetOrder) && metadata.tokenSetOrder.length > 0) {
      // Формат обычно "CollectionName.Light"
      const parts = metadata.tokenSetOrder[0].split('.');
      if (parts.length > 0) {
        collectionName = parts[0];
      }
    }
    
    // Process global tokens
    if (normalizedData.global) {
      // Сохраняем имя коллекции и имена тем
      updatedStore.global.light.name = collectionName;
      updatedStore.global.dark.name = collectionName;
      
      // Process themes (light/dark)
      for (const themeKey of ['light', 'dark'] as const) {
        const themeData = normalizedData.global[themeKey];
        if (themeData) {
          // Create structure for palettes if they don't exist
          if (!updatedStore.global[themeKey].palettes) {
            updatedStore.global[themeKey].palettes = [];
          }
          
          // Палитры с их данными и индексами для сортировки
          const palettesWithIndex: Array<{
            name: string;
            paletteData: TokenStudioPalette;
            index: number;
          }> = [];
          
          // Получаем название темы в правильном регистре (Light/Dark)
          const themeNameWithCase = themeKey === 'light' ? 'Light' : 'Dark';
          
          // Collect palettes with their indices from the order
          Object.entries(themeData).forEach(([paletteName, paletteData]) => {
            // Check that this is a palette (object with tokens), not metadata
            if (typeof paletteData !== 'object' || paletteData === null) {
              return; // Skip non-objects
            }
            
            // Fix palette order processing
            const paletteOrderArray = paletteOrder[themeNameWithCase] || paletteOrder[themeKey] || [];
            let index = -1;
            
            // First check if paletteOrderArray is an array
            if (Array.isArray(paletteOrderArray)) {
              // If it's an array, use standard indexOf
              index = paletteOrderArray.indexOf(paletteName);
            } else if (typeof paletteOrderArray === 'object' && paletteOrderArray !== null) {
              // If it's an object, look for the palette in the object values
              for (const [key, valueObj] of Object.entries(paletteOrderArray)) {
                if (valueObj && typeof valueObj === 'object' && 'value' in valueObj && valueObj.value === paletteName) {
                  index = parseInt(key, 10);
                  break;
                }
              }
            }
            
            palettesWithIndex.push({
              name: paletteName,
              paletteData: paletteData as TokenStudioPalette,
              index: index !== -1 ? index : Number.MAX_SAFE_INTEGER // if not in order, put at the end
            });
          });
          
          // Sort palettes by their indices
          palettesWithIndex.sort((a, b) => a.index - b.index);
          
          // Convert sorted palettes to array for storage
          const palettes = palettesWithIndex.map(({ name: paletteName, paletteData }, paletteIndex) => {
            // Shades with their data and indices for sorting
            const shadesWithIndex: Array<{
              name: string;
              shadeData: TokenStudioShadeValue;
              index: number;
              originalIndex?: number;
            }> = [];
            
            // Collect shades with their indices from the order
            Object.entries(paletteData).forEach(([shadeName, shadeData]) => {
              // Get order of shades for the current palette and theme
              const shadeOrderArray = 
                (shadeOrder[themeNameWithCase]?.[paletteName]) || 
                (shadeOrder[themeKey]?.[paletteName]) || 
                [];
              
              let orderIndex = -1;
              
              // Check if shadeOrderArray is an array
              if (Array.isArray(shadeOrderArray)) {
                orderIndex = shadeOrderArray.indexOf(shadeName);
              } else {
                console.warn(`shadeOrderArray for ${themeKey}.${paletteName} is not an array, using default ordering`);
              }
              
              // Get originalIndex from token metadata if exists
              let originalIndex = (shadeData as any).originalIndex;
              
              // Normalize index based on shade name for prevention of hangs with large numbers
              if (originalIndex === undefined) {
                originalIndex = getNormalizedShadeIndex(shadeName);
              }
              
              shadesWithIndex.push({
                name: shadeName,
                shadeData,
                // Priority: 1) originalIndex if exists, 2) index from shadeOrder if exists, 3) large number for sorting at the end
                index: originalIndex !== undefined ? originalIndex : 
                       (orderIndex !== -1 ? orderIndex : Number.MAX_SAFE_INTEGER),
                originalIndex
              });
            });
            
            // Sort shades by their indices
            shadesWithIndex.sort((a, b) => a.index - b.index);
            
            // Limit maximum number of shades for safety
            const maxShades = 15; // Maximum safe number of shades
            if (shadesWithIndex.length > maxShades) {
              console.warn(`Palette ${paletteName} has too many shades (${shadesWithIndex.length}). Limiting to ${maxShades}.`);
              shadesWithIndex.length = maxShades;
            }
            
            // Convert sorted shades to array for storage
            const shades = shadesWithIndex.map(({ name: shadeName, shadeData }) => {
              try {
                // Make sure shadeData is an object
                if (!shadeData || typeof shadeData !== 'object') {
                  return {
                    name: shadeName,
                    value: '#cccccc', // Use default color if data is incorrect
                    isBase: false
                  };
                }
                
                // Check for base color marker in description
                const description = typeof shadeData.description === 'string' ? shadeData.description : '';
                const baseHexMatch = description.match(/Base: (#[0-9A-Fa-f]{6})/);
                const baseHexFromDescription = baseHexMatch ? baseHexMatch[1] : null;
                
                // Check for base color marker in metadata
                const tokenMetadata = (shadeData.metadata && typeof shadeData.metadata === 'object') ? shadeData.metadata : {};
                const isBaseFromMetadata = Boolean(tokenMetadata.isBase);
                const originalHexFromMetadata = tokenMetadata.originalHex || null;
                
                // Determine if color is base - consider information only for light theme
                const isBase = (themeKey === 'light') ? 
                              (isBaseFromMetadata || 
                              baseHexFromDescription !== null) :
                              false; // For dark theme, don't mark as base
                              
                // Get color value with type check
                let colorValue = '#cccccc'; // Default color
                if (shadeData.value && typeof shadeData.value === 'string') {
                  colorValue = shadeData.value;
                } else if (originalHexFromMetadata && typeof originalHexFromMetadata === 'string') {
                  colorValue = originalHexFromMetadata;
                }
                
                return {
                  name: shadeName,
                  value: colorValue,
                  isBase: isBase
                };
              } catch (error) {
                console.error(`Error processing shade ${shadeName}:`, error);
                return {
                  name: shadeName,
                  value: '#cccccc', // Backup option
                  isBase: false
                };
              }
            });
            
            // Determine base color of palette, using only light theme
            let baseShade;
            if (themeKey === 'light') {
              // For light theme, explicitly marked base shade
              baseShade = shades.find(s => s.isBase);
            } else {
              // For dark theme, use the same shade index that was base in light theme
              // This ensures consistency between themes
              const lightPalette = updatedStore.global.light.palettes.find(p => p.name === paletteName);
              if (lightPalette) {
                const lightBaseShade = lightPalette.shades.find(s => s.isBase);
                if (lightBaseShade) {
                  baseShade = shades.find(s => s.name === lightBaseShade.name);
                }
              }
              // If no match found or no light palette, use standard logic
              if (!baseShade) {
                // First, look for shade with explicit Base: in description
                baseShade = shades.find(s => s.name === '500');
              }
            }
            
            // If base shade not found, use middle or first shade
            if (!baseShade) {
              baseShade = shades[Math.floor(shades.length / 2)] || shades[0];
            }
            
            return {
              id: `palette-${paletteIndex}-${Date.now()}`,
              name: paletteName,
              baseColor: baseShade?.value || '#000000',
              shades
            };
          });
          
          // Update palettes in storage
          updatedStore.global[themeKey].palettes = palettes;
          
          // Set theme name
          updatedStore.global[themeKey].themeName = themeKey.charAt(0).toUpperCase() + themeKey.slice(1);
        }
      }
    }
    
    // Update storage
    useTokensStore.setState(updatedStore);
    
    // Send message to select first palette
    parent.postMessage({ 
      pluginMessage: { 
        type: 'SELECT_FIRST_PALETTE'
      } 
    }, '*');
    
    return { 
      success: true, 
      message: 'Token Studio JSON imported successfully!' 
    };
  } catch (error) {
    console.error('Error importing Token Studio JSON:', error);
    return { 
      success: false, 
      message: `Error importing Token Studio JSON: ${error instanceof Error ? error.message : 'Unknown error'}` 
    };
  }
}; 