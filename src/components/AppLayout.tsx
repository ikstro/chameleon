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
import { Button } from './ui';
import { getColors, radius, space, font } from '../styles/tokens';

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
  const c = getColors(isDarkTheme);
  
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
        backgroundColor: c.bg,
        color: c.text,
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
          padding: '10px 8px',
          borderTop: `1px solid ${c.border}`,
        }}>
          {/* Left side - Reset button with Beta badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: space.sm }}>
            <Button variant="secondary" size="md" isDarkTheme={isDarkTheme} onClick={handleResetClick}>
              Reset
            </Button>

            <div ref={badgeRef} onClick={toggleBetaTooltip} style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: space.sm,
                padding: `4px ${space.md}px`,
                backgroundColor: isDarkTheme ? '#FFFFFF' : '#474747',
                color: isDarkTheme ? '#474747' : '#FFFFFF',
                borderRadius: radius.pill,
                fontSize: font.size.sm,
                fontWeight: font.weight.medium,
                cursor: 'pointer'
            }}>
                <span>Beta build</span>
                <div style={{
                    width: '1px',
                    height: '12px',
                    backgroundColor: isDarkTheme ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)'
                }} />
                <span style={{ fontSize: font.size.sm, fontWeight: font.weight.medium }}>?</span>
                {isBetaTooltipOpen && (
                  <div style={{
                    position: 'absolute',
                    bottom: 'calc(100% + 8px)',
                    left: '0',
                    zIndex: 1000,
                    width: '300px',
                    padding: space.md,
                    backgroundColor: c.surface,
                    border: `1px solid ${c.border}`,
                    borderRadius: radius.md,
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                    color: c.text,
                    fontSize: font.size.sm,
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

          {/* Right side - Export buttons (compact: short labels + icons) */}
          <div style={{ display: 'flex', gap: space.sm }}>
            <Button variant="secondary" size="md" isDarkTheme={isDarkTheme} onClick={handleImportExport} title="Export & Import">
              ⤓ Export
            </Button>

            <Button variant="secondary" size="md" isDarkTheme={isDarkTheme} onClick={handleTokenStudio} title="Token Studio">
              Token Studio
            </Button>

            <Button variant="secondary" size="md" isDarkTheme={isDarkTheme} onClick={handleFigmaImport} title="Load from Figma">
              ⤒ Load
            </Button>

            <Button variant="primary" size="md" isDarkTheme={isDarkTheme} onClick={handleFigmaExport} title="Send to Figma">
              Send to Figma
            </Button>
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