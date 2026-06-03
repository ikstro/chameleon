import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useTokensStore } from '../../../store';
import { Button } from '../../../components/ui/button';
import Modal from '../../../components/ui/Modal';
import { useExport } from '../../export/hooks/useExport';
import { useImport } from '../../import/hooks/useImport';

interface ImportExportModalProps {
  open: boolean;
  onClose: () => void;
}

interface CollectionOption {
  id: string;
  label: string;
  checked: boolean;
  themes: {
    light: boolean;
    dark: boolean;
  }
}

const ImportExportModal: React.FC<ImportExportModalProps> = ({ open, onClose }) => {
  // Получаем текущую тему интерфейса
  const isDarkTheme = useTokensStore(state => state.activeTheme === 'dark');
  
  // Получаем имена тем из хранилища
  const lightThemeName = useTokensStore(state => state.global.light.themeName || 'Light');
  const darkThemeName = useTokensStore(state => state.global.dark.themeName || 'Dark');
  
  // Получаем название глобальной коллекции
  const collectionName = useTokensStore(state => state.global.light.name || 'Global Colors');
  
  // Используем хуки для экспорта и импорта
  const { exportToFigma } = useExport();
  const { importJsonFile, importJsonData, isLoading, error } = useImport();
  
  // Состояние для хранения выбранных коллекций (по умолчанию активен только Global)
  const [collections, setCollections] = useState<CollectionOption[]>([
    {
      id: 'globalColors',
      label: collectionName,
      checked: true,
      themes: { light: true, dark: true }
    }
  ]);
  
  // Обновляем название коллекции при изменении в хранилище
  useEffect(() => {
    setCollections(prevCollections => 
      prevCollections.map(collection => 
        collection.id === 'globalColors'
          ? { ...collection, label: collectionName }
          : collection
      )
    );
  }, [collectionName]);
  
  // Состояние для отслеживания зоны drag-and-drop
  const [isDragging, setIsDragging] = useState(false);
  
  // Ref для input file
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  
  // Состояние для отображения результата импорта при ошибке
  const [importResult, setImportResult] = useState<{ success: boolean; message: string } | null>(null);

  // Сбрасываем результат импорта при открытии/закрытии модалки
  useEffect(() => {
    if (open) {
      setImportResult(null);
    }
  }, [open]);
  
  // Обертка для onClose с очисткой результата импорта
  const handleClose = useCallback(() => {
    // Если был успешный импорт, отправляем сообщение для выбора первой палитры
    if (importResult?.success) {
      parent.postMessage({ 
        pluginMessage: { 
          type: 'SELECT_FIRST_PALETTE'
        } 
      }, '*');
    }
    
    setImportResult(null);
    onClose();
  }, [onClose, importResult]);
  
  // Обработчик нажатия на кнопку выбора файла
  const handleSelectFile = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);
  
  // Обработчик drag-and-drop
  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!importResult?.success) {
      setIsDragging(true);
    }
  }, [importResult]);

  const handleDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!importResult?.success) {
      setIsDragging(true);
    }
  }, [importResult]);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    if (importResult?.success) return;
    
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    
    const file = files[0];
    
    // Проверяем, что файл имеет расширение .json
    if (!file.name.toLowerCase().endsWith('.json')) {
      setImportResult({
        success: false,
        message: 'Please select a JSON file'
      });
      return;
    }
    
    // Импортируем файл
    importJsonFile(file)
      .then(result => {
        if (result.success) {
          // При успешном импорте отправляем сообщение в code.ts и закрываем модалку
          parent.postMessage({
            pluginMessage: {
              type: 'IMPORT_COMPLETED'
            }
          }, '*');
          
          // Сообщение для выбора первой палитры
          parent.postMessage({ 
            pluginMessage: { 
              type: 'SELECT_FIRST_PALETTE'
            } 
          }, '*');
          
          // Закрываем модалку
          onClose();
        } else {
          // При ошибке оставляем модалку открытой и показываем сообщение об ошибке
          setImportResult(result);
        }
      })
      .catch(err => {
        setImportResult({
          success: false,
          message: err instanceof Error ? err.message : 'Failed to import JSON file'
        });
      });
  }, [importResult, importJsonFile, onClose]);
  
  // Обработчик изменения выбранного файла
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    const file = files[0];
    
    // Проверяем, что файл имеет расширение .json
    if (!file.name.toLowerCase().endsWith('.json')) {
      setImportResult({
        success: false,
        message: 'Please select a JSON file'
      });
      return;
    }
    
    try {
      // Импортируем файл
      const result = await importJsonFile(file);
      if (result.success) {
        // При успешном импорте отправляем сообщение в code.ts и закрываем модалку
        parent.postMessage({
          pluginMessage: {
            type: 'IMPORT_COMPLETED'
          }
        }, '*');
        
        // Сообщение для выбора первой палитры
        parent.postMessage({ 
          pluginMessage: { 
            type: 'SELECT_FIRST_PALETTE'
          } 
        }, '*');
        
        // Закрываем модалку
        onClose();
      } else {
        // При ошибке оставляем модалку открытой и показываем сообщение об ошибке
        setImportResult(result);
      }
    } catch (err) {
      // В случае ошибки, устанавливаем результат импорта с ошибкой
      setImportResult({
        success: false,
        message: err instanceof Error ? err.message : 'Failed to import JSON file'
      });
    }
    
    // Сбрасываем значение input, чтобы можно было выбрать тот же файл повторно
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [importJsonFile, onClose]);
  
  // Обработчик изменения выбора коллекции
  const handleCollectionChange = useCallback((collectionId: string, checked: boolean) => {
    setCollections(prevCollections => 
      prevCollections.map(collection => 
        collection.id === collectionId
          ? { 
              ...collection, 
              checked,
              themes: checked 
                ? { light: true, dark: true } 
                : { light: false, dark: false }
            }
          : collection
      )
    );
  }, []);
  
  // Обработчик изменения выбора темы для коллекции
  const handleThemeChange = useCallback((collectionId: string, theme: 'light' | 'dark', checked: boolean) => {
    setCollections(prevCollections => 
      prevCollections.map(collection => {
        if (collection.id === collectionId) {
          const newThemes = { ...collection.themes, [theme]: checked };
          // Если обе темы отключены, отключаем и саму коллекцию
          const newChecked = newThemes.light || newThemes.dark;
          return { ...collection, checked: newChecked, themes: newThemes };
        }
        return collection;
      })
    );
  }, []);
  
  // Обработчик экспорта JSON
  const handleExport = useCallback(async () => {
    // Формируем объект для экспорта на основе выбранных коллекций и тем
    const exportOptions = {
      collections: collections.reduce((acc, collection) => {
        if (collection.checked) {
          acc[collection.id] = {
            light: collection.themes.light,
            dark: collection.themes.dark
          };
        }
        return acc;
      }, {} as Record<string, { light: boolean; dark: boolean }>),
      format: 'figma' as const,
      mode: 'download' as const
    };
    
    // Вызываем функцию экспорта
    await exportToFigma(exportOptions);
    
    // Отправляем уведомление об успешном экспорте и закрываем модалку
    parent.postMessage({
      pluginMessage: {
        type: 'EXPORT_COMPLETED'
      }
    }, '*');
    
    // Закрываем модалку
    onClose();
  }, [collections, exportToFigma, onClose]);
  
  // Обработчик загрузки из Figma
  const handleImportFromFigma = useCallback(() => {
    // Здесь будет функционал загрузки из Figma
    console.log('Import from Figma');
  }, []);
  
  if (!open) return null;
  
  return (
    <Modal 
      isOpen={open}
      onClose={handleClose}
      title="Import & Export"
      className={isDarkTheme ? "dark" : ""}
      width={460}
    >
      <div style={{ padding: "0 0" }}>
        <div style={{ marginBottom: "20px" }}>
          <h3 style={{ 
            fontSize: "14px", 
            fontWeight: "normal",
            marginBottom: "20px",
            color: isDarkTheme ? "#e5e7eb" : "#111827"
          }}>
            Import tokens. You can import only those collections that correspond to the structure of our plugin.
          </h3>
          
          <div
            ref={dropZoneRef}
            onClick={!importResult?.success ? handleSelectFile : undefined}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            style={{ 
              border: `1px dashed ${isDarkTheme ? 
                (isDragging ? "#0C8CE9" : "#3C3C3C") : 
                (isDragging ? "#0C8CE9" : "#d1d5db")}`,
              borderRadius: "4px",
              padding: "16px",
              textAlign: "center",
              marginBottom: "16px",
              backgroundColor: isDarkTheme ? 
                (isDragging ? "rgba(12, 140, 233, 0.1)" : "#2C2C2C") : 
                (isDragging ? "rgba(12, 140, 233, 0.05)" : "#f9fafb"),
              cursor: !importResult?.success ? "pointer" : "default",
              height: "90px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              transition: "all 0.2s ease"
            }}
          >
            <div style={{ marginBottom: "8px" }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4C9.11 4 6.6 5.64 5.35 8.04C2.34 8.36 0 10.91 0 14C0 17.31 2.69 20 6 20H19C21.76 20 24 17.76 24 15C24 12.36 21.95 10.22 19.35 10.04ZM19 18H6C3.79 18 2 16.21 2 14C2 11.95 3.53 10.24 5.56 10.03L6.63 9.92L7.13 8.97C8.08 7.14 9.94 6 12 6C14.62 6 16.88 7.86 17.39 10.43L17.69 11.93L19.22 12.04C20.78 12.14 22 13.45 22 15C22 16.65 20.65 18 19 18ZM8 13H10.55V16H13.45V13H16L12 9L8 13Z" fill={isDarkTheme ? (isDragging ? "#0C8CE9" : "#B3B3B3") : (isDragging ? "#0C8CE9" : "#6b7280")} />
              </svg>
            </div>
            <p style={{ 
              fontSize: "14px", 
              color: isDarkTheme ? (isDragging ? "#0C8CE9" : "#B3B3B3") : (isDragging ? "#0C8CE9" : "#6b7280"),
              margin: 0,
              lineHeight: "1.4"
            }}>
              {isDragging ? 'Drop JSON file here' : 'Select or drop collection JSON.'}<br />
              Import will start automatically.
            </p>
            
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </div>
          
          {/* Показываем сообщение об ошибке импорта, если есть */}
          {importResult && !importResult.success && (
            <div 
              style={{ 
                padding: "12px 16px", 
                borderRadius: "4px", 
                backgroundColor: isDarkTheme ? "#7f1d1d" : "#fdeeee",
                color: isDarkTheme ? "#fef2f2" : "#5f2120",
                marginBottom: "16px",
                width: "100%",
                display: "flex",
                alignItems: "center"
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ marginRight: "8px" }}>
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" fill={isDarkTheme ? "#fef2f2" : "#5f2120"} />
              </svg>
              {importResult.message}
            </div>
          )}
        </div>
        
        <div style={{ 
          borderTop: `1px solid ${isDarkTheme ? "#3C3C3C" : "#e5e7eb"}`,
          paddingTop: "16px",
        }}>
          <h3 style={{ 
            fontSize: "14px", 
            fontWeight: "normal",
            marginBottom: "20px",
            color: isDarkTheme ? "#e5e7eb" : "#111827"
          }}>
            Choose what tokens to export to JSON
          </h3>
          
          <div>
            {collections.map((collection) => (
              <React.Fragment key={collection.id}>
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                    <span 
                      style={{ 
                        fontSize: '14px',
                        color: isDarkTheme ? '#e5e7eb' : '#111827',
                        fontWeight: 500
                      }}
                    >
                      {collection.label} <span style={{ color: isDarkTheme ? '#B3B3B3' : '#6b7280', fontWeight: 'normal' }}>(collection)</span> to JSON
                    </span>
                  </div>
                  
                  <div style={{ paddingLeft: '0' }}>
                    <div className="theme-checkbox" style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                      <input
                        type="checkbox"
                        id={`export-${collection.id}-light`}
                        checked={collection.themes.light}
                        onChange={(e) => handleThemeChange(collection.id, 'light', e.target.checked)}
                      />
                      <label 
                        htmlFor={`export-${collection.id}-light`}
                        style={{ 
                          fontSize: '14px',
                          color: isDarkTheme ? '#e5e7eb' : '#111827',
                          marginLeft: '0'
                        }}
                      >
                        {lightThemeName} <span style={{ color: isDarkTheme ? '#B3B3B3' : '#6b7280', fontWeight: 'normal' }}>(mode)</span>
                      </label>
                    </div>
                    
                    <div className="theme-checkbox" style={{ display: 'flex', alignItems: 'center' }}>
                      <input
                        type="checkbox"
                        id={`export-${collection.id}-dark`}
                        checked={collection.themes.dark}
                        onChange={(e) => handleThemeChange(collection.id, 'dark', e.target.checked)}
                      />
                      <label 
                        htmlFor={`export-${collection.id}-dark`}
                        style={{ 
                          fontSize: '14px',
                          color: isDarkTheme ? '#e5e7eb' : '#111827',
                          marginLeft: '0'
                        }}
                      >
                        {darkThemeName} <span style={{ color: isDarkTheme ? '#B3B3B3' : '#6b7280', fontWeight: 'normal' }}>(mode)</span>
                      </label>
                    </div>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
      
      {/* Футер модалки с кнопками */}
      <div className="modal-actions" style={{ 
        display: 'flex', 
        justifyContent: 'space-between',
        borderTop: `1px solid ${isDarkTheme ? "#3C3C3C" : "#e5e7eb"}`,
        paddingTop: "16px",
        marginTop: "16px"
      }}>
        <Button
          onClick={handleClose}
          style={{
            backgroundColor: "transparent",
            border: `1px solid ${isDarkTheme ? "#3C3C3C" : "#d1d5db"}`,
            borderRadius: "4px",
            color: isDarkTheme ? "#FFFFFF" : "#111827",
            padding: "8px 16px",
            cursor: "pointer",
            fontSize: "13px",
            fontWeight: "500"
          }}
        >
          Cancel
        </Button>
        
        <Button 
          onClick={handleExport}
          disabled={!collections.some(c => c.checked)}
          style={{
            backgroundColor: "#0C8CE9",
            color: "white",
            border: "none",
            borderRadius: "4px",
            padding: "8px 16px",
            cursor: "pointer",
            fontSize: "13px",
            fontWeight: "500"
          }}
        >
          Export JSON
        </Button>
      </div>
    </Modal>
  );
};

export default ImportExportModal; 