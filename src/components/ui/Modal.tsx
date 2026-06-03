import React, { useEffect, useRef } from 'react';
import './Modal.css';

type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  width?: string | number;
  height?: string | number;
  className?: string;
};

const Modal: React.FC<ModalProps> = ({ 
  isOpen, 
  onClose, 
  children, 
  title,
  width = 'auto',
  height = 'auto',
  className = ''
}) => {
  const modalRef = useRef<HTMLDivElement>(null);

  // Закрытие по Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden'; // Блокируем скролл
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = ''; // Возвращаем скролл
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div 
        className={`modal ${className}`}
        onClick={e => e.stopPropagation()}
        ref={modalRef}
        style={{ width, height: 'auto', maxHeight: '90vh', overflow: 'auto' }}
      >
        {title && <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>}
        {!title && <button className="modal-close" onClick={onClose}>×</button>}
        <div className="modal-content">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Modal; 