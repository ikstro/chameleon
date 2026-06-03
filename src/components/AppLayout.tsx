import React, { useState, useEffect, useRef } from 'react';
import { useTokensStore } from '../store';
import GlobalTokens from './GlobalTokens';
import { ThemeMode } from '../types';
import { generateDarkTheme, syncDarkTheme } from '../utils/darkThemeGenerator';
import ScrollContainer from './ScrollContainer';
import FigmaExportModal from '../modules/export/components/FigmaExportModal';
import { ImportExportModal } from '../modules/import-export';
import { TokenStudioModal } from '../modules/tokenStudio';
import { FigmaImportModal } from '../modules/import';
import ConfirmModal from './ui/ConfirmModal';

interface AppLayoutProps {
  theme: 'light' | 'dark';
  isDarkTheme: boolean;
  onClose?: () => void;
  onRefreshTheme?: () => void;
  onThemeToggle?: (theme: 'light' | 'dark') => void;
}

const AppLayout: React.FC<AppLayoutProps> = ({
  theme = 'light',
  isDarkTheme = false,
  onClose,
  onRefreshTheme,
  onThemeToggle,
}) => {
  const { setActiveTheme } = useTokensStore();
  // Используем тему из пропсов вместо локального состояния
  const activeTheme = theme;
  
  // Состояние для управления модальными окнами экспорта и импорта
  const [isFigmaExportModalOpen, setIsFigmaExportModalOpen] = useState(false);
  const [isImportExportModalOpen, setIsImportExportModalOpen] = useState(false);
  const [isTokenStudioModalOpen, setIsTokenStudioModalOpen] = useState(false);
  const [isFigmaImportModalOpen, setIsFigmaImportModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  // Добавляем состояние для тултипа Beta
  const [isBetaTooltipOpen, setIsBetaTooltipOpen] = useState(false);
  const badgeRef = useRef<HTMLDivElement>(null);
  
  // Добавляем обработчик сообщений от плагина
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { type, message, collections } = event.data.pluginMessage || {};
      
      if (type === 'CLEAR_LOCAL_STORAGE') {
        console.log('Clearing localStorage', message);
        
        // Безопасно пытаемся очистить localStorage с проверкой доступности
        try {
          if (window.localStorage) {
            localStorage.removeItem('chameleon-tokens-storage');
            console.log('localStorage cleared successfully');
          } else {
            console.log('localStorage is not available in this context');
          }
        } catch (e) {
          console.error('Failed to clear localStorage:', e);
          // Even on error we still report "success" to the plugin,
          // so that the plugin restarts correctly
          parent.postMessage({ 
            pluginMessage: { 
              type: 'STORAGE_RESET_COMPLETED',
              success: false,
              error: e?.toString()
            } 
          }, '*');
        }
        
        // Закрываем модальное окно
        setIsResetConfirmOpen(false);
      }
      
      // Обработка ответа от Figma с коллекциями
      if (type === 'FIGMA_COLLECTIONS_RESULT') {
        console.log('Received collections from Figma', collections);
        // Теперь открываем модальное окно с полученными данными
        setIsFigmaImportModalOpen(true);
      }
      
      // Обработка ошибки получения коллекций из Figma
      if (type === 'FIGMA_COLLECTIONS_ERROR') {
        console.error('Error getting Figma collections:', message);
        // Открываем модальное окно всё равно, там будет показано сообщение об отсутствии коллекций
        setIsFigmaImportModalOpen(true);
      }
    };
    
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);
  
  // Show reset confirmation modal
  const handleResetClick = () => {
    setIsResetConfirmOpen(true);
  };
  
  // Actual reset functionality
  const handleReset = () => {
    console.log('Resetting all tokens');
    
    // Используем функцию resetStore из хранилища вместо доступа к localStorage
    const { resetStore } = useTokensStore.getState();
    try {
      // Сбрасываем данные в хранилище
      const resetSuccess = resetStore();
      console.log('Store reset success:', resetSuccess);
      
      // Сообщаем о результате сброса
      parent.postMessage({ 
        pluginMessage: { 
          type: 'STORAGE_RESET_COMPLETED',
          success: true
        } 
      }, '*');
    } catch (e) {
      console.error('Failed to reset store:', e);
      
      // Сообщаем об ошибке
      parent.postMessage({ 
        pluginMessage: { 
          type: 'STORAGE_RESET_COMPLETED',
          success: false,
          error: e?.toString()
        } 
      }, '*');
    }
    
    // Также отправляем стандартное сообщение для обратной совместимости
    parent.postMessage({ 
      pluginMessage: { 
        type: 'RESET_PLUGIN_DATA',
        shouldRestart: true
      } 
    }, '*');
    
    // Закрываем модальное окно
    setIsResetConfirmOpen(false);
  };
  
  // Handle Figma export - open modal
  const handleFigmaExport = () => {
    console.log('Opening Figma export modal');
    setIsFigmaExportModalOpen(true);
    console.log('State set to:', true);
  };
  
  // Handle JSON export/import - open combined modal
  const handleImportExport = () => {
    setIsImportExportModalOpen(true);
  };
  
  // Handle Figma import - open modal
  const handleFigmaImport = () => {
    console.log('Requesting Figma collections');
    
    // Отправляем запрос на получение коллекций, но НЕ открываем модалку сразу
    // Модалка откроется только после получения ответа от Figma
    parent.postMessage({ 
      pluginMessage: { 
        type: 'GET_FIGMA_COLLECTIONS'
      } 
    }, '*');
  };
  
  // Handle theme toggle
  const handleThemeToggle = () => {
    const newTheme = activeTheme === 'light' ? 'dark' : 'light';
    setActiveTheme(newTheme);
    
    // Обновляем синхронизацию тёмных токенов при переключении темы
    // Это гарантирует, что тёмная тема всегда актуальна
    syncDarkTheme();
    
    if (onThemeToggle) onThemeToggle(newTheme);
  };
  
  // Handle TokenStudio
  const handleTokenStudio = () => {
    setIsTokenStudioModalOpen(true);
  };
  
  // Функция для показа/скрытия тултипа Beta
  const toggleBetaTooltip = () => {
    setIsBetaTooltipOpen(!isBetaTooltipOpen);
  };
  
  useEffect(() => {
    if (!isBetaTooltipOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (badgeRef.current && !badgeRef.current.contains(e.target as Node)) {
        setIsBetaTooltipOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isBetaTooltipOpen]);
  
  return (
    <>
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column',
        height: '720px',
        backgroundColor: isDarkTheme ? '#1E1E1E' : '#ffffff',
        color: isDarkTheme ? '#FFFFFF' : '#111827',
      }}>
        {/* Main content */}
        <div style={{ 
          flex: 1, 
          overflow: 'hidden', 
          display: 'flex', 
          flexDirection: 'column' 
        }}
        className="main-content"
        >
          <GlobalTokens />
        </div>
        
        {/* Footer */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderTop: `1px solid ${isDarkTheme ? '#3C3C3C' : '#e5e7eb'}`,
        }}>
          {/* Left side - Reset button with Beta badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handleResetClick}
              style={{
                padding: '8px 16px',
                backgroundColor: 'transparent',
                border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                borderRadius: '4px',
                color: isDarkTheme ? '#FFFFFF' : '#111827',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '500'
              }}
            >
              Reset
            </button>
            
            <div ref={badgeRef} onClick={toggleBetaTooltip} style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '4px 12px',
                backgroundColor: isDarkTheme ? '#FFFFFF' : '#474747',
                color: isDarkTheme ? '#474747' : '#FFFFFF',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: '500',
                cursor: 'pointer'
            }}>
                <span>Beta build</span>
                <div style={{
                    width: '1px',
                    height: '12px',
                    backgroundColor: isDarkTheme ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)'
                }} />
                <span style={{ fontSize: '12px', fontWeight: '500' }}>?</span>
                {isBetaTooltipOpen && (
                  <div style={{
                    position: 'absolute',
                    bottom: 'calc(100% + 8px)',
                    left: '0',
                    zIndex: 1000,
                    width: '300px',
                    padding: '12px',
                    backgroundColor: isDarkTheme ? '#2E2E2E' : '#ffffff',
                    border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                    borderRadius: '4px',
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                    color: isDarkTheme ? '#FFFFFF' : '#111827',
                    fontSize: '12px',
                    lineHeight: '18px',
                    whiteSpace: 'pre-line'
                  }}>
                    This plugin, its logic, and all algorithms were developed solely for my own projects and design systems. Everything you see is the result of personal research, experimentation, and taste.
                    I'll keep fixing and improving it when I have time.
                    Use at your own risk.
                  </div>
                )}
            </div>
          </div>
          
          {/* Right side - Export buttons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleImportExport}
              style={{
                padding: '8px 16px',
                backgroundColor: 'transparent',
                border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                borderRadius: '4px',
                color: isDarkTheme ? '#FFFFFF' : '#111827',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '500'
              }}
            >
              Export & Import
            </button>
            
            <button
              onClick={handleTokenStudio}
              style={{
                padding: '8px 16px',
                backgroundColor: 'transparent',
                border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                borderRadius: '4px',
                color: isDarkTheme ? '#FFFFFF' : '#111827',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '500'
              }}
            >
              Token Studio
            </button>
            
            <button
              onClick={handleFigmaImport}
              style={{
                padding: '8px 16px',
                backgroundColor: 'transparent',
                border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
                borderRadius: '4px',
                color: isDarkTheme ? '#FFFFFF' : '#111827',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '500'
              }}
            >
              Load from Figma
            </button>
            
            <button
              onClick={handleFigmaExport}
              style={{
                padding: '8px 16px',
                backgroundColor: '#0C8CE9',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '500'
              }}
            >
              Send to Figma
            </button>
          </div>
        </div>
        
        {/* Modals */}
        <div style={{ position: 'relative' }}>
          <FigmaExportModal 
            open={isFigmaExportModalOpen} 
            onClose={() => setIsFigmaExportModalOpen(false)} 
          />
          
          <ImportExportModal 
            open={isImportExportModalOpen} 
            onClose={() => setIsImportExportModalOpen(false)} 
          />
          
          <TokenStudioModal
            open={isTokenStudioModalOpen}
            onClose={() => setIsTokenStudioModalOpen(false)}
          />

          <FigmaImportModal
            open={isFigmaImportModalOpen}
            onClose={() => setIsFigmaImportModalOpen(false)}
          />
        </div>
      </div>
      
      <ConfirmModal 
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={handleReset}
        title="Reset to Default"
        message="Are you sure you want to reset all settings to default? This will delete all your tokens and restart the plugin. This action cannot be undone."
        confirmText="Reset"
        cancelText="Cancel"
        isDarkTheme={isDarkTheme}
      />
    </>
  );
};

export default AppLayout; 