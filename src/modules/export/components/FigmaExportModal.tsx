import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useTokensStore } from '../../../store';
import { Button } from '../../../components/ui/button';
import Modal from '../../../components/ui/Modal';
import { useExport } from '../hooks/useExport';

interface FigmaExportModalProps {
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

const FigmaExportModal: React.FC<FigmaExportModalProps> = ({ open, onClose }) => {
  // Получаем текущую тему интерфейса
  const isDarkTheme = useTokensStore(state => state.activeTheme === 'dark');
  
  // Получаем имена тем из хранилища
  const lightThemeName = useTokensStore(state => state.global.light.themeName || 'Light');
  const darkThemeName = useTokensStore(state => state.global.dark.themeName || 'Dark');
  
  // Получаем название глобальной коллекции
  const collectionName = useTokensStore(state => state.global.light.name || 'Global Colors');
  
  // Используем новый хук для экспорта
  const { exportToFigma } = useExport();
  
  // Состояние для хранения выбранных коллекций
  const [collections, setCollections] = useState<CollectionOption[]>([
    {
      id: 'globalColors',
      label: collectionName,
      checked: true,
      themes: { light: true, dark: true }
    }
  ]);
  
  // Ref для чекбоксов, чтобы задавать indeterminate состояние
  const checkboxRefs = useRef<Record<string, HTMLInputElement | null>>({});
  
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
  
  // Проверка состояния indeterminate для группы (когда выбран только один режим)
  const isCollectionIndeterminate = (collection: CollectionOption) => {
    return collection.checked && 
           ((collection.themes.light && !collection.themes.dark) || 
            (!collection.themes.light && collection.themes.dark));
  };
  
  // Обновляем indeterminate состояние для чекбоксов
  useEffect(() => {
    collections.forEach(collection => {
      const isIndeterminate = isCollectionIndeterminate(collection);
      const checkbox = checkboxRefs.current[collection.id];
      if (checkbox) {
        checkbox.indeterminate = isIndeterminate;
      }
    });
  }, [collections]);
  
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
  
  // Обработчик экспорта в Figma
  const handleExport = useCallback(() => {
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
      mode: 'apply' as const // Только применить к Figma
    };
    
    // Вызываем функцию экспорта
    exportToFigma(exportOptions);
    onClose();
  }, [collections, exportToFigma, onClose]);
  
  if (!open) return null;
  
  return (
    <Modal 
      isOpen={open}
      onClose={onClose}
      title="Send to Figma"
      className={isDarkTheme ? "dark" : ""}
      width={460}
    >
      <div style={{ padding: "8px 0" }}>
        <p style={{ fontSize: "14px", lineHeight: "20px", marginBottom: "16px" }}>
          Choose how you want to export your tokens to Figma
        </p>
        
        <div>
          {collections.map((collection) => (
            <React.Fragment key={collection.id}>
              <div className="collection-container" style={{ marginBottom: '12px' }}>
                <div className="collection-header" style={{ marginBottom: '8px' }}>
                  <span className="checkbox-label" style={{ fontWeight: 500, marginLeft: '0' }}>
                    {collection.label} <span className="label-secondary" style={{ color: isDarkTheme ? '#B3B3B3' : '#6B7280', fontWeight: 'normal' }}>(collection)</span>
                  </span>
                </div>
                
                <div className="theme-options" style={{ paddingLeft: '0' }}>
                  <div className="theme-checkbox" style={{ marginBottom: '8px', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="checkbox"
                      id={`${collection.id}-light`}
                      checked={collection.themes.light}
                      onChange={(e) => handleThemeChange(collection.id, 'light', e.target.checked)}
                    />
                    <label htmlFor={`${collection.id}-light`} className="checkbox-label">
                      {lightThemeName} <span className="label-secondary" style={{ color: isDarkTheme ? '#B3B3B3' : '#6B7280' }}>(mode)</span>
                    </label>
                  </div>
                  <div className="theme-checkbox" style={{ display: 'flex', alignItems: 'center' }}>
                    <input
                      type="checkbox"
                      id={`${collection.id}-dark`}
                      checked={collection.themes.dark}
                      onChange={(e) => handleThemeChange(collection.id, 'dark', e.target.checked)}
                    />
                    <label htmlFor={`${collection.id}-dark`} className="checkbox-label">
                      {darkThemeName} <span className="label-secondary" style={{ color: isDarkTheme ? '#B3B3B3' : '#6B7280' }}>(mode)</span>
                    </label>
                  </div>
                </div>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
      
      <div 
        className="modal-actions" 
        style={{ 
          marginTop: '16px', 
          paddingTop: '16px', 
          borderTop: `1px solid ${isDarkTheme ? '#3C3C3C' : '#e5e7eb'}`,
          display: 'flex',
          justifyContent: 'space-between'
        }}
      >
        <button 
          className="secondary"
          onClick={onClose}
          style={{
            fontSize: '13px',
            fontWeight: '500'
          }}
        >
          Cancel
        </button>
        <Button 
          onClick={handleExport}
          disabled={!collections.some(c => c.checked)}
          className="primary"
          style={{
            fontSize: '13px',
            fontWeight: '500'
          }}
        >
          Export
        </Button>
      </div>
    </Modal>
  );
};

export default FigmaExportModal; 