import React from 'react';
import Modal from './Modal';
import { Button } from './button';
import { getColors, space, font } from '../../styles/tokens';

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
  isDarkTheme = false,
}) => {
  const c = getColors(isDarkTheme);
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
          fontSize: font.size.lg,
          lineHeight: '20px',
          marginBottom: space.xl,
          color: c.text,
        }}>
          {message}
        </p>

        <div style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: space.sm,
          borderTop: `1px solid ${c.border}`,
          paddingTop: space.lg,
        }}>
          <Button variant="secondary" size="md" isDarkTheme={isDarkTheme} onClick={onClose}>
            {cancelText}
          </Button>
          <Button variant="primary" size="md" isDarkTheme={isDarkTheme} onClick={onConfirm}>
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default ConfirmModal;
