import React from 'react';
import Modal from './Modal';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDarkTheme?: boolean;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isDarkTheme = false
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      className={isDarkTheme ? 'dark' : ''}
      width="500px"
    >
      <div style={{ padding: '8px 0' }}>
        <p style={{ 
          fontSize: '14px',
          lineHeight: '20px',
          marginBottom: '24px',
          color: isDarkTheme ? '#e5e7eb' : '#111827'
        }}>
          {message}
        </p>

        <div style={{ 
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '8px',
          borderTop: `1px solid ${isDarkTheme ? '#3C3C3C' : '#e5e7eb'}`,
          paddingTop: '16px'
        }}>
          <button
            onClick={onClose}
            style={{
              padding: '8px 16px',
              backgroundColor: 'transparent',
              border: `1px solid ${isDarkTheme ? '#3C3C3C' : '#d1d5db'}`,
              borderRadius: '4px',
              color: isDarkTheme ? '#FFFFFF' : '#111827',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            style={{
              padding: '8px 16px',
              backgroundColor: '#18A0FB',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmModal; 