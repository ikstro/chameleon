import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import ReactDOM from 'react-dom';
import { colord } from 'colord';
import { getColors, radius, space, font } from '../styles/tokens';
import { Toggle } from './ui/toggle';
import { IconButton } from './ui';

interface ShadeEditorPopoverProps {
  color: string;
  locked: boolean;
  /** Shade name (e.g. "200") — shown so the user knows which swatch is edited. */
  shadeName?: string;
  isDarkTheme: boolean;
  /** Bounding rect of the swatch the popover is anchored to. */
  anchorRect: DOMRect;
  /** Set a manual color (auto-locks the shade). */
  onSetColor: (color: string) => void;
  /** Toggle the shade's lock. */
  onToggleLock: () => void;
  onClose: () => void;
}

const PANEL_WIDTH = 176;
const CARET = 9; // rotated-square caret size (px)
const GAP = 8; // space between swatch and panel (room for the caret)

/**
 * Manual-mode shade editor. A compact portal popover anchored to a swatch: it
 * centers on the swatch and grows a caret pointing at it, shows the shade name,
 * and offers a native color picker, a hex field, a lock toggle and copy.
 * Editing the color auto-locks the shade (the store's setShadeColor does that).
 */
const ShadeEditorPopover: React.FC<ShadeEditorPopoverProps> = ({
  color,
  locked,
  shadeName,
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
  const [placement, setPlacement] = useState<'below' | 'above'>('below');
  const [pos, setPos] = useState({ top: anchorRect.bottom + GAP, left: anchorRect.left });

  const anchorCenterX = anchorRect.left + anchorRect.width / 2;

  // Keep the hex field in sync when the shade color changes externally.
  useEffect(() => {
    setHex(color.toUpperCase());
  }, [color]);

  // Center on the swatch; flip above when it would overflow the bottom.
  useLayoutEffect(() => {
    const panelH = panelRef.current?.offsetHeight ?? 0;
    let left = anchorCenterX - PANEL_WIDTH / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - 8 - PANEL_WIDTH));

    let nextPlacement: 'below' | 'above' = 'below';
    let top = anchorRect.bottom + GAP;
    if (top + panelH > window.innerHeight - 8) {
      nextPlacement = 'above';
      top = Math.max(8, anchorRect.top - panelH - GAP);
    }
    setPos({ top, left });
    setPlacement(nextPlacement);
  }, [anchorRect, anchorCenterX]);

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

  // Caret position within the panel, clamped so it never leaves the rounded edge.
  const caretLeft = Math.max(12, Math.min(anchorCenterX - pos.left, PANEL_WIDTH - 12));
  const caretStyle: React.CSSProperties = {
    position: 'absolute',
    width: CARET,
    height: CARET,
    left: caretLeft - CARET / 2,
    background: c.surface,
    transform: 'rotate(45deg)',
    ...(placement === 'below'
      ? { top: -CARET / 2, borderLeft: `1px solid ${c.border}`, borderTop: `1px solid ${c.border}` }
      : { bottom: -CARET / 2, borderRight: `1px solid ${c.border}`, borderBottom: `1px solid ${c.border}` }),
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
        boxShadow: '0 4px 14px rgba(0,0,0,0.14)',
        padding: space.sm,
        display: 'flex',
        flexDirection: 'column',
        gap: space.sm,
        fontFamily: font.family,
        color: c.text,
      }}
    >
      <div style={caretStyle} />

      {/* Row 1: which shade + lock */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: font.size.sm, fontWeight: font.weight.semibold }}>
          {shadeName ? `Shade ${shadeName}` : 'Shade'}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: font.size.sm, color: c.textMuted }}>{locked ? 'Locked' : 'Lock'}</span>
          <Toggle isChecked={locked} onChange={onToggleLock} isDarkTheme={isDarkTheme} />
        </div>
      </div>

      {/* Row 2: color preview + native picker, hex field, copy */}
      <div style={{ display: 'flex', alignItems: 'center', gap: space.sm }}>
        <div
          style={{
            position: 'relative',
            width: 28,
            height: 28,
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
            fontSize: font.size.md,
          }}
        />
        <IconButton
          isDarkTheme={isDarkTheme}
          size={28}
          onClick={handleCopy}
          aria-label="Copy HEX"
          title="Copy HEX"
          style={{ border: `1px solid ${c.border}`, color: copied ? c.successText : c.text }}
        >
          {copied ? (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          ) : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          )}
        </IconButton>
      </div>
    </div>,
    document.body
  );
};

export default ShadeEditorPopover;
