import React, { useState, useCallback } from 'react';
import { useTokensStore } from '../../../store';
import { Button } from '../../../components/ui/button';
import Modal from '../../../components/ui/Modal';
import { useExport } from '../hooks/useExport';

interface JSONExportModalProps {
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

const JSONExportModal: React.FC<JSONExportModalProps> = ({ open, onClose }) => {
  // Получаем текущую тему интерфейса
  const isDarkTheme = useTokensStore(state => state.activeTheme === 'dark');
  
  // Получаем имена тем из хранилища
  const lightThemeName = useTokensStore(state => state.global.light.themeName || 'Light');
  const darkThemeName = useTokensStore(state => state.global.dark.themeName || 'Dark');
  
  // Используем новый хук для экспорта
  const { exportToFigma } = useExport();
  
  // Состояние для хранения выбранных коллекций
  const [collections, setCollections] = useState<CollectionOption[]>([
    {
      id: 'globalColors',
      label: 'Global Colors',
      checked: true,
      themes: { light: true, dark: true }
    },
    {
      id: 'semantic',
      label: 'Semantic Tokens',
      checked: true,
      themes: { light: true, dark: true }
    },
    {
      id: 'component',
      label: 'Component Tokens',
      checked: true,
      themes: { light: true, dark: true }
    }
  ]);
  
  // Формат JSON для экспорта
  const [jsonFormat, setJsonFormat] = useState<'figma' | 'tokenStudio'>('figma');
  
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
      format: jsonFormat,
      mode: 'download' as const // Скачать JSON файл
    };
    
    // Вызываем функцию экспорта
    await exportToFigma(exportOptions);
    onClose();
  }, [collections, jsonFormat, exportToFigma, onClose]);
  
  if (!open) return null;
  
  return (
    <Modal 
      isOpen={open}
      onClose={onClose}
      title="Export JSON"
      className={isDarkTheme ? "dark" : ""}
    >
      <div style={{ padding: "8px 0" }}>
        <p style={{ fontSize: "14px", lineHeight: "20px", marginBottom: "16px" }}>
          Choose what tokens to export to JSON
        </p>
        
        <div>
          {collections.map(collection => (
            <div key={collection.id} className="collection-container">
              <div className="collection-header">
                <input
                  type="checkbox"
                  id={`json-collection-${collection.id}`}
                  checked={collection.checked}
                  onChange={(e) => handleCollectionChange(collection.id, e.target.checked)}
                />
                <label htmlFor={`json-collection-${collection.id}`} className="checkbox-label">
                  {collection.label} <span className="label-secondary">(collection)</span>
                </label>
              </div>
              
              <div className="theme-options">
                <div className="theme-checkbox">
                  <input
                    type="checkbox"
                    id={`json-${collection.id}-light`}
                    checked={collection.themes.light}
                    onChange={(e) => handleThemeChange(collection.id, 'light', e.target.checked)}
                  />
                  <label htmlFor={`json-${collection.id}-light`} className="checkbox-label">
                    {lightThemeName} <span className="label-secondary">(mode)</span>
                  </label>
                </div>
                <div className="theme-checkbox">
                  <input
                    type="checkbox"
                    id={`json-${collection.id}-dark`}
                    checked={collection.themes.dark}
                    onChange={(e) => handleThemeChange(collection.id, 'dark', e.target.checked)}
                  />
                  <label htmlFor={`json-${collection.id}-dark`} className="checkbox-label">
                    {darkThemeName} <span className="label-secondary">(mode)</span>
                  </label>
                </div>
              </div>
            </div>
          ))}
          
          <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #E5E5E5' }}>
            <div className="section-title">Format:</div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
              <div className="flex-row">
                <div className="flex-items-center">
                  <input 
                    type="radio" 
                    id="format-figma" 
                    name="format" 
                    checked={jsonFormat === 'figma'} 
                    onChange={() => setJsonFormat('figma')}
                    className="w-4 h-4"
                  />
                  <span 
                    className="checkbox-label"
                    onClick={() => setJsonFormat('figma')}
                  >
                    Figma Variables JSON
                  </span>
                </div>
              </div>
              
              <div className="flex-row">
                <div className="flex-items-center">
                  <input 
                    type="radio" 
                    id="format-tokenStudio" 
                    name="format" 
                    checked={jsonFormat === 'tokenStudio'} 
                    onChange={() => setJsonFormat('tokenStudio')}
                    className="w-4 h-4"
                  />
                  <span 
                    className="checkbox-label"
                    onClick={() => setJsonFormat('tokenStudio')}
                  >
                    Token Studio JSON
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <div className="modal-actions">
        <Button variant="secondary" size="md" isDarkTheme={isDarkTheme} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          isDarkTheme={isDarkTheme}
          onClick={handleExport}
          disabled={!collections.some(c => c.checked)}
        >
          Export JSON
        </Button>
      </div>
    </Modal>
  );
};

export default JSONExportModal; 