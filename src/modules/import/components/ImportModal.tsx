import React, { useCallback, useRef, useState } from 'react';
import { useTokensStore } from '../../../store';
import Modal from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/button';
import { useImport } from '../hooks/useImport';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
}

const ImportModal: React.FC<ImportModalProps> = ({ open, onClose }) => {
  // Получаем текущую тему интерфейса
  const isDarkTheme = useTokensStore(state => state.activeTheme === 'dark');
  
  // Используем хук для импорта
  const { importJsonFile, isLoading, error } = useImport();
  
  // Ref для input file
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Состояние для отображения результата
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  
  // Обработчик нажатия на кнопку выбора файла
  const handleSelectFile = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);
  
  // Обработчик изменения выбранного файла
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    const file = files[0];
    
    // Проверяем, что файл имеет расширение .json
    if (!file.name.toLowerCase().endsWith('.json')) {
      setResult({
        success: false,
        message: 'Please select a JSON file'
      });
      return;
    }
    
    // Импортируем файл
    const importResult = await importJsonFile(file);
    setResult(importResult);
    
    // Если импорт успешен, закрываем модальное окно через некоторое время
    if (importResult.success) {
      setTimeout(() => {
        onClose();
        // Сбрасываем состояние после закрытия
        setTimeout(() => setResult(null), 300);
      }, 1500);
    }
    
    // Сбрасываем значение input, чтобы можно было выбрать тот же файл повторно
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [importJsonFile, onClose]);
  
  if (!open) return null;
  
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Import JSON"
      className={isDarkTheme ? "dark" : ""}
    >
      <div style={{ padding: "24px 0" }}>
        <p style={{ fontSize: "14px", lineHeight: "20px", marginBottom: "24px", textAlign: "center" }}>
          Select a Figma Variables or Token Studio JSON file to import
        </p>
        
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          
          <Button
            onClick={handleSelectFile}
            disabled={isLoading}
            className="primary"
            style={{ padding: "8px 24px", marginBottom: "16px" }}
          >
            {isLoading ? 'Importing...' : 'Select JSON File'}
          </Button>
          
          {result && (
            <div 
              style={{ 
                padding: "12px 16px", 
                borderRadius: "4px", 
                backgroundColor: result.success ? "#edf7ed" : "#fdeeee",
                color: result.success ? "#1e4620" : "#5f2120",
                marginTop: "16px",
                width: "100%"
              }}
            >
              {result.message}
            </div>
          )}
          
          {error && !result && (
            <div 
              style={{ 
                padding: "12px 16px", 
                borderRadius: "4px", 
                backgroundColor: "#fdeeee",
                color: "#5f2120",
                marginTop: "16px",
                width: "100%"
              }}
            >
              {error}
            </div>
          )}
        </div>
      </div>
      
      <div className="modal-actions">
        <button 
          className="secondary"
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </Modal>
  );
};

export default ImportModal; 