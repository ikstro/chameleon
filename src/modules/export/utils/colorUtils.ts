/**
 * Функция для конвертации HEX в RGB для Figma
 * @param hex HEX-код цвета
 * @returns RGB объект с значениями от 0 до 1 как требуется для Figma
 */
export const hexToRgb = (hex: string): { r: number; g: number; b: number; a: number } => {
  // Проверка на валидность входного значения
  if (!hex || typeof hex !== 'string') {
    console.error('Invalid HEX value:', hex);
    return { r: 0, g: 0, b: 0, a: 1 }; // Возвращаем черный цвет при ошибке
  }
  
  // Убираем # если есть и пробелы
  hex = hex.replace('#', '').trim();
  
  // Подробное логирование для отладки
  console.log(`Конвертация HEX: "${hex}" (длина: ${hex.length})`);
  
  // Валидация HEX формата
  if (!/^([0-9A-F]{3}){1,2}$/i.test(hex)) {
    // Если не 3 или 6 символов HEX, логируем ошибку
    console.error('Invalid HEX format:', hex);
    
    // Проверка на другие форматы, которые могут работать
    const rgbMatch = hex.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/i);
    if (rgbMatch) {
      console.log('Найден RGB формат, конвертируем');
      const r = parseInt(rgbMatch[1], 10) / 255;
      const g = parseInt(rgbMatch[2], 10) / 255;
      const b = parseInt(rgbMatch[3], 10) / 255;
      return { r, g, b, a: 1 };
    }
    
    // Если длина меньше 6, пытаемся дополнить до 6
    if (hex.length < 6 && /^[0-9A-F]+$/i.test(hex)) {
      console.log('Пытаемся восстановить неполный HEX');
      // Дополняем до 6 символов, повторяя последний символ
      hex = hex.padEnd(6, hex[hex.length - 1]);
    } else {
      // Не удалось восстановить, возвращаем черный
      return { r: 0, g: 0, b: 0, a: 1 };
    }
  }
  
  // Преобразуем 3-символьный HEX в 6-символьный
  if (hex.length === 3) {
    hex = hex.split('').map(char => char + char).join('');
    console.log(`Преобразовано в 6-символьный HEX: ${hex}`);
  }
  
  try {
    // Проверка на валидную длину после всех преобразований
    if (hex.length !== 6) {
      console.error('Некорректная длина HEX после преобразования:', hex);
      return { r: 0, g: 0, b: 0, a: 1 };
    }
    
    // Конвертируем HEX в RGB в формате от 0 до 1 как нужно для Figma
    // Используем побитовое преобразование для более точного результата
    const r = parseInt(hex.substring(0, 2), 16) / 255;
    const g = parseInt(hex.substring(2, 4), 16) / 255;
    const b = parseInt(hex.substring(4, 6), 16) / 255;
    
    // Проверяем, что значения в допустимом диапазоне и округляем до 6 знаков после запятой
    if (isNaN(r) || isNaN(g) || isNaN(b)) {
      console.error('Failed to parse HEX:', hex);
      return { r: 0, g: 0, b: 0, a: 1 };
    }
    
    // Логируем для отладки
    console.log(`Converting HEX ${hex} to RGB:`, { r, g, b, a: 1 });
    
    // Округляем до 6 знаков после запятой для соответствия Figma API
    // и проверяем, что значения в допустимом диапазоне от 0 до 1
    return { 
      r: Math.max(0, Math.min(1, Math.round(r * 1000000) / 1000000)),
      g: Math.max(0, Math.min(1, Math.round(g * 1000000) / 1000000)), 
      b: Math.max(0, Math.min(1, Math.round(b * 1000000) / 1000000)),
      a: 1 
    };
  } catch (error) {
    console.error('Error converting HEX to RGB:', hex, error);
    return { r: 0, g: 0, b: 0, a: 1 };
  }
}; 