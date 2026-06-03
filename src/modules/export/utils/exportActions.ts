import { useTokensStore } from '../../../store';
import { convertGlobalToFigmaVariables, convertSemanticToFigmaVariables } from './convertToFigma';
import { convertGlobalToTokenStudio, convertSemanticToTokenStudio } from './convertToTokenStudio';
import { generateDarkTheme } from '../../../utils/darkThemeGenerator';

/**
 * Функции для экспорта токенов
 */
export const exportActions = {
  /**
   * Экспорт токенов в Figma или в формате JSON
   */
  exportToFigma: (options?: { 
    collections?: Record<string, { light: boolean; dark: boolean }> | Record<string, boolean>;
    format?: 'figma' | 'tokenStudio';
    mode?: 'apply' | 'download';
  }) => {
    // Обновляем темную тему перед экспортом, чтобы данные всегда были актуальны
    generateDarkTheme();
    
    // Добавляем задержку, чтобы убедиться, что данные полностью обновились
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        // Получаем свежее состояние после обновления темной темы
        const store = useTokensStore.getState();
        
        // Нормализуем коллекции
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
        
        // Создаем массив для сбора всех экспортируемых коллекций
        const collections: Record<string, any>[] = [];
        
        // Обрабатываем Global Colors
        if (normalizedCollections.globalColors && (normalizedCollections.globalColors.light || normalizedCollections.globalColors.dark)) {
          if (format === 'figma') {
            // Конвертируем глобальные токены в формат Figma Variables
            const globalData = convertGlobalToFigmaVariables(store.global, normalizedCollections.globalColors);
            collections.push(globalData);
          } else if (format === 'tokenStudio') {
            // В формате Token Studio объединяем все в один объект
            let exportData = convertGlobalToTokenStudio(store.global, normalizedCollections.globalColors);
            
            // Добавляем Semantic Tokens если выбраны
            if (normalizedCollections.semantic && (normalizedCollections.semantic.light || normalizedCollections.semantic.dark)) {
              const semanticTokensData = convertSemanticToTokenStudio(store.semantic, normalizedCollections.semantic);
              
              // Объединяем с существующими данными экспорта
              exportData.$metadata.tokenSetOrder = [
                ...exportData.$metadata.tokenSetOrder || [],
                ...semanticTokensData.$metadata.tokenSetOrder || []
              ];
              
              // Объединяем метаданные категорий
              if (semanticTokensData.$metadata.categoryOrder) {
                exportData.$metadata.categoryOrder = semanticTokensData.$metadata.categoryOrder;
              }
              
              // Добавляем семантические токены в результат
              exportData.semantic = semanticTokensData.semantic;
            }
            
            // Скачиваем или отправляем в Figma
            handleExportData(exportData, format, mode);
            resolve();
            return;
          }
        }
        
        // Обработка Semantic Tokens - создаем отдельную коллекцию
        if (normalizedCollections.semantic && (normalizedCollections.semantic.light || normalizedCollections.semantic.dark)) {
          if (format === 'figma') {
            // Найдем глобальные токены, если они были экспортированы
            const globalData = collections.find(data => 
              data.metadata?.exportType === "chameleon-tokens" || 
              data.name === "Global Colors" || 
              data.name.toLowerCase().includes('global')
            );
            
            // Конвертируем семантические токены в формат Figma Variables как отдельную коллекцию
            const semanticData = convertSemanticToFigmaVariables(
              store.semantic, 
              normalizedCollections.semantic,
              globalData // Передаем глобальные токены для создания алиасов
            );
            collections.push(semanticData);
          }
        }
        
        // Обработка Component Tokens
        if (normalizedCollections.component && (normalizedCollections.component.light || normalizedCollections.component.dark)) {
          // TODO: Реализовать экспорт для Component Tokens как отдельную коллекцию
        }
        
        // Если у нас есть коллекции для экспорта
        if (collections.length > 0) {
          // Отправляем каждую коллекцию отдельно
          for (const collectionData of collections) {
            handleExportData(collectionData, format, mode);
          }
        } else {
          console.error('Нет данных для экспорта');
        }
        
        resolve();
      }, 100); // Задержка для обеспечения обновления состояния
    });
  }
};

// Вспомогательная функция для обработки экспорта данных
function handleExportData(exportData: Record<string, any>, format: 'figma' | 'tokenStudio', mode: 'apply' | 'download') {
  // Определяем имя файла в зависимости от формата
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  
  // Получаем имя коллекции из данных для добавления в имя файла
  const collectionName = exportData.name ? exportData.name.replace(/\s+/g, '-').toLowerCase() : '';
  let filename = format === 'figma' 
    ? `figma-native-variables-${collectionName}-${dateStr}.json` 
    : `token-studio-${collectionName}-${dateStr}.json`;
  
  // Если выбран режим применения напрямую к Figma
  if (mode === 'apply') {
    try {
      // Глубокое клонирование объекта для избежания проблем с передачей ссылок
      const safeData = JSON.parse(JSON.stringify(exportData));
      console.log('Отправка данных в Figma:', Object.keys(safeData));
      
      // Отправляем сообщение в плагин
      parent.postMessage({ 
        pluginMessage: { 
          type: 'EXPORT_TO_FIGMA',
          variables: safeData,
          format: format
        } 
      }, '*');
    } catch (error) {
      console.error('Ошибка при отправке данных в Figma:', error);
      // Создаем резервный файл JSON в случае ошибки отправки
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `fallback-${filename}`;
      document.body.appendChild(a);
      a.click();
      
      // Очищаем ресурсы
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
    }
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
} 