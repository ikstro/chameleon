import React, { forwardRef, InputHTMLAttributes } from "react";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  indeterminate?: boolean;
}

const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className = "", indeterminate = false, ...props }, ref) => {
    // Используем useEffect для установки indeterminate состояния
    React.useEffect(() => {
      if (ref && 'current' in ref && ref.current) {
        ref.current.indeterminate = indeterminate;
      }
    }, [ref, indeterminate]);

    return (
      <div className="relative inline-flex items-center">
        <input
          type="checkbox"
          ref={ref}
          className={`
            w-4 h-4 
            border border-[#DADADA] 
            rounded-sm
            bg-white
            text-[#18A0FB]
            focus:ring-[#18A0FB]
            focus:ring-offset-0
            focus:ring-1
            cursor-pointer
            ${className}
          `}
          {...props}
        />
      </div>
    );
  }
);

Checkbox.displayName = "Checkbox";

export { Checkbox }; 