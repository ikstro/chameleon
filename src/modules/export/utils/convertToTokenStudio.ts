/**
 * Конвертирует глобальные токены в формат Token Studio
 * @param globalData Данные глобальных токенов
 * @param themesConfig Конфигурация тем (light/dark)
 * @returns Объект в формате Token Studio
 */
export const convertGlobalToTokenStudio = (
  globalData: any,
  themesConfig: { light: boolean; dark: boolean }
): Record<string, any> => {
  const result: Record<string, any> = {
    $metadata: {
      tokenSetOrder: [],
      paletteOrder: {},
      shadeOrder: {}
    }
  };
  
  // Получаем имя коллекции и имена тем из данных
  const collectionName = globalData.light.name || 'Global Colors';
  const lightThemeName = globalData.light.themeName || 'Light';
  const darkThemeName = globalData.dark.themeName || 'Dark';
  
  // Создаем набор токенов с правильными именами
  const lightTokenSet = `${collectionName}.${lightThemeName}`;
  const darkTokenSet = `${collectionName}.${darkThemeName}`;
  
  // Обновляем порядок наборов токенов с правильными именами
  result.$metadata.tokenSetOrder = [];
  if (themesConfig.light) {
    result.$metadata.tokenSetOrder.push(lightTokenSet);
  }
  if (themesConfig.dark) {
    result.$metadata.tokenSetOrder.push(darkTokenSet);
  }
  
  // Создаем структуру для Token Studio: [collection]/[theme]
  result[collectionName] = {};
  
  // Сохраняем порядок палитр для каждой темы
  if (themesConfig.light) {
    // Сохраняем точный порядок палитр, без сортировки
    result.$metadata.paletteOrder[lightThemeName] = globalData.light.palettes.map((p: any) => p.name);
  }
  
  if (themesConfig.dark) {
    // Сохраняем точный порядок палитр, без сортировки
    result.$metadata.paletteOrder[darkThemeName] = globalData.dark.palettes.map((p: any) => p.name);
  }
  
  // Обрабатываем палитры в теме Light, если выбрана
  if (themesConfig.light) {
    result[collectionName][lightThemeName] = {};
    
    // Сохраняем порядок палитр, как они определены в данных
    globalData.light.palettes.forEach((palette: any) => {
      const paletteName = palette.name;
      result[collectionName][lightThemeName][paletteName] = {};
      
      // Сохраняем порядок шейдов для текущей палитры
      if (!result.$metadata.shadeOrder[lightThemeName]) {
        result.$metadata.shadeOrder[lightThemeName] = {};
      }
      
      // Сохраняем точный порядок шейдов без сортировки
      result.$metadata.shadeOrder[lightThemeName][paletteName] = palette.shades.map((s: any) => s.name);
      
      // Обрабатываем шейды в том же порядке, как они определены в данных
      palette.shades.forEach((shade: any, index: number) => {
        // Создаем информацию о базовом цвете
        const isBaseShade = Boolean(shade.isBase);
        const baseInfo = isBaseShade ? `Base: ${shade.value}` : '';
        
        result[collectionName][lightThemeName][paletteName][shade.name] = {
          type: "color",
          value: shade.value,
          description: baseInfo || `${lightThemeName} ${paletteName} ${shade.name}`,
          originalIndex: index, // Сохраняем оригинальный индекс
          metadata: {
            isBase: isBaseShade,
            originalHex: shade.value
          }
        };
      });
    });
  }
  
  // Обрабатываем палитры в теме Dark, если выбрана
  if (themesConfig.dark) {
    result[collectionName][darkThemeName] = {};
    
    // Сохраняем порядок палитр, как они определены в данных
    globalData.dark.palettes.forEach((palette: any) => {
      const paletteName = palette.name;
      result[collectionName][darkThemeName][paletteName] = {};
      
      // Сохраняем порядок шейдов для текущей палитры
      if (!result.$metadata.shadeOrder[darkThemeName]) {
        result.$metadata.shadeOrder[darkThemeName] = {};
      }
      
      // Сохраняем точный порядок шейдов без сортировки
      result.$metadata.shadeOrder[darkThemeName][paletteName] = palette.shades.map((s: any) => s.name);
      
      // Обрабатываем шейды в том же порядке, как они определены в данных
      palette.shades.forEach((shade: any, index: number) => {
        // Создаем информацию о базовом цвете
        const isBaseShade = Boolean(shade.isBase);
        const baseInfo = isBaseShade ? `Base: ${shade.value}` : '';
        
        result[collectionName][darkThemeName][paletteName][shade.name] = {
          type: "color",
          value: shade.value,
          description: baseInfo || `${darkThemeName} ${paletteName} ${shade.name}`,
          originalIndex: index, // Сохраняем оригинальный индекс
          metadata: {
            isBase: isBaseShade,
            originalHex: shade.value
          }
        };
      });
    });
  }
  
  return result;
};

/**
 * Конвертирует семантические токены в формат Token Studio
 * @param semanticData Данные семантических токенов
 * @param themesConfig Конфигурация тем (light/dark)
 * @returns Объект в формате Token Studio
 */
export const convertSemanticToTokenStudio = (
  semanticData: any,
  themesConfig: { light: boolean; dark: boolean }
): Record<string, any> => {
  const result: Record<string, any> = {
    $metadata: {
      tokenSetOrder: ['semantic.light', 'semantic.dark'],
      categoryOrder: {}
    }
  };
  
  // Создаем структуру для Token Studio: semantic/[theme]/[category]/[token]
  result.semantic = {};
  
  // Обрабатываем семантические токены в теме Light, если выбрана
  if (themesConfig.light) {
    result.semantic.light = {};
    
    // Сохраняем порядок категорий для светлой темы
    if (!result.$metadata.categoryOrder.light) {
      result.$metadata.categoryOrder.light = [];
    }
    
    // Сохраняем точный порядок категорий без сортировки
    result.$metadata.categoryOrder.light = semanticData.light.categories.map((c: any) => c.name);
    
    // Обрабатываем категории в том же порядке, как они определены в данных
    semanticData.light.categories.forEach((category: any) => {
      const categoryName = category.name.toLowerCase();
      result.semantic.light[categoryName] = {};
      
      // Обрабатываем токены в каждой категории
      category.tokens.forEach((token: any) => {
        const tokenName = token.name.toLowerCase();
        result.semantic.light[categoryName][tokenName] = {
          type: "color",
          value: token.reference || token.value,
          description: token.description || `Light ${categoryName} ${tokenName}`,
        };
      });
    });
  }
  
  // Обрабатываем семантические токены в теме Dark, если выбрана
  if (themesConfig.dark) {
    result.semantic.dark = {};
    
    // Сохраняем порядок категорий для темной темы
    if (!result.$metadata.categoryOrder.dark) {
      result.$metadata.categoryOrder.dark = [];
    }
    
    // Сохраняем точный порядок категорий без сортировки
    result.$metadata.categoryOrder.dark = semanticData.dark.categories.map((c: any) => c.name);
    
    // Обрабатываем категории в том же порядке, как они определены в данных
    semanticData.dark.categories.forEach((category: any) => {
      const categoryName = category.name.toLowerCase();
      result.semantic.dark[categoryName] = {};
      
      // Обрабатываем токены в каждой категории
      category.tokens.forEach((token: any) => {
        const tokenName = token.name.toLowerCase();
        result.semantic.dark[categoryName][tokenName] = {
          type: "color",
          value: token.reference || token.value,
          description: token.description || `Dark ${categoryName} ${tokenName}`,
        };
      });
    });
  }
  
  return result;
}; 