import React, { useState, useRef, useEffect } from 'react';
import { colord } from 'colord';
import ReactDOM from 'react-dom';
import { checkContrastCompliance } from '../utils/contrastChecker';
import { getColors } from '../styles/tokens';
import ShadeEditorPopover from './ShadeEditorPopover';

interface ColorBoxProps {
  color: string;
  size?: 'small' | 'normal';
  isBase?: boolean;
  isLastColumn?: boolean;
  isDarkTheme?: boolean;
  adaptiveSize?: boolean;
  onColorBoxClick?: () => void;
  // Manual mode: when on, clicking opens the shade editor instead of copying,
  // and locked shades show a lock badge.
  manualMode?: boolean;
  locked?: boolean;
  /** Shade name (e.g. "200") shown in the editor so the target is clear. */
  shadeName?: string;
  onSetColor?: (color: string) => void;
  onToggleLock?: () => void;
}

// Component for rendering tooltip through portal
const Tooltip = ({ 
  content, 
  style 
}: { 
  content: string; 
  style: React.CSSProperties 
}) => {
  // Splitting content into lines
  const lines = content.split('\n');
  
  // Using portal to render tooltip outside DOM hierarchy
  // This helps avoid problems with z-index and nesting
  return ReactDOM.createPortal(
    <div style={style}>
      {lines.map((line, index) => (
        <div 
          key={index} 
          style={{ whiteSpace: 'nowrap' }}
          dangerouslySetInnerHTML={{ __html: line }}
        />
      ))}
    </div>,
    document.body
  );
};

