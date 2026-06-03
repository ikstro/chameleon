import React, { useState, useEffect, useCallback } from 'react';
import { useTokensStore } from '../../../store';
import { Button } from '../../../components/ui/button';
import Modal from '../../../components/ui/Modal';
import { useImport } from '../../import/hooks/useImport';
import { figmaService } from '../../../services/figmaService';

interface FigmaImportModalProps {
  open: boolean;
  onClose: () => void;
}

interface FigmaCollection {
  id: string;
  name: string;
  variablesCount: number;
  modes: string[];
}

const FigmaImportModal: React.FC<FigmaImportModalProps> = ({ open, onClose }) => {
  // Получаем текущую тему интерфейса
  const isDarkTheme = useTokensStore(state => state.activeTheme === 'dark');
  
  // Состояние для хранения коллекций из Figma
  const [collections, setCollections] = useState<FigmaCollection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [importResult, setImportResult] = useState<{ success: boolean; message: string } | null>(null);

  // Используем хук для импорта
  const { importJsonData } = useImport();

  // Обработчик закрытия модалки
  const handleClose = useCallback(() => {
    // Если был успешный импорт, отправляем сообщение для выбора первой палитры
    if (importResult?.success) {
      parent.postMessage({ 
        pluginMessage: { 
          type: 'SELECT_FIRST_PALETTE'
        } 
      }, '*');
    }
    
    onClose();
  }, [onClose, importResult]);

  // Эффект для обработки сообщений от плагина
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const message = event.data.pluginMessage;
      
      if (!message) return;
      
      console.log('Received message from plugin:', message);
      
      // Обработка результата получения коллекций
      if (message.type === 'FIGMA_COLLECTIONS_RESULT') {
        setCollections(message.collections);
        setIsLoading(false);
      }
      
      // Обработка ошибки получения коллекций
      if (message.type === 'FIGMA_COLLECTIONS_ERROR') {
        setImportResult({
          success: false,
          message: message.message || 'Failed to get collections'
        });
        setIsLoading(false);
      }
      
      // Обработка успешного импорта коллекции
      if (message.type === 'FIGMA_COLLECTION_IMPORTED') {
        try {
          // Импортируем данные в хранилище
          const result = importJsonData(message.data);
          setImportResult(result);
          setIsLoading(false);
          
          // Если импорт успешен, закрываем модалку и показываем тост
          if (result.success) {
            // Отправляем сообщение для выбора первой палитры перед закрытием
            parent.postMessage({ 
              pluginMessage: { 
                type: 'SELECT_FIRST_PALETTE'
              } 
            }, '*');
            
            console.log('Отправляем сообщение о завершении импорта');

            // Отправляем сообщение о завершении импорта
            parent.postMessage({ 
              pluginMessage: { 
                type: 'IMPORT_COMPLETED'
              } 
            }, '*');
            
            // Закрываем модалку
            onClose();
          }
        } catch (error) {
          setImportResult({
            success: false,
            message: error instanceof Error ? error.message : 'Failed to import collection'
          });
          setIsLoading(false);
        }
      }
      
      // Обработка ошибки импорта коллекции
      if (message.type === 'FIGMA_COLLECTION_IMPORT_ERROR') {
        setImportResult({
          success: false,
          message: message.message || 'Failed to import collection'
        });
        setIsLoading(false);
      }
    };
    
    // Добавляем обработчик событий
    window.addEventListener('message', handleMessage);
    
    // Очищаем обработчик при размонтировании
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [importJsonData, onClose]);

  // Очищаем результат импорта при открытии/закрытии модального окна
  useEffect(() => {
    if (open) {
      setImportResult(null);
      // Больше не нужно устанавливать isLoading, так как не показываем состояние загрузки
    }
  }, [open]);

  // Функция для запроса коллекций из Figma
  const fetchFigmaCollections = useCallback(() => {
    setIsLoading(true);
    
    // Отправляем сообщение в плагин для получения данных из Figma
    parent.postMessage({ 
      pluginMessage: { 
        type: 'GET_FIGMA_COLLECTIONS'
      } 
    }, '*');
    
    // Устанавливаем таймаут для случая, если ответ не придет
    setTimeout(() => {
      if (isLoading) {
        setImportResult({
          success: false,
          message: 'Timeout: No response from Figma'
        });
        setIsLoading(false);
      }
    }, 5000);
  }, [isLoading]);

  // Обработчик импорта выбранной коллекции
  const handleImport = useCallback((collectionId: string) => {
    setIsLoading(true);
    setImportResult(null);
    
    // Отправляем сообщение в плагин для импорта коллекции
    parent.postMessage({ 
      pluginMessage: { 
        type: 'IMPORT_FIGMA_COLLECTION',
        collectionId: collectionId
      } 
    }, '*');
    
    // Устанавливаем таймаут для случая, если ответ не придет
    setTimeout(() => {
      if (isLoading) {
        setImportResult({
          success: false,
          message: 'Timeout: No response from Figma'
        });
        setIsLoading(false);
      }
    }, 5000);
  }, [isLoading]);
  
  if (!open) return null;
  
  // Не показываем модалку, пока идет начальная загрузка при только что открытом окне
  // Это предотвратит мелькание загрузочной модалки
  return (
    <Modal 
      isOpen={open}
      onClose={handleClose}
      title="Load from Figma"
      width={460}
      className={isDarkTheme ? "dark" : ""}
    >
      <div style={{ padding: "0 0" }}>
        <h3 style={{ 
          fontSize: "14px", 
          fontWeight: "normal",
          marginBottom: "20px",
          color: isDarkTheme ? "#e5e7eb" : "#111827"
        }}>
          Select a collection matching our plugin's structure.
        </h3>
        
        <div>
          {collections.length === 0 ? (
            <div style={{ 
              padding: "24px", 
              textAlign: "center",
              color: isDarkTheme ? "#e5e7eb" : "#111827"
            }}>
              No collections found in Figma file
            </div>
          ) : (
            <div style={{ 
              maxHeight: "360px", 
              overflowY: "auto", 
              marginBottom: "16px",
              /* Стили для красивого скролла */
              scrollbarWidth: "thin",
              scrollbarColor: isDarkTheme ? "#3C3C3C #2C2C2C" : "#d1d5db #f3f4f6"
            }}>
              {collections.map(collection => (
                <div key={collection.id} style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 16px",
                  borderRadius: "4px",
                  marginBottom: "8px",
                  backgroundColor: isDarkTheme ? "#2C2C2C" : "#f9fafb",
                  border: `1px solid ${isDarkTheme ? "#3C3C3C" : "#e5e7eb"}`,
                }}>
                  <div>
                    <div style={{ 
                      fontSize: "14px", 
                      fontWeight: 500,
                      color: isDarkTheme ? "#e5e7eb" : "#111827",
                      marginBottom: "4px"
                    }}>
                      {collection.name}
                    </div>
                    <div style={{ 
                      fontSize: "12px", 
                      color: isDarkTheme ? "#B3B3B3" : "#6b7280"
                    }}>
                      Variables: {collection.variablesCount}, Modes: {collection.modes.join(', ')}
                    </div>
                  </div>
                  <Button
                    onClick={() => handleImport(collection.id)}
                    className="primary"
                    style={{ 
                      padding: "8px 16px",
                      fontSize: "13px",
                      height: "auto",
                      minWidth: "auto",
                      backgroundColor: "#0C8CE9",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      fontWeight: "500"
                    }}
                  >
                    Import
                  </Button>
                </div>
              ))}
            </div>
          )}
          
          {/* Результат импорта */}
          {importResult && (
            <div style={{ 
              padding: "12px 16px", 
              borderRadius: "4px", 
              backgroundColor: importResult.success 
                ? (isDarkTheme ? "#064e3b" : "#ecfdf5") 
                : (isDarkTheme ? "#7f1d1d" : "#fef2f2"),
              color: importResult.success 
                ? (isDarkTheme ? "#6ee7b7" : "#047857") 
                : (isDarkTheme ? "#fecaca" : "#dc2626"),
              marginBottom: "16px"
            }}>
              <div style={{ 
                display: "flex",
                alignItems: "center"
              }}>
                <span style={{ 
                  marginRight: "8px"
                }}>
                  {importResult.success ? (
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M8 0C3.6 0 0 3.6 0 8C0 12.4 3.6 16 8 16C12.4 16 16 12.4 16 8C16 3.6 12.4 0 8 0ZM7 11.4L3.6 8L5 6.6L7 8.6L11 4.6L12.4 6L7 11.4Z" 
                        fill={isDarkTheme ? "#6ee7b7" : "#047857"} />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M8 0C3.6 0 0 3.6 0 8C0 12.4 3.6 16 8 16C12.4 16 16 12.4 16 8C16 3.6 12.4 0 8 0ZM12 10.5L10.5 12L8 9.5L5.5 12L4 10.5L6.5 8L4 5.5L5.5 4L8 6.5L10.5 4L12 5.5L9.5 8L12 10.5Z" 
                        fill={isDarkTheme ? "#fecaca" : "#dc2626"} />
                    </svg>
                  )}
                </span>
                <span>{importResult.message}</span>
              </div>
            </div>
          )}
        </div>
        
        {/* Divider */}
        <div 
          style={{ 
            borderTop: `1px solid ${isDarkTheme ? '#3C3C3C' : '#e5e7eb'}`,
            marginTop: '16px',
            marginBottom: '16px'
          }} 
        />
        
        <div style={{ 
          display: "flex", 
          justifyContent: "flex-end",
          gap: "8px"
        }}>
          <Button 
            onClick={handleClose}
            variant="secondary"
            style={{ 
              minWidth: "80px",
              padding: "8px 16px",
              borderRadius: "4px",
              backgroundColor: "transparent",
              border: `1px solid ${isDarkTheme ? "#3C3C3C" : "#d1d5db"}`,
              color: isDarkTheme ? "#FFFFFF" : "#111827",
              fontSize: "13px",
              fontWeight: "500"
            }}
          >
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default FigmaImportModal; 