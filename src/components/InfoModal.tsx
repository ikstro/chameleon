import React from 'react';
import Modal from './ui/Modal';
import { Button } from './ui';
import { getColors, space, font } from '../styles/tokens';

interface InfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkTheme?: boolean;
}

/**
 * In-plugin instruction / "how to use" modal. Offline, self-contained.
 * All copy lives here in one place — edit the SECTIONS array to expand the guide.
 */
const SECTIONS: { heading: string; body: string }[] = [
  {
    heading: 'Overview',
    body:
      'Chameleon turns one base color into a full token set: a shade ramp, an ' +
      'auto-derived dark theme, and an optional accessibility layout. Colors are computed ' +
      'in the OKLab color space, so the steps look evenly spaced to the eye. Export to ' +
      'Figma Variables or to JSON when you are ready.',
  },
  {
    heading: 'Palettes',
    body:
      'Each row is a color palette. Edit its name, pick a base color, or type a HEX value. ' +
      'Use "Add Palette" to create a new one and the × on the right of a row to delete it.',
  },
  {
    heading: 'Shades',
    body:
      'The columns 50…900 are the shade ramp. In the control row, the + on the right adds a ' +
      'shade at the end and the × under a column removes that specific one. The ramp can ' +
      'hold from 5 to 15 shades; past the tenth, names continue 1000, 1100, 1200…',
  },
  {
    heading: 'How it works (OKLab)',
    body:
      'Shades are placed along an OKLab lightness scale, which is perceptually uniform — ' +
      'so each step reads as an equal jump in brightness. Toward the light end the color ' +
      'fades to a clean tint; toward the dark end it stays rich. Neighbors always keep a ' +
      'guaranteed minimum step and the ramp stays strictly ordered light→dark, with no ' +
      'muddy or duplicate shades. Your base color is kept exactly as entered.',
  },
  {
    heading: 'Light & Dark themes',
    body:
      'The light theme is the source of truth — the dark theme is generated from it ' +
      'automatically: the lightness scale is flipped (the light and dark ends swap) while ' +
      'each shade keeps its hue and stays a touch richer. Switch with the sun/moon toggle ' +
      'to preview the dark result; edits apply to light and the dark theme re-derives.',
  },
  {
    heading: 'A11Y mode',
    body:
      'Off: the base color sits at shade 500 (the classic "brand color is 500"). On: the ' +
      'base moves to the shade that matches its real brightness — a light yellow lands near ' +
      '100, a deep blue near 700 — for a more honest, accessible ramp. Both modes use the ' +
      'same OKLab engine.',
  },
  {
    heading: 'Manual mode',
    body:
      'Toggle Manual to edit and pin (lock) individual shades. Click a swatch to set a ' +
      'custom color — this locks it. Only locked shades (plus the two ends of the ramp) ' +
      'act as anchors; everything between them re-flows around your locks, so you can ' +
      'reshape the whole scale freely, even across the middle. The base-color dot shows ' +
      'only while the center swatch still matches your base color — once a lock or a ' +
      're-flow changes that value, the dot disappears. Locks are kept separately for ' +
      'light and dark; use the ↺ on a row to clear that row\'s locks.',
  },
  {
    heading: 'Export to Figma',
    body:
      '"Send to Figma" writes the tokens straight into the file as Figma Variables ' +
      '(collections with light/dark modes). Pick which tiers and themes to include in the ' +
      'dialog.',
  },
  {
    heading: 'Export / import JSON',
    body:
      '"Export JSON" downloads your tokens (Figma-native or Token Studio format) and can ' +
      're-import them later. "Token Studio" gives the Token Studio-shaped JSON to copy or ' +
      'download.',
  },
  {
    heading: 'Load & Reset',
    body:
      '"Load" reads existing Figma variable collections back into the plugin (A11Y mode and ' +
      'shade names are restored). "Reset" clears all palettes and restarts the plugin at ' +
      'its defaults.',
  },
  {
    heading: 'Names & round-trip',
    body:
      'Import matches tokens by name, so a clean round-trip needs the names to line up: the ' +
      'collection name, the theme names (Light/Dark), the palette names, and the shade names ' +
      '(50…900). On re-import or Load, anything whose name still matches is updated in place; ' +
      'anything renamed comes in as a new entry instead of overwriting the old one. Keep these ' +
      'names consistent to reload your tokens cleanly (theme matching is loose — a mode just ' +
      'needs "light" or "dark" in its name).',
  },
];

const InfoModal: React.FC<InfoModalProps> = ({ isOpen, onClose, isDarkTheme = false }) => {
  const c = getColors(isDarkTheme);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="How to use Chameleon"
      className={isDarkTheme ? 'dark' : ''}
      width="560px"
    >
      <div style={{ padding: '8px 0' }}>
        {SECTIONS.map((s) => (
          <div key={s.heading} style={{ marginBottom: space.lg }}>
            <h3
              style={{
                fontSize: font.size.lg,
                fontWeight: font.weight.medium,
                margin: `0 0 ${space.xs}px`,
                color: c.text,
              }}
            >
              {s.heading}
            </h3>
            <p
              style={{
                fontSize: font.size.md,
                lineHeight: '20px',
                margin: 0,
                color: c.textMuted,
              }}
            >
              {s.body}
            </p>
          </div>
        ))}

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: space.sm,
            borderTop: `1px solid ${c.border}`,
            paddingTop: space.lg,
          }}
        >
          <Button variant="secondary" size="md" isDarkTheme={isDarkTheme} onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default InfoModal;
