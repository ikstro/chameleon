import React, { createContext, useContext, forwardRef, HTMLAttributes, InputHTMLAttributes } from "react";

// Context для передачи значения и обработчика изменений
type RadioGroupContextType = {
  name?: string;
  value?: string;
  onChange?: (value: string) => void;
};

const RadioGroupContext = createContext<RadioGroupContextType>({});

// Интерфейсы для компонентов
export interface RadioGroupProps extends HTMLAttributes<HTMLDivElement> {
  value?: string;
  defaultValue?: string;
  name?: string;
  onValueChange?: (value: string) => void;
}

export interface RadioGroupItemProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  value: string;
}

// Компонент RadioGroup
const RadioGroup = forwardRef<HTMLDivElement, RadioGroupProps>(
  ({ className = "", value, defaultValue, onValueChange, name, ...props }, ref) => {
    // Состояние для неконтролируемого компонента
    const [internalValue, setInternalValue] = React.useState(defaultValue);
    
    // Функция обработки изменения
    const handleChange = React.useCallback(
      (newValue: string) => {
        if (onValueChange) {
          onValueChange(newValue);
        } else {
          setInternalValue(newValue);
        }
      },
      [onValueChange]
    );
    
    // Используем контролируемое или неконтролируемое значение
    const currentValue = value !== undefined ? value : internalValue;
    
    return (
      <RadioGroupContext.Provider
        value={{
          name,
          value: currentValue,
          onChange: handleChange,
        }}
      >
        <div ref={ref} className={`grid gap-2 ${className}`} {...props} />
      </RadioGroupContext.Provider>
    );
  }
);

// Компонент RadioGroupItem
const RadioGroupItem = forwardRef<HTMLInputElement, RadioGroupItemProps>(
  ({ className = "", id, value, ...props }, ref) => {
    const { name, value: groupValue, onChange } = useContext(RadioGroupContext);
    const itemId = id || `radio-${value}`;
    
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.checked) {
        onChange?.(value);
      }
    };
    
    return (
      <div className="relative flex items-center">
        <input
          type="radio"
          id={itemId}
          ref={ref}
          name={name}
          value={value}
          checked={value === groupValue}
          onChange={handleChange}
          className={`appearance-none h-4 w-4 rounded-full border border-[#E5E5E5] bg-white cursor-pointer
            checked:border-[#18A0FB] 
            focus:outline-none focus:ring-1 focus:ring-[#18A0FB] 
            disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
          {...props}
        />
        <div 
          className={`absolute left-1 top-1 h-2 w-2 rounded-full pointer-events-none 
            ${value === groupValue ? 'bg-[#18A0FB]' : 'hidden'}`}
        />
      </div>
    );
  }
);

RadioGroup.displayName = "RadioGroup";
RadioGroupItem.displayName = "RadioGroupItem";

export { RadioGroup, RadioGroupItem }; 