const ColorBox: React.FC<ColorBoxProps> = ({ 
  color, 
  size = 'normal',
  isBase = false,
  isLastColumn = false,
  isDarkTheme = false,
  adaptiveSize = false,
  onColorBoxClick,
  manualMode = false,
  locked = false,
  shadeName,
  onSetColor,
  onToggleLock
}) => {
  // States
  const [showTooltip, setShowTooltip] = useState(false);
  const [showCopyNotification, setShowCopyNotification] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const [editorAnchor, setEditorAnchor] = useState<DOMRect | null>(null);
  // Manual mode is only actionable when the editing callbacks are wired in.
  const isManualEditable = manualMode && !!onSetColor && !!onToggleLock;
  
  // Refs
  const boxRef = useRef<HTMLDivElement>(null);
  
  // Parameters
  const baseBoxSize = size === 'small' ? 28 : 28; // Increasing to 28px
  // If adaptiveSize is enabled, reduce the block size
  const boxSize = adaptiveSize ? Math.max(baseBoxSize - 6, 22) : baseBoxSize;
  
  // Determining size with padding for marker
  const containerSize = boxSize + 8; // 4px on each side
  
  // Getting contrast information
  const contrastInfo = checkContrastCompliance(color);
  const c = getColors(isDarkTheme);
  const swatchBorder = isDarkTheme ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)';
  
  // Updating tooltip position when shown
  useEffect(() => {
    if (showTooltip && boxRef.current) {
      const rect = boxRef.current.getBoundingClientRect();
      
      if (isLastColumn) {
        // For last column - to the left of element
        setTooltipPosition({
          top: rect.top + rect.height / 2,
          left: rect.left - 8
        });
      } else {
        // For all others - above
        setTooltipPosition({
          top: rect.top - 8,
          left: rect.left + rect.width / 2
        });
      }
    }
  }, [showTooltip, isLastColumn]);
  
  // Function to copy color to clipboard
  const copyColorToClipboard = () => {
    try {
      // Main modern method
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(color)
          .then(() => {
            setShowCopyNotification(true);
            setTimeout(() => {
              setShowCopyNotification(false);
            }, 1500);
            console.log('Color copied:', color); // Debug log
          })
          .catch(err => {
            console.error('Error copying color via clipboard API:', err);
            // Using fallback method when error
            fallbackCopyToClipboard(color);
          });
      } else {
        // Fallback method for older browsers or contexts without clipboard API access
        fallbackCopyToClipboard(color);
      }
    } catch (error) {
      console.error('Error when copying:', error);
    }
  };
  
  // Fallback copy method via temporary input element
  const fallbackCopyToClipboard = (text: string) => {
    try {
      // Creating temporary element
      const textArea = document.createElement('textarea');
      textArea.value = text;
      
      // Hiding element visually
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      // Trying to copy text
      const successful = document.execCommand('copy');
      
      // Removing temporary element
      document.body.removeChild(textArea);
      
      if (successful) {
        console.log('Color copied via fallback method:', text);
        setShowCopyNotification(true);
        setTimeout(() => {
          setShowCopyNotification(false);
        }, 1500);
      } else {
        console.error('Failed to copy via fallback');
      }
    } catch (err) {
      console.error('Error when using fallback method:', err);
    }
  };
  
  // Styles for tooltip
  const getTooltipStyles = (): React.CSSProperties => {
    // Base styles for tooltip
    const baseStyles = {
      position: 'fixed' as 'fixed',
      padding: '4px 8px',
      borderRadius: '4px',
      fontSize: '11px',
      fontWeight: 500 as 500,
      zIndex: 9999,
      boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
      pointerEvents: 'none' as 'none'
    };
    
    // Styles for dark background always (regardless of theme)
    const themeStyles = {
      backgroundColor: 'rgba(0, 0, 0, 0.85)',
      color: 'white'
    };
    
    // Positioning depending on column
    const positionStyles = isLastColumn
      ? {
          top: `${tooltipPosition.top}px`,
          left: `${tooltipPosition.left}px`,
          transform: 'translate(-100%, -50%)',
        }
      : {
          top: `${tooltipPosition.top}px`,
          left: `${tooltipPosition.left}px`,
          transform: 'translate(-50%, -120%)',
        };
    
    return {
      ...baseStyles,
      ...themeStyles,
      ...positionStyles
    };
  };
  
  // Styles for copy notification
  const getCopyNotificationStyles = (): React.CSSProperties => {
    return {
      position: 'fixed',
      top: `${tooltipPosition.top}px`,
      left: `${tooltipPosition.left}px`,
      transform: 'translate(-50%, -120%)',
      backgroundColor: 'rgba(0, 0, 0, 0.85)',
      color: 'white',
      padding: '4px 8px',
      borderRadius: '4px',
      fontSize: '11px',
      fontWeight: 500,
      whiteSpace: 'nowrap',
      zIndex: 10000,
      boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
      animation: 'fadeInOut 1.5s ease-in-out',
      pointerEvents: 'none'
    };
  };
  
  const baseDot = isBase && (
    <div style={{
      position: 'absolute',
      width: '10px',
      height: '10px',
      borderRadius: '50%',
      backgroundColor: '#ffc133',
      border: `2px solid ${c.surface}`,
      top: '0px',
      right: '0px',
      zIndex: 2,
    }}></div>
  );

  // Lock indicator — shown only in manual mode on pinned shades.
  const lockBadge = manualMode && locked && (
    <div style={{
      position: 'absolute',
      width: '13px',
      height: '13px',
      borderRadius: '50%',
      backgroundColor: c.primary,
      border: `1.5px solid ${c.surface}`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      top: '0px',
      left: '0px',
      zIndex: 3,
    }}>
      <svg width="7" height="7" viewBox="0 0 14 14" fill="none">
        <rect x="2.5" y="6" width="9" height="6" rx="1.2" fill="#fff" />
        <path d="M4.3 6V4.4a2.7 2.7 0 0 1 5.4 0V6" stroke="#fff" strokeWidth="1.4" fill="none" />
      </svg>
    </div>
  );
  
  return (
    <>
      <div 
        style={{
          position: 'relative',
          width: `${containerSize}px`,
          height: `${containerSize}px`,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          boxSizing: 'border-box'
        }}
      >
        <div
          ref={boxRef}
          style={{
            width: `${boxSize}px`,
            height: `${boxSize}px`,
            backgroundColor: color,
            borderRadius: '0px',
            border: `1px solid ${swatchBorder}`,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            cursor: 'pointer',
            zIndex: 1,
            transition: 'none',
            boxShadow: 'none'
          }}
          onMouseEnter={() => {
            setShowTooltip(true);
          }}
          onMouseLeave={() => setShowTooltip(false)}
          onClick={(e) => {
            e.stopPropagation(); // Prevent event bubbling
            if (onColorBoxClick) {
              onColorBoxClick();
            }
            if (isManualEditable) {
              // Manual mode: open the shade editor instead of copying.
              setShowTooltip(false);
              setEditorAnchor(boxRef.current?.getBoundingClientRect() ?? null);
            } else {
              copyColorToClipboard();
            }
          }}
        />

        {baseDot}
        {lockBadge}
      </div>
      
      {/* Tooltip through portal */}
      {showTooltip && !showCopyNotification && (
        <Tooltip
          content={contrastInfo.tooltip}
          style={getTooltipStyles()}
        />
      )}
      
      {/* Copy notification through portal */}
      {showCopyNotification && (
        <Tooltip
          content={`Copied: ${color.toUpperCase()}`}
          style={getCopyNotificationStyles()}
        />
      )}
      
      {/* Manual-mode shade editor popover */}
      {isManualEditable && editorAnchor && (
        <ShadeEditorPopover
          color={color}
          locked={locked}
          shadeName={shadeName}
          isDarkTheme={isDarkTheme}
          anchorRect={editorAnchor}
          onSetColor={onSetColor!}
          onToggleLock={onToggleLock!}
          onClose={() => setEditorAnchor(null)}
        />
      )}

      {/* CSS for animation */}
      <style>
        {`
          @keyframes fadeInOut {
            0% { opacity: 0; transform: translate(-50%, -110%); }
            10% { opacity: 1; transform: translate(-50%, -120%); }
            20% { transform: translate(-50%, -125%); }
            30% { transform: translate(-50%, -120%); }
            80% { opacity: 1; transform: translate(-50%, -120%); }
            100% { opacity: 0; transform: translate(-50%, -130%); }
          }
        `}
      </style>
    </>
  );
};

export default ColorBox; 