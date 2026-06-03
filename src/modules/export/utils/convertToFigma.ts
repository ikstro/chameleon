import { hexToRgb } from './colorUtils';
import { useTokensStore } from '../../../store';

/**
 * Конвертирует глобальные токены в формат Figma Variables
 * @param globalData Данные глобальных токенов
 * @param themesConfig Конфигурация тем (light/dark)
 * @returns Объект в формате Figma Variables
 */
export const convertGlobalToFigmaVariables = (
  globalData: any, 
  themesConfig: { light: boolean; dark: boolean }
): Record<string, any> => {
  console.log('Starting export to Figma format');
  
  // Получаем хранилище для доступа к режиму A11Y
  const store = useTokensStore.getState();
  const isA11yMode = store.a11yMode;
  
  // Генерируем уникальные ID, но используем общий timestamp
  const timestamp = Date.now();
  const collectionId = `VariableCollectionId:${timestamp}:${Math.floor(Math.random() * 1000)}`;
  const lightModeId = `${timestamp}:0`;
  const darkModeId = `${timestamp}:1`;
  
  // Берем настоящее имя коллекции из стора
  const collectionName = globalData.light.name || "Global Colors";
  
  // Подготавливаем объект с режимами
  const modes: Record<string, string> = {};
  if (themesConfig.light) {
    modes[lightModeId] = globalData.light.themeName || "Light";
  }
  if (themesConfig.dark) {
    modes[darkModeId] = globalData.dark.themeName || "Dark";
  }
  
  // Создаем массив для переменных
  const variables: any[] = [];
  // Для хранения ID переменных
  const variableIds: string[] = [];
  
  // Создаем объект с датой экспорта и метаданными
  const result: Record<string, any> = {
    id: collectionId,
    name: collectionName,
    collectionName: collectionName,
    modes,
    variableIds,
    variables,
    exportDate: new Date().toISOString(),
    metadata: {
      version: "1.0.0",
      exportType: "chameleon-tokens",
      a11yMode: isA11yMode,
      paletteMode: isA11yMode ? "a11y" : "base",
      originalStructure: {
        lightShadeCount: 0,
        darkShadeCount: 0,
        lightPaletteCount: themesConfig.light ? globalData.light.palettes.length : 0,
        darkPaletteCount: themesConfig.dark ? globalData.dark.palettes.length : 0,
        lightPaletteOrder: themesConfig.light ? globalData.light.palettes.map((p: any) => p.name) : [],
        darkPaletteOrder: themesConfig.dark ? globalData.dark.palettes.map((p: any) => p.name) : [],
        lightShadeOrders: {},
        darkShadeOrders: {}
      }
    }
  };
  
  // Подсчитываем реальное количество шейдов, анализируя палитры
  let maxLightShadeCount = 0;
  let maxDarkShadeCount = 0;

  // Сохраняем порядок шейдов для каждой палитры и считаем реальное кол-во шейдов
  if (themesConfig.light) {
    globalData.light.palettes.forEach((palette: any) => {
      if (palette && palette.name && palette.shades) {
        const shadeNames = palette.shades.map((shade: any) => shade.name);
        result.metadata.originalStructure.lightShadeOrders[palette.name] = shadeNames;
        
        // Обновляем максимальное количество шейдов
        if (shadeNames.length > maxLightShadeCount) {
          maxLightShadeCount = shadeNames.length;
        }
      }
    });
  }
  
  if (themesConfig.dark) {
    globalData.dark.palettes.forEach((palette: any) => {
      if (palette && palette.name && palette.shades) {
        const shadeNames = palette.shades.map((shade: any) => shade.name);
        result.metadata.originalStructure.darkShadeOrders[palette.name] = shadeNames;
        
        // Обновляем максимальное количество шейдов
        if (shadeNames.length > maxDarkShadeCount) {
          maxDarkShadeCount = shadeNames.length;
        }
      }
    });
  }

  // Обновляем структуру с реальным количеством шейдов
  result.metadata.originalStructure.lightShadeCount = maxLightShadeCount;
  result.metadata.originalStructure.darkShadeCount = maxDarkShadeCount;
  
  console.log(`Экспорт: реальное количество шейдов: светлые - ${maxLightShadeCount}, темные - ${maxDarkShadeCount}`);
  
  // Создаем карту для отслеживания уже созданных переменных
  const createdVariables = new Map<string, string>();
  
  // Функция для создания ID переменной с более предсказуемым результатом
  const generateVarId = (name: string) => {
    if (createdVariables.has(name)) {
      return createdVariables.get(name) as string;
    }
    
    // Создаем ID на основе имени и timestamp для большей стабильности
    const nameHash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const id = `VariableID:${timestamp + nameHash}:${Math.floor(Math.random() * 1000)}`;
    createdVariables.set(name, id);
    return id;
  };
  
  // Создаем специальную переменную palette_mode для хранения режима
  const paletteModeVarId = generateVarId('palette_mode');
  const paletteModeVar = {
    id: paletteModeVarId,
    name: 'palette_mode',
    description: 'Service variable that stores the palette mode: base or a11y',
    type: 'STRING',
    valuesByMode: {} as Record<string, string>,
    resolvedValuesByMode: {} as Record<string, { resolvedValue: string, alias: null }>,
    scopes: ['ALL_SCOPES'],
    hiddenFromPublishing: true,
    codeSyntax: {}
  };
  
  // Добавляем значения для обоих режимов
  const paletteModeValue = isA11yMode ? 'a11y' : 'base';
  if (themesConfig.light) {
    paletteModeVar.valuesByMode[lightModeId] = paletteModeValue;
    paletteModeVar.resolvedValuesByMode[lightModeId] = {
      resolvedValue: paletteModeValue,
      alias: null
    };
  }
  if (themesConfig.dark) {
    paletteModeVar.valuesByMode[darkModeId] = paletteModeValue;
    paletteModeVar.resolvedValuesByMode[darkModeId] = {
      resolvedValue: paletteModeValue,
      alias: null
    };
  }
  
  // Добавляем переменную palette_mode в начало массива
  variables.push(paletteModeVar);
  variableIds.push(paletteModeVarId);
  
  // Собираем все палитры, сохраняя оригинальный порядок
  const allPalettes: { name: string; lightIndex?: number; darkIndex?: number }[] = [];
  
  // Сначала добавляем палитры из светлой темы
  if (themesConfig.light && globalData.light.palettes) {
    globalData.light.palettes.forEach((palette: any, index: number) => {
      if (palette && palette.name) {
        allPalettes.push({ name: palette.name, lightIndex: index });
      }
    });
  }
  
  // Затем добавляем палитры из темной темы, если их еще нет в списке
  if (themesConfig.dark && globalData.dark.palettes) {
    globalData.dark.palettes.forEach((palette: any, index: number) => {
      if (palette && palette.name) {
        const existingPalette = allPalettes.find(p => p.name === palette.name);
        if (existingPalette) {
          existingPalette.darkIndex = index;
        } else {
          allPalettes.push({ name: palette.name, darkIndex: index });
        }
      }
    });
  }
  
  // Создаем словари для быстрого доступа к палитрам по имени
  const lightPalettesMap = new Map();
  if (themesConfig.light && globalData.light.palettes) {
    globalData.light.palettes.forEach((palette: any) => {
      if (palette && palette.name) {
        lightPalettesMap.set(palette.name, palette);
      }
    });
  }
  
  const darkPalettesMap = new Map();
  if (themesConfig.dark && globalData.dark.palettes) {
    globalData.dark.palettes.forEach((palette: any) => {
      if (palette && palette.name) {
        darkPalettesMap.set(palette.name, palette);
      }
    });
  }
  
  // Обходим все палитры в порядке их определения
  allPalettes.forEach(paletteInfo => {
    const paletteName = paletteInfo.name;
    const lightPalette = lightPalettesMap.get(paletteName);
    const darkPalette = darkPalettesMap.get(paletteName);
    
    // Собираем все шейды, сохраняя оригинальный порядок
    const allShades: { name: string; lightIndex?: number; darkIndex?: number }[] = [];
    
    // Сначала добавляем шейды из светлой темы
    if (lightPalette && Array.isArray(lightPalette.shades)) {
      lightPalette.shades.forEach((shade: any, index: number) => {
        if (shade && shade.name) {
          allShades.push({ name: shade.name, lightIndex: index });
        }
      });
    }
    
    // Затем добавляем шейды из темной темы, если их еще нет в списке
    if (darkPalette && Array.isArray(darkPalette.shades)) {
      darkPalette.shades.forEach((shade: any, index: number) => {
        if (shade && shade.name) {
          const existingShade = allShades.find(s => s.name === shade.name);
          if (existingShade) {
            existingShade.darkIndex = index;
          } else {
            allShades.push({ name: shade.name, darkIndex: index });
          }
        }
      });
    }
    
    // Создаем словари для быстрого доступа к шейдам по имени
    const lightShadesMap = new Map();
    if (lightPalette && Array.isArray(lightPalette.shades)) {
      lightPalette.shades.forEach((shade: any) => {
        if (shade && shade.name) {
          lightShadesMap.set(shade.name, shade);
        }
      });
    }
    
    const darkShadesMap = new Map();
    if (darkPalette && Array.isArray(darkPalette.shades)) {
      darkPalette.shades.forEach((shade: any) => {
        if (shade && shade.name) {
          darkShadesMap.set(shade.name, shade);
        }
      });
    }
    
    // Обходим все шейды в порядке их определения
    allShades.forEach(shadeInfo => {
      const shadeName = shadeInfo.name;
      const varName = `${paletteName}/${shadeName}`;
      const lightShade = lightShadesMap.get(shadeName);
      const darkShade = darkShadesMap.get(shadeName);
      
      // Создаем переменную только если хотя бы одна тема имеет этот шейд
      if ((themesConfig.light && lightShade) || (themesConfig.dark && darkShade)) {
        const varId = generateVarId(varName);
        variableIds.push(varId);
        
        // Формируем описание с метаданными
        let description = "";
        
        // Добавляем описание в зависимости от типа цвета
        if (lightShade) {
          const hexValue = lightShade.value;
          if (hexValue) {
            if (lightShade.isBase) {
              // Для базовых цветов используем формат "Base: #HEX"
              description = `Base: ${hexValue}`;
            } else {
              // Для обычных цветов просто записываем HEX
              description = hexValue;
            }
          }
        }
        
        // Создаем объект переменной
        const variable: any = {
          id: varId,
          name: varName,
          description,
          type: "COLOR",
          valuesByMode: {},
          resolvedValuesByMode: {},
          scopes: ["ALL_SCOPES"],
          hiddenFromPublishing: false,
          codeSyntax: {}
        };
        
        // Добавляем значения для Light темы, если выбрана и есть шейд
        if (themesConfig.light && lightShade && lightShade.value) {
          const rgbValue = hexToRgb(lightShade.value);
          variable.valuesByMode[lightModeId] = rgbValue;
          variable.resolvedValuesByMode[lightModeId] = {
            resolvedValue: rgbValue,
            alias: null
          };
        }
        
        // Добавляем значения для Dark темы, если выбрана и есть шейд
        if (themesConfig.dark && darkShade && darkShade.value) {
          const rgbValue = hexToRgb(darkShade.value);
          variable.valuesByMode[darkModeId] = rgbValue;
          variable.resolvedValuesByMode[darkModeId] = {
            resolvedValue: rgbValue,
            alias: null
          };
        }
        
        // Добавляем дополнительные метаданные о шейде для последующего импорта
        variable.metadata = {
          // Отмечаем isBase только если это явно указано в свойстве isBase для светлой темы
          isBase: (lightShade && lightShade.isBase),
          originalLightHex: lightShade ? lightShade.value : null,
          originalDarkHex: darkShade ? darkShade.value : null,
          lightIndex: shadeInfo.lightIndex,
          darkIndex: shadeInfo.darkIndex,
          paletteInfo: {
            lightIndex: paletteInfo.lightIndex,
            darkIndex: paletteInfo.darkIndex
          }
        };
        
        // Добавляем переменную в массив
        variables.push(variable);
      }
    });
  });
  
  console.log(`Export completed: ${variables.length} variables exported`);
  return result;
};

