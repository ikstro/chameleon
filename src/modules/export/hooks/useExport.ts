import { useCallback } from 'react';
import { exportActions } from '../utils/exportActions';

/**
 * Хук для экспорта токенов
 */
export const useExport = () => {
  /**
   * Экспортировать токены в Figma
   */
  const exportToFigma = useCallback(async (options?: {
    collections?: Record<string, { light: boolean; dark: boolean }> | Record<string, boolean>;
    format?: 'figma' | 'tokenStudio';
    mode?: 'apply' | 'download';
  }) => {
    return await exportActions.exportToFigma(options);
  }, []);

  return {
    exportToFigma
  };
}; 