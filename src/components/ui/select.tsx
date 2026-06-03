import React, { forwardRef, SelectHTMLAttributes, OptionHTMLAttributes, useState, useEffect } from "react";

// Типы для компонентов
export type SelectValue = string | number;

// Интерфейсы для компонентов
export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> {
  value?: SelectValue;
  onValueChange?: (value: SelectValue) => void;
  placeholder?: string;
}

export interface SelectTriggerProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

export interface SelectValueProps extends React.HTMLAttributes<HTMLSpanElement> {
  placeholder?: string;
}

export interface SelectContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

export interface SelectItemProps extends React.HTMLAttributes<HTMLDivElement> {
  value: SelectValue;
}

export interface SelectGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

export interface SelectLabelProps extends React.HTMLAttributes<HTMLLabelElement> {
  children?: React.ReactNode;
}

// Контекст для передачи значений
interface SelectContextProps {
  value?: SelectValue;
  onValueChange?: (value: SelectValue) => void;
  placeholder?: string;
  id?: string;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const SelectContext = React.createContext<SelectContextProps>({
  open: false,
  setOpen: () => {},
});

// Компонент Select
const Select = forwardRef<HTMLDivElement, SelectProps>(
  ({ children, value, onValueChange, id, placeholder, ...props }, ref) => {
    const [internalValue, setInternalValue] = useState<SelectValue | undefined>(value);
    const [open, setOpen] = useState(false);
    
    // Синхронизируем внутреннее значение с пропсами
    useEffect(() => {
      setInternalValue(value);
    }, [value]);
    
    // Обработчик изменения значения
    const handleChange = (newValue: SelectValue) => {
      setInternalValue(newValue);
      if (onValueChange) {
        onValueChange(newValue);
      }
      // Закрываем выпадающий список при выборе
      setOpen(false);
    };
    
    // Создаем id для доступности
    const selectId = id || `select-${Math.random().toString(36).substring(2, 9)}`;
    
    return (
      <SelectContext.Provider 
        value={{ 
          value: internalValue, 
          onValueChange: handleChange, 
          placeholder, 
          id: selectId,
          open,
          setOpen
        }}
      >
        <div ref={ref} className="relative">
          {children}
        </div>
      </SelectContext.Provider>
    );
  }
);

// Компонент SelectTrigger (кнопка для открытия списка)
const SelectTrigger = forwardRef<HTMLDivElement, SelectTriggerProps>(
  ({ className = "", children, ...props }, ref) => {
    const { open, setOpen, id } = React.useContext(SelectContext);
    
    return (
      <div
        ref={ref}
        className={`flex h-9 w-full items-center justify-between rounded-md border border-[#E5E5E5] bg-white px-3 py-2 text-sm cursor-pointer ${className}`}
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={id}
        id={`${id}-trigger`}
        role="combobox"
        {...props}
      >
        {children}
        <svg
          width="10"
          height="6"
          viewBox="0 0 10 6"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4 opacity-50"
        >
          <path
            d="M1 1L5 5L9 1"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }
);

// Компонент SelectValue (отображение выбранного значения)
const SelectValue = forwardRef<HTMLSpanElement, SelectValueProps>(
  ({ className = "", placeholder, ...props }, ref) => {
    const { value } = React.useContext(SelectContext);
    
    return (
      <span
        ref={ref}
        className={`block truncate ${value ? '' : 'text-[#B3B3B3]'} ${className}`}
        {...props}
      >
        {value !== undefined ? String(value) : (placeholder || "Select an option")}
      </span>
    );
  }
);

// Компонент SelectContent (выпадающий список)
const SelectContent = forwardRef<HTMLDivElement, SelectContentProps>(
  ({ className = "", children, ...props }, ref) => {
    const { open, id } = React.useContext(SelectContext);
    
    if (!open) return null;
    
    // Добавляем обработчик клика вне компонента для закрытия
    React.useEffect(() => {
      const handleClickOutside = (e: MouseEvent) => {
        const target = e.target as Node;
        const select = document.getElementById(`${id}-trigger`);
        const content = document.getElementById(`${id}-content`);
        
        if (select && content && !select.contains(target) && !content.contains(target)) {
          const { setOpen } = React.useContext(SelectContext);
          setOpen(false);
        }
      };
      
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }, [id]);
    
    return (
      <div
        ref={ref}
        className={`absolute z-50 min-w-[8rem] overflow-hidden rounded-md border border-[#E5E5E5] bg-white p-1 shadow-md mt-1 w-full ${className}`}
        id={`${id}-content`}
        role="listbox"
        {...props}
      >
        {children}
      </div>
    );
  }
);

// Компонент SelectItem (опция выпадающего списка)
const SelectItem = forwardRef<HTMLDivElement, SelectItemProps>(
  ({ className = "", value, children, ...props }, ref) => {
    const { value: selectedValue, onValueChange } = React.useContext(SelectContext);
    const isSelected = selectedValue === value;
    
    // Обработчик клика по опции
    const handleClick = () => {
      if (value !== undefined && onValueChange) {
        onValueChange(value);
      }
    };
    
    return (
      <div
        ref={ref}
        className={`relative flex cursor-pointer select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none hover:bg-[#F3F4F6] ${isSelected ? 'bg-[#F3F4F6]' : ''} ${className}`}
        role="option"
        aria-selected={isSelected}
        data-value={String(value)}
        onClick={handleClick}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            handleClick();
            e.preventDefault();
          }
        }}
        {...props}
      >
        <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
          {isSelected && (
            <svg
              width="10"
              height="8"
              viewBox="0 0 10 8"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
            >
              <path
                d="M9 1L3.5 7L1 4.27273"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>
        {children || value}
      </div>
    );
  }
);

// Вспомогательные компоненты
const SelectGroup = forwardRef<HTMLDivElement, SelectGroupProps>(
  ({ className = "", ...props }, ref) => (
    <div ref={ref} className={`px-1 py-1 ${className}`} role="group" {...props} />
  )
);

const SelectLabel = forwardRef<HTMLLabelElement, SelectLabelProps>(
  ({ className = "", ...props }, ref) => (
    <label ref={ref} className={`px-2 py-1.5 text-sm font-semibold ${className}`} {...props} />
  )
);

const SelectSeparator = forwardRef<HTMLHRElement, React.HTMLAttributes<HTMLHRElement>>(
  ({ className = "", ...props }, ref) => (
    <hr ref={ref} className={`-mx-1 my-1 h-px bg-[#E5E5E5] ${className}`} {...props} />
  )
);

// Установка отображаемых имен
Select.displayName = "Select";
SelectTrigger.displayName = "SelectTrigger";
SelectValue.displayName = "SelectValue";
SelectContent.displayName = "SelectContent";
SelectItem.displayName = "SelectItem";
SelectGroup.displayName = "SelectGroup";
SelectLabel.displayName = "SelectLabel";
SelectSeparator.displayName = "SelectSeparator";

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
}; 