import { useCallback, useState } from 'react';
import { importActions } from '../utils/importActions';

/**
 * Хук для импорта токенов
 */
export const useImport = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  /**
   * Импортировать JSON файл из файловой системы
   */
  const importJsonFile = useCallback(async (file: File): Promise<{ success: boolean; message: string }> => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Чтение содержимого файла
      const text = await file.text();
      const data = JSON.parse(text);
      
      // Выполняем импорт
      const success = importActions.importFromJson(data);
      
      if (!success) {
        setError('Failed to import JSON file');
      }
      
      return { 
        success, 
        message: success ? 'JSON imported successfully!' : 'Failed to import JSON file' 
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to import file';
      setError(errorMessage);
      return { success: false, message: errorMessage };
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  /**
   * Импортировать JSON данные
   */
  const importJsonData = useCallback((data: any): { success: boolean; message: string } => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Выполняем импорт
      const success = importActions.importFromJson(data);
      
      if (!success) {
        setError('Failed to import JSON data');
      }
      
      return { 
        success, 
        message: success ? 'JSON imported successfully!' : 'Failed to import JSON data' 
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to import data';
      setError(errorMessage);
      return { success: false, message: errorMessage };
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  return {
    importJsonFile,
    importJsonData,
    isLoading,
    error
  };
}; 