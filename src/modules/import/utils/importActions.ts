import { useTokensStore } from '../../../store';
import { validateFigmaJson, validateTokenStudioJson } from './validators';
import { importFromFigmaVariables } from './importFromFigma';

/**
 * Конвертирует RGB цвет формата Figma (0-1) в HEX
 */
const rgbToHex = (r: number, g: number, b: number): string => {
  // Преобразуем значения из диапазона 0-1 в 0-255
  const rInt = Math.round(r * 255);
  const gInt = Math.round(g * 255);
  const bInt = Math.round(b * 255);
  
  // Преобразуем в HEX
  return `#${rInt.toString(16).padStart(2, '0')}${gInt.toString(16).padStart(2, '0')}${bInt.toString(16).padStart(2, '0')}`;
};

/**
 * Функции для импорта токенов
 */
export const importActions = {
  /**
   * Импорт токенов из JSON
   * @param jsonData JSON данные для импорта
   * @returns true если импорт успешен, иначе false
   */
  importFromJson: (jsonData: any): boolean => {
    try {
      // Проверяем, является ли это JSON от Figma Variables
      if (validateFigmaJson(jsonData)) {
        const result = importFromFigmaVariables(jsonData);
        
        // После успешного импорта выбираем первую палитру
        if (result) {
          const store = useTokensStore.getState();
          const theme = store.activeTheme;
          
          // Устанавливаем первую палитру активной, если она существует
          if (store.global[theme].palettes.length > 0) {
            // Здесь нам нужно обновить компонент GlobalTokens, который управляет выбранной палитрой
            // Поэтому мы просто отправляем событие для рендеринга в UI
            // Сам компонент GlobalTokens при первичном рендеринге установит первую палитру по умолчанию
            parent.postMessage({ 
              pluginMessage: { 
                type: 'SELECT_FIRST_PALETTE',
              } 
            }, '*');
          }
        }
        
        return result;
      }
      
      // Здесь можно добавить другие форматы импорта
      
      // Если формат не определен, возвращаем ошибку
      console.error('Unknown JSON format');
      return false;
    } catch (error) {
      console.error('Error importing JSON:', error);
      return false;
    }
  }
};

/**
 * Импортирует токены из формата Figma Variables
 */
function importFromFigmaJson(data: any): { success: boolean; message: string } {
  try {
    const store = useTokensStore.getState();
    const updatedStore = { ...store };
    
    // Обрабатываем каждую коллекцию
    for (const [collectionName, collection] of Object.entries(data)) {
      // Если это глобальные цвета
      if (collectionName.toLowerCase().includes('global') || collectionName.toLowerCase().includes('color')) {
        // Обрабатываем режимы (Light/Dark)
        for (const [modeName, mode] of Object.entries(collection as Record<string, any>)) {
          const theme = modeName.toLowerCase().includes('dark') ? 'dark' : 'light';
          
          // Создаем структуру для палитр, если их нет
          if (!updatedStore.global[theme as 'light' | 'dark'].palettes) {
            updatedStore.global[theme as 'light' | 'dark'].palettes = [];
          }
          
          // Группируем переменные по палитрам
          const paletteGroups: Record<string, { name: string; shades: any[] }> = {};
          
          // Обрабатываем все переменные в режиме
          for (const [varName, varValue] of Object.entries(mode as Record<string, any>)) {
            // Разбиваем имя переменной на части (название палитры и оттенка)
            const nameParts = varName.split('/');
            if (nameParts.length !== 2) continue;
            
            const paletteName = nameParts[0];
            const shadeName = nameParts[1];
            
            // Создаем палитру, если ее нет
            if (!paletteGroups[paletteName]) {
              paletteGroups[paletteName] = {
                name: paletteName,
                shades: []
              };
            }
            
            // Добавляем оттенок к палитре
            paletteGroups[paletteName].shades.push({
              name: shadeName,
              value: rgbToHex(varValue.r, varValue.g, varValue.b)
            });
          }
          
          // Преобразуем группы в массив палитр
          const palettes = Object.values(paletteGroups).map((group, index) => ({
            id: `palette-${index}-${Date.now()}`,
            name: group.name,
            baseColor: group.shades[0]?.value || '#000000',
            shades: group.shades
          }));
          
          // Обновляем палитры в хранилище
          updatedStore.global[theme as 'light' | 'dark'].palettes = palettes;
          
          // Устанавливаем имя темы
          updatedStore.global[theme as 'light' | 'dark'].themeName = modeName;
        }
      }
    }
    
    // Обновляем хранилище
    useTokensStore.setState(updatedStore);
    
    return { 
      success: true, 
      message: 'Figma Variables JSON imported successfully!' 
    };
  } catch (error) {
    console.error('Error importing Figma JSON:', error);
    return { 
      success: false, 
      message: `Error importing Figma JSON: ${error instanceof Error ? error.message : 'Unknown error'}` 
    };
  }
}

