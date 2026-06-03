import { useState, useEffect } from 'react';
import figmaService, { MessageType } from '../services/figmaService';

type FigmaTheme = 'light' | 'dark';

interface UseThemeResult {
  theme: FigmaTheme;
  isDarkTheme: boolean;
  isLightTheme: boolean;
  refreshTheme: () => void;
}

/**
 * Хук для работы с темой Figma
 */
export function useTheme(): UseThemeResult {
  const [theme, setTheme] = useState<FigmaTheme>('light');

  // Функция для обновления темы
  const refreshTheme = () => {
    // Отправляем запрос на получение текущей темы
    figmaService.sendMessage({ type: MessageType.GET_THEME });
  };

  useEffect(() => {
    // Настраиваем слушателя сообщений от Figma
    const removeListener = figmaService.setupMessageListener((msg) => {
      // Обработка сообщения с текущей темой
      if (msg.type === 'CURRENT_THEME' && msg.theme) {
        setTheme(msg.theme);
      }
    });

    // Запрашиваем текущую тему при монтировании
    refreshTheme();

    // Настраиваем периодический запрос темы для отслеживания изменений
    const intervalId = setInterval(() => {
      refreshTheme();
    }, 2000); // Запрашивать каждые 2 секунды

    // Удаляем слушателя и интервал при размонтировании
    return () => {
      removeListener();
      clearInterval(intervalId);
    };
  }, []);

  return {
    theme,
    isDarkTheme: theme === 'dark',
    isLightTheme: theme === 'light',
    refreshTheme
  };
}

export default useTheme; 