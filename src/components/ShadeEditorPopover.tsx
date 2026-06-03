import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import ReactDOM from 'react-dom';
import { colord } from 'colord';
import { getColors, radius, space, font } from '../styles/tokens';
import { Toggle } from './ui/toggle';
import { Button } from './ui';

interface ShadeEditorPopoverProps {
  color: string;
  locked: boolean;
  isDarkTheme: boolean;
  /** Bounding rect of the swatch the popover is anchored to. */
  anchorRect: DOMRect;
  /** Set a manual color (auto-locks the shade). */
  onSetColor: (color: string) => void;
  /** Toggle the shade's lock. */
  onToggleLock: () => void;
  onClose: () => void;
}

const PANEL_WIDTH = 200;

/**
 * Manual-mode shade editor. A small portal popover anchored to a swatch with a
 * native color picker, a hex field, a Lock/Unlock toggle, and a Copy button.
 * Editing the color auto-locks the shade (the store's setShadeColor does that).
 */
const ShadeEditorPopover: React.FC<ShadeEditorPopoverProps> = ({
  color,
  locked,
  isDarkTheme,
  anchorRect,
  onSetColor,
  onToggleLock,
  onClose,
}) => {
  const c = getColors(isDarkTheme);
  const panelRef = useRef<HTMLDivElement>(null);
  const [hex, setHex] = useState(color.toUpperCase());
  const [copied, setCopied] = useState(false);
  const [pos, setPos] = useState({ top: anchorRect.bottom + 6, left: anchorRect.left });

  // Keep the hex field in sync when the shade color changes externally.
  useEffect(() => {
    setHex(color.toUpperCase());
  }, [color]);

  // Place below the swatch; flip above / clamp horizontally to stay on screen.
  useLayoutEffect(() => {
    const panelH = panelRef.current?.offsetHeight ?? 0;
    let top = anchorRect.bottom + 6;
    if (top + panelH > window.innerHeight - 8) {
      top = Math.max(8, anchorRect.top - panelH - 6);
    }
    let left = anchorRect.left;
    if (left + PANEL_WIDTH > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - 8 - PANEL_WIDTH);
    }
    setPos({ top, left });
  }, [anchorRect]);

  // Close on outside click / Escape.
  useEffect(() => {
    const handleDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const commitHex = (raw: string) => {
    let value = raw.trim();
    if (!value.startsWith('#') && /^[0-9A-Fa-f]{3,8}$/.test(value)) value = '#' + value;
    const parsed = colord(value);
    if (parsed.isValid()) onSetColor(parsed.toHex());
    else setHex(color.toUpperCase());
  };

  const handleCopy = () => {
    try {
      navigator.clipboard?.writeText(color);
    } catch {
      /* clipboard may be unavailable; ignore */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return ReactDOM.createPortal(
    <div
      ref={panelRef}
      onClick={e => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        width: PANEL_WIDTH,
        zIndex: 10001,
        background: c.surface,
        border: `1px solid ${c.border}`,
        borderRadius: radius.md,
        boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
        padding: space.md,
        display: 'flex',
        flexDirection: 'column',
        gap: space.sm,
        fontFamily: font.family,
        color: c.text,
      }}
    >
      {/* Color preview + native picker, with hex field */}
      <div style={{ display: 'flex', alignItems: 'center', gap: space.sm }}>
        <div
          style={{
            position: 'relative',
            width: 32,
            height: 32,
            flexShrink: 0,
            border: `1px solid ${c.border}`,
            background: color,
            overflow: 'hidden',
          }}
        >
          <input
            type="color"
            value={colord(color).toHex()}
            onChange={e => onSetColor(e.target.value)}
            style={{ opacity: 0, width: '100%', height: '100%', cursor: 'pointer', border: 'none' }}
          />
        </div>
        <input
          className="cham-input"
          value={hex}
          onChange={e => setHex(e.target.value)}
          onBlur={e => commitHex(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') commitHex((e.target as HTMLInputElement).value);
          }}
          style={{
            flex: 1,
            minWidth: 0,
            height: 28,
            padding: `0 ${space.sm}px`,
            boxSizing: 'border-box',
            background: c.surface,
            color: c.text,
            border: `1px solid ${c.border}`,
            borderRadius: radius.md,
            fontFamily: font.family,
            fontSize: font.size.lg,
          }}
        />
      </div>

      {/* Lock / Unlock */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: font.size.md, fontWeight: font.weight.medium }}>
          {locked ? 'Locked' : 'Lock'}
        </span>
        <Toggle isChecked={locked} onChange={onToggleLock} isDarkTheme={isDarkTheme} />
      </div>

      {/* Copy */}
      <Button variant="secondary" size="sm" isDarkTheme={isDarkTheme} fullWidth onClick={handleCopy}>
        {copied ? 'Copied' : 'Copy HEX'}
      </Button>
    </div>,
    document.body
  );
};

export default ShadeEditorPopover;
