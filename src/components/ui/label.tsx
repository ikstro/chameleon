import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";

// Базовые стили
const labelStyles = {
  base: {
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.2,
  },
  disabled: {
    cursor: 'not-allowed',
    opacity: 0.7,
  }
};

interface LabelProps extends React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> {
  disabled?: boolean;
}

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  LabelProps
>(({ style, disabled, ...props }, ref) => {
  const combinedStyle = {
    ...labelStyles.base,
    ...(disabled ? labelStyles.disabled : {}),
    ...style,
  };

  return (
    <LabelPrimitive.Root
      ref={ref}
      style={combinedStyle}
      {...props}
    />
  );
});
Label.displayName = LabelPrimitive.Root.displayName;

export { Label }; 