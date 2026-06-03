import React, { useEffect, useState } from 'react';
import AppLayout from './AppLayout';
import { useTokensStore } from '../store';
import { ThemeMode } from '../types';

const SimpleApp: React.FC = () => {
  // Используем тему из хранилища
  const { activeTheme } = useTokensStore();
  
  // Слушаем сообщения от плагина
  useEffect(() => {
    const messageHandler = (event: MessageEvent) => {
      const message = event.data.pluginMessage;
      
      if (!message) return;
      
      console.log('Получено сообщение от плагина:', message);
    };
    
    // Добавляем слушателя
    window.addEventListener('message', messageHandler);
    
    // Удаляем слушателя при размонтировании
    return () => window.removeEventListener('message', messageHandler);
  }, []);
  
  // Функция для закрытия плагина
  const closePlugin = () => {
    parent.postMessage({ 
      pluginMessage: { type: 'CLOSE_PLUGIN' } 
    }, '*');
  };
  
  // Функция для переключения темы (уведомление плагина о смене темы)
  const handleThemeToggle = () => {
    parent.postMessage({ 
      pluginMessage: { 
        type: 'THEME_CHANGED', 
        theme: activeTheme
      } 
    }, '*');
  };
  
  // Рендерим основной интерфейс
  return (
    <AppLayout 
      theme={activeTheme}
      isDarkTheme={activeTheme === 'dark'}
      onClose={closePlugin}
      onThemeToggle={handleThemeToggle}
    />
  );
};

export default SimpleApp; 