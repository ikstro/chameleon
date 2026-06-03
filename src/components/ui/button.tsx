import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

// Базовые стили для кнопки
const buttonStyles = {
  base: {
    display: 'flex',
    borderRadius: '6px',
    fontWeight: 500,
    fontSize: '14px',
    border: '1px solid transparent',
    padding: '6px 12px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
  },
  variants: {
    primary: {
      backgroundColor: '#2563eb',
      color: '#ffffff',
      borderColor: 'transparent',
      '&:hover': {
        backgroundColor: '#1d4ed8',
      },
      '&:disabled': {
        opacity: 0.5,
        cursor: 'not-allowed',
      },
    },
    secondary: {
      backgroundColor: '#ffffff',
      color: '#374151',
      borderColor: '#d1d5db',
      '&:hover': {
        backgroundColor: '#f3f4f6',
      },
      '&:disabled': {
        opacity: 0.5,
        cursor: 'not-allowed',
      },
    },
    danger: {
      backgroundColor: '#ef4444',
      color: '#ffffff',
      borderColor: 'transparent',
      '&:hover': {
        backgroundColor: '#dc2626',
      },
      '&:disabled': {
        opacity: 0.5,
        cursor: 'not-allowed',
      },
    },
  },
  sizes: {
    default: {
      height: '36px',
    },
    sm: {
      height: '32px',
      fontSize: '13px',
      padding: '4px 10px',
    },
    lg: {
      height: '42px',
      fontSize: '15px',
      padding: '8px 16px',
    },
  },
};

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary:
          "border border-[#E5E5E5] bg-white text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-[#0D99FF] underline-offset-4 hover:underline",
        primary: "bg-[#0C8CE9] text-white border-0 hover:bg-[#0C8CE9]/90",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants }; 