/**
 * Импортирует токены из формата Token Studio
 */
function importFromTokenStudioJson(data: any): { success: boolean; message: string } {
  try {
    const store = useTokensStore.getState();
    const updatedStore = { ...store };
    
    // Получаем метаданные о порядке, если они есть
    const metadata = data.$metadata || {};
    const paletteOrder = metadata.paletteOrder || {};
    const shadeOrder = metadata.shadeOrder || {};
    
    // Обрабатываем глобальные токены
    if (data.global) {
      // Обрабатываем темы (light/dark)
      for (const theme of ['light', 'dark'] as const) {
        if (data.global[theme]) {
          // Создаем структуру для палитр, если их нет
          if (!updatedStore.global[theme].palettes) {
            updatedStore.global[theme].palettes = [];
          }
          
          // Палитры с их данными и индексами для сортировки
          const palettesWithIndex: Array<{
            name: string;
            paletteData: Record<string, any>;
            index: number;
          }> = [];
          
          // Собираем палитры с их индексами из порядка
          Object.entries(data.global[theme]).forEach(([paletteName, paletteData]) => {
            const paletteOrderArray = paletteOrder[theme] || [];
            let index = -1;
            
            // Проверяем, что paletteOrderArray - это массив
            if (Array.isArray(paletteOrderArray)) {
              index = paletteOrderArray.indexOf(paletteName);
            } else {
              console.warn(`paletteOrderArray for ${theme} is not an array, using default ordering`);
            }
            
            palettesWithIndex.push({
              name: paletteName,
              paletteData: paletteData as Record<string, any>,
              index: index !== -1 ? index : Number.MAX_SAFE_INTEGER // если нет в порядке, ставим в конец
            });
          });
          
          // Сортируем палитры по их индексам
          palettesWithIndex.sort((a, b) => a.index - b.index);
          
          // Преобразуем отсортированные палитры в массив для хранилища
          const palettes = palettesWithIndex.map(({ name: paletteName, paletteData }, paletteIndex) => {
            // Шейды с их данными и индексами для сортировки
            const shadesWithIndex: Array<{
              name: string;
              shadeData: any;
              index: number;
              originalIndex?: number;
            }> = [];
            
            // Собираем шейды с их индексами из порядка
            Object.entries(paletteData).forEach(([shadeName, shadeData]) => {
              // Получаем порядок шейдов для текущей палитры и темы
              const shadeOrderArray = shadeOrder[theme]?.[paletteName] || [];
              let orderIndex = -1;
              
              // Проверяем, что shadeOrderArray - это массив
              if (Array.isArray(shadeOrderArray)) {
                orderIndex = shadeOrderArray.indexOf(shadeName);
              } else {
                console.warn(`shadeOrderArray for ${theme}.${paletteName} is not an array, using default ordering`);
              }
              
              // Получаем originalIndex из метаданных токена, если есть
              const originalIndex = (shadeData as any).originalIndex;
              
              shadesWithIndex.push({
                name: shadeName,
                shadeData,
                // Приоритет: 1) originalIndex если есть, 2) индекс из shadeOrder если есть, 3) большое число для сортировки в конце
                index: originalIndex !== undefined ? originalIndex : 
                       (orderIndex !== -1 ? orderIndex : Number.MAX_SAFE_INTEGER),
                originalIndex
              });
            });
            
            // Сортируем шейды по их индексам
            shadesWithIndex.sort((a, b) => a.index - b.index);
            
            // Преобразуем отсортированные шейды в массив для хранилища
            const shades = shadesWithIndex.map(({ name: shadeName, shadeData }) => ({
              name: shadeName,
              value: shadeData.value,
              isBase: shadeName === '500' || shadeName === 'base' // Можно дополнить другой логикой для определения базового цвета
            }));
            
            // Определяем базовый цвет палитры
            const baseShade = shades.find(s => s.isBase) || shades[Math.floor(shades.length / 2)] || shades[0];
            
            return {
              id: `palette-${paletteIndex}-${Date.now()}`,
              name: paletteName,
              baseColor: baseShade?.value || '#000000',
              shades
            };
          });
          
          // Обновляем палитры в хранилище
          updatedStore.global[theme].palettes = palettes;
          
          // Устанавливаем имя темы
          updatedStore.global[theme].themeName = theme.charAt(0).toUpperCase() + theme.slice(1);
        }
      }
    }
    
    // Обновляем хранилище
    useTokensStore.setState(updatedStore);
    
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
} 