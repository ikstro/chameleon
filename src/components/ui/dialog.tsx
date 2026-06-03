import React, { forwardRef, HTMLAttributes, ReactNode, useState, useEffect, useCallback } from "react";
import ReactDOM from "react-dom";

// Типы для компонентов
export interface DialogProps {
  children: ReactNode;
  open?: boolean; 
  onOpenChange?: (open: boolean) => void;
}

export interface DialogContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export interface DialogOverlayProps extends HTMLAttributes<HTMLDivElement> {}
export interface DialogTriggerProps extends HTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}
export interface DialogCloseProps extends HTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
}

// Создаем контекст для передачи состояния и методов
type DialogContextType = {
  open: boolean;
  onClose: () => void;
};

const DialogContext = React.createContext<DialogContextType>({
  open: false,
  onClose: () => {},
});

// Компонент Dialog
const Dialog = ({ children, open = false, onOpenChange }: DialogProps) => {
  const [isOpen, setIsOpen] = useState(open);
  
  // Синхронизируем внутреннее состояние с пропсами
  useEffect(() => {
    setIsOpen(open);
    
    // Для отладки
    console.log('Dialog isOpen updated to:', open);
  }, [open]);
  
  // Обработчик закрытия
  const handleClose = useCallback(() => {
    console.log('Dialog handleClose called');
    setIsOpen(false);
    if (onOpenChange) {
      onOpenChange(false);
    }
  }, [onOpenChange]);
  
  // Используем эффект для блокировки прокрутки при открытии модалки
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);
  
  return (
    <DialogContext.Provider value={{ open: isOpen, onClose: handleClose }}>
      {children}
    </DialogContext.Provider>
  );
};

// Компонент DialogTrigger
const DialogTrigger = forwardRef<HTMLButtonElement, DialogTriggerProps>(
  ({ children, ...props }, ref) => {
    // Используем контекст для доступа к состоянию и функции управления диалогом
    const context = React.useContext(DialogContext);
    
    if (!context) {
      throw new Error("DialogTrigger должен использоваться внутри Dialog");
    }
    
    return (
      <button 
        type="button" 
        ref={ref} 
        onClick={() => context.onClose()} // Используем метод onClose для переключения
        {...props}
      >
        {children}
      </button>
    );
  }
);

// Компонент DialogPortal
const DialogPortal: React.FC<{ children: ReactNode }> = ({ children }) => {
  // В контексте Figma плагина порталы могут не работать, 
  // поэтому просто рендерим в том же контексте
  return <>{children}</>;
};

// Компонент DialogOverlay
const DialogOverlay = forwardRef<HTMLDivElement, DialogOverlayProps>(
  ({ className = "", ...props }, ref) => {
    const { open, onClose } = React.useContext(DialogContext);
    
    if (!open) return null;
    
    return (
      <div 
        ref={ref}
        className={`fixed inset-0 z-50 bg-black/30 transition-opacity ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'} ${className}`} 
        onClick={onClose}
        {...props}
      />
    );
  }
);

// Компонент DialogContent
const DialogContent = forwardRef<HTMLDivElement, DialogContentProps>(
  ({ className = "", children, ...props }, ref) => {
    const { open, onClose } = React.useContext(DialogContext);
    
    if (!open) {
      console.log('DialogContent not rendering because open is:', open);
      return null;
    }
    
    console.log('DialogContent rendering with open:', open);
    
    return (
      <DialogPortal>
        <DialogOverlay />
        <div 
          ref={ref}
          role="dialog"
          aria-modal="true"
          className={`fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border border-[#E5E5E5] bg-white pb-0 shadow-lg sm:rounded-lg ${className}`}
          onClick={(e) => e.stopPropagation()}
          {...props}
        >
          {children}
          <button 
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 text-gray-400 hover:text-gray-500"
            aria-label="Close"
          >
            <span className="h-4 w-4 font-bold text-lg">×</span>
          </button>
        </div>
      </DialogPortal>
    );
  }
);

// Компонент DialogHeader
const DialogHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = "", ...props }, ref) => (
    <div
      ref={ref}
      className={`flex flex-col space-y-1.5 px-6 pt-4 text-center ${className}`}
      {...props}
    />
  )
);

// Компонент DialogFooter
const DialogFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className = "", ...props }, ref) => (
    <div
      ref={ref}
      className={`flex flex-row items-center justify-end space-x-2 border-t border-[#E5E5E5] px-6 py-4 ${className}`}
      {...props}
    />
  )
);

// Компонент DialogTitle
const DialogTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(
  ({ className = "", ...props }, ref) => (
    <h2
      ref={ref}
      className={`text-lg font-semibold leading-none ${className}`}
      {...props}
    />
  )
);

// Компонент DialogDescription
const DialogDescription = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(
  ({ className = "", ...props }, ref) => (
    <p
      ref={ref}
      className={`text-sm text-[#6B7280] ${className}`}
      {...props}
    />
  )
);

// Компонент DialogClose
const DialogClose = forwardRef<HTMLButtonElement, DialogCloseProps>(
  ({ className = "", children, ...props }, ref) => {
    const { onClose } = React.useContext(DialogContext);
    
    return (
      <button
        ref={ref}
        type="button"
        className={className}
        onClick={onClose}
        {...props}
      >
        {children}
      </button>
    );
  }
);

// Установка отображаемых имен
DialogTrigger.displayName = "DialogTrigger";
DialogOverlay.displayName = "DialogOverlay";
DialogContent.displayName = "DialogContent";
DialogHeader.displayName = "DialogHeader";
DialogFooter.displayName = "DialogFooter";
DialogTitle.displayName = "DialogTitle";
DialogDescription.displayName = "DialogDescription";
DialogClose.displayName = "DialogClose";

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}; 