/**
 * Конвертирует семантические токены в формат Figma Variables
 * @param semanticData Данные семантических токенов
 * @param themesConfig Конфигурация тем (light/dark)
 * @param globalTokensExport Экспортированные глобальные токены
 * @returns Объект в формате Figma Variables
 */
export const convertSemanticToFigmaVariables = (
  semanticData: any,
  themesConfig: { light: boolean; dark: boolean },
  globalTokensExport?: any
): Record<string, any> => {
  console.log('Starting export of Semantic Tokens to Figma format');
  
  // Генерируем уникальные ID, но используем общий timestamp для согласованности
  const timestamp = Date.now();
  const collectionId = `VariableCollectionId:${timestamp}:${Math.floor(Math.random() * 1000)}`;
  const lightModeId = `${timestamp}:0`;
  const darkModeId = `${timestamp}:1`;
  
  // Имя коллекции
  const collectionName = "Semantic Tokens";
  
  // Подготавливаем объект с режимами
  const modes: Record<string, string> = {};
  if (themesConfig.light) {
    modes[lightModeId] = "Light";
  }
  if (themesConfig.dark) {
    modes[darkModeId] = "Dark";
  }
  
  // Создаем массив для переменных
  const variables: any[] = [];
  // Для хранения ID переменных
  const variableIds: string[] = [];
  
  // Создаем объект с датой экспорта и метаданными
  const result: Record<string, any> = {
    id: collectionId,
    name: collectionName,
    collectionName: collectionName,
    modes,
    variableIds,
    variables,
    exportDate: new Date().toISOString(),
    metadata: {
      version: "1.0.0",
      exportType: "chameleon-semantic-tokens"
    }
  };

  // Создаем карту для отслеживания уже созданных переменных
  const createdVariables = new Map<string, string>();
  
  // Карта для быстрого поиска ID глобальных переменных
  const globalVarIdMap = new Map<string, string>();
  
  // Заполняем карту ID глобальных переменных
  if (globalTokensExport && globalTokensExport.variables) {
    globalTokensExport.variables.forEach((variable: any) => {
      globalVarIdMap.set(variable.name, variable.id);
    });
  }
  
  // Функция для создания ID переменной с более предсказуемым результатом
  const generateVarId = (name: string) => {
    if (createdVariables.has(name)) {
      return createdVariables.get(name) as string;
    }
    
    // Создаем ID на основе имени и timestamp для большей стабильности
    const nameHash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const id = `VariableID:${timestamp + nameHash}:${Math.floor(Math.random() * 1000)}`;
    createdVariables.set(name, id);
    return id;
  };

  // Функция для обработки ссылок на глобальные токены
  const createVariableAlias = (tokenValue: string): any => {
    // Если значение ссылается на другую переменную
    if (tokenValue.startsWith('{') && tokenValue.endsWith('}')) {
      // Извлекаем путь из строки {global.primary.500} -> global.primary.500
      const path = tokenValue.slice(1, -1);
      const parts = path.split('.');
      
      // Если это ссылка на global токен
      if (parts[0] === 'global' && parts.length === 3) {
        const paletteName = parts[1];
        const shadeName = parts[2];
        const globalVarName = `${paletteName}/${shadeName}`;
        
        // Ищем ID глобальной переменной
        const globalVarId = globalVarIdMap.get(globalVarName);
        
        if (globalVarId) {
          console.log(`Создаем алиас на глобальную переменную: ${globalVarName} с ID: ${globalVarId}`);
          // Создаем алиас на глобальную переменную с правильным форматом для Figma API
          return {
            type: "VARIABLE_ALIAS",
            id: globalVarId
          };
        } else {
          console.warn(`Не найден ID для глобальной переменной: ${globalVarName}`);
        }
      }
      
      // Если не нашли ID, возвращаем заглушку
      console.warn(`Не удалось создать алиас для: ${tokenValue}, используем заглушку`);
      return { r: 0.5, g: 0.5, b: 0.5, a: 1 };
    }
    
    // Если это HEX цвет
    if (tokenValue.startsWith('#')) {
      return hexToRgb(tokenValue);
    }
    
    // По умолчанию черный
    return { r: 0, g: 0, b: 0, a: 1 };
  };

  // Список всех категорий семантических токенов
  const categories = new Set<string>();
  
  // Собираем все имеющиеся категории из light и dark тем
  if (themesConfig.light && semanticData.light && semanticData.light.categories) {
    semanticData.light.categories.forEach((category: any) => {
      categories.add(category.name);
    });
  }
  
  if (themesConfig.dark && semanticData.dark && semanticData.dark.categories) {
    semanticData.dark.categories.forEach((category: any) => {
      categories.add(category.name);
    });
  }
  
  // Обрабатываем все категории
  categories.forEach(categoryName => {
    // Списки токенов в категории для каждой темы
    const lightTokens = new Map<string, any>();
    const darkTokens = new Map<string, any>();
    
    // Собираем токены из светлой темы
    if (themesConfig.light && semanticData.light && semanticData.light.categories) {
      const categoryData = semanticData.light.categories.find(
        (c: any) => c.name === categoryName
      );
      
      if (categoryData && categoryData.tokens) {
        categoryData.tokens.forEach((token: any) => {
          lightTokens.set(token.name, token);
        });
      }
    }
    
    // Собираем токены из темной темы
    if (themesConfig.dark && semanticData.dark && semanticData.dark.categories) {
      const categoryData = semanticData.dark.categories.find(
        (c: any) => c.name === categoryName
      );
      
      if (categoryData && categoryData.tokens) {
        categoryData.tokens.forEach((token: any) => {
          darkTokens.set(token.name, token);
        });
      }
    }
    
    // Собираем все уникальные токены из обеих тем
    const allTokenNames = new Set([...lightTokens.keys(), ...darkTokens.keys()]);
    
    // Создаем переменные для всех токенов
    allTokenNames.forEach(tokenName => {
      // Заменяем точки в имени токена на дефисы, так как Figma не принимает точки в именах переменных
      const sanitizedTokenName = tokenName.replace(/\./g, '-');
      const varName = `${categoryName}/${sanitizedTokenName}`;
      const variableId = generateVarId(varName);
      variableIds.push(variableId);
      
      const lightToken = lightTokens.get(tokenName);
      const darkToken = darkTokens.get(tokenName);
      
      // Подготовим описание на основе токенов
      const description = (lightToken?.description || darkToken?.description || '');
      
      // Создаем объект переменной
      const variable: any = {
        id: variableId,
        name: varName,
        description: description,
        type: "COLOR",
        valuesByMode: {},
        resolvedValuesByMode: {},
        scopes: ["ALL_SCOPES"],
        variableCollectionId: collectionId,
        hiddenFromPublishing: false,
        codeSyntax: {}
      };
      
      // Добавляем значения для Light темы, если выбрана и есть токен
      if (themesConfig.light && lightToken) {
        // Получаем значение токена (ссылку или прямое значение)
        const tokenValue = lightToken.value;
        if (tokenValue) {
          const colorValue = createVariableAlias(tokenValue);
          variable.valuesByMode[lightModeId] = colorValue;
          
          // Для resolvedValuesByMode используем фиктивное значение, так как
          // для алиасов это не так важно - Figma сама разрешит зависимости
          if (colorValue.type === "VARIABLE_ALIAS") {
            variable.resolvedValuesByMode[lightModeId] = {
              resolvedValue: { r: 0, g: 0, b: 0, a: 1 },
              alias: colorValue
            };
          } else {
            variable.resolvedValuesByMode[lightModeId] = {
              resolvedValue: colorValue,
              alias: null
            };
          }
        }
      }
      
      // Добавляем значения для Dark темы, если выбрана и есть токен
      if (themesConfig.dark && darkToken) {
        // Получаем значение токена (ссылку или прямое значение)
        const tokenValue = darkToken.value;
        if (tokenValue) {
          const colorValue = createVariableAlias(tokenValue);
          variable.valuesByMode[darkModeId] = colorValue;
          
          // Для resolvedValuesByMode используем фиктивное значение, так как
          // для алиасов это не так важно - Figma сама разрешит зависимости
          if (colorValue.type === "VARIABLE_ALIAS") {
            variable.resolvedValuesByMode[darkModeId] = {
              resolvedValue: { r: 0, g: 0, b: 0, a: 1 },
              alias: colorValue
            };
          } else {
            variable.resolvedValuesByMode[darkModeId] = {
              resolvedValue: colorValue,
              alias: null
            };
          }
        }
      }
      
      // Добавляем дополнительные метаданные для лучшего импорта
      variable.metadata = {
        originalLightValue: lightToken ? lightToken.value : null,
        originalDarkValue: darkToken ? darkToken.value : null,
        category: categoryName
      };
      
      // Добавляем переменную в массив
      variables.push(variable);
    });
  });
  
  console.log(`Semantic export completed: ${variables.length} variables exported`);
  return result;
};

// Функция для генерации уникального ID для Figma
function generateFigmaId(): string {
  return Math.random().toString(36).substring(2, 15) + 
         Math.random().toString(36).substring(2, 15);
} 