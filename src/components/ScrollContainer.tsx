import React, { ReactNode, CSSProperties } from 'react';

interface ScrollContainerProps {
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
  horizontal?: boolean;
  vertical?: boolean;
}

const ScrollContainer: React.FC<ScrollContainerProps> = ({ 
  children, 
  style = {}, 
  className = '',
  horizontal = false,
  vertical = true
}) => {
  const scrollStyle: CSSProperties = {
    ...style,
    overflowY: vertical ? 'auto' : 'hidden',
    overflowX: horizontal ? 'auto' : 'hidden',
    position: 'relative',
    height: '100%',
  };
  
  return (
    <div 
      className={`scroll-container ${className}`}
      style={scrollStyle}
    >
      {children}
    </div>
  );
};

export default ScrollContainer; 