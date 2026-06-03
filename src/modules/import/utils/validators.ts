/**
 * Проверяет, является ли JSON данные файлом в формате Figma Variables
 * @param data Данные для проверки
 * @returns true если данные валидны, иначе false
 */
export const validateFigmaJson = (data: any): boolean => {
  try {
    console.log('Validating Figma JSON format:', data);
    
    // Проверяем базовую структуру
    if (!data || typeof data !== 'object') {
      console.error('Invalid JSON format: data is not an object');
      return false;
    }
    
    // Проверяем наличие ключевых полей для Figma Variables
    if (!data.id || !data.name || !data.modes) {
      console.error('Invalid JSON format: missing required fields (id, name, modes)');
      return false;
    }
    
    // Проверяем, что режимы существуют и правильного формата
    if (typeof data.modes !== 'object' || Object.keys(data.modes).length === 0) {
      console.error('Invalid JSON format: modes is not an object or is empty');
      return false;
    }
    
    // Проверяем наличие переменных (в старом или новом формате)
    const hasVariables = Array.isArray(data.variables) && data.variables.length > 0;
    const hasVariableIds = Array.isArray(data.variableIds) && data.variableIds.length > 0;
    
    if (!hasVariables && !hasVariableIds) {
      console.error('Invalid JSON format: neither variables nor variableIds are present');
      return false;
    }
    
    // Если есть variableIds, но нет variables, считаем это новым форматом Figma и принимаем
    if (hasVariableIds && !hasVariables) {
      console.log('Detected native Figma Variables format with variableIds');
      return true;
    }
    
    // Если есть variables, проверяем их формат
    if (hasVariables) {
      // Флаг для отслеживания наличия цветовых переменных
      let hasColorVariable = data.variables.some((variable: any) => 
        variable && 
        typeof variable === 'object' && 
        (variable.type === 'COLOR' || variable.resolvedType === 'COLOR') &&
        (variable.valuesByMode || variable.values)
      );
      
      // Если цветовых переменных нет, это может быть наш новый формат с измененной структурой
      if (!hasColorVariable) {
        console.warn('No color variables found, but accepting as valid since structure may be in alternative format');
      }
    }
    
    console.log('Figma JSON validation successful');
    return true;
  } catch (error) {
    console.error('Error validating Figma JSON:', error);
    return false;
  }
};

/**
 * Проверяет, является ли JSON данные файлом в формате Token Studio
 * @param data Данные для проверки
 * @returns true если данные валидны, иначе false
 */
export const validateTokenStudioJson = (data: any): boolean => {
  try {
    // Проверяем базовую структуру
    if (!data || typeof data !== 'object') {
      return false;
    }
    
    // Проверяем наличие ключа global, который обычно есть в Token Studio
    if (!data.global) {
      return false;
    }
    
    // Проверяем, есть ли light или dark темы
    if (!data.global.light && !data.global.dark) {
      return false;
    }
    
    // Проверяем, есть ли хотя бы один токен
    const hasTokens = (
      (data.global.light && Object.keys(data.global.light).length > 0) ||
      (data.global.dark && Object.keys(data.global.dark).length > 0)
    );
    
    if (!hasTokens) {
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Error validating Token Studio JSON:', error);
    return false;
  }
}; 