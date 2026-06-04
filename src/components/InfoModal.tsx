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
      'Chameleon turns a base color into a full set of design tokens: a shade ramp, ' +
      'an automatically derived dark theme, and an optional accessibility palette. ' +
      'When you are happy, export to Figma Variables or to JSON.',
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
      'The columns 50…900 are the shade ramp. In the control row under the table, the + on ' +
      'the right adds a shade at the end, and the × under a column removes that specific shade. ' +
      'The ramp can hold from 5 to 15 shades.',
  },
  {
    heading: 'Light & Dark themes',
    body:
      'The light theme is the source of truth — the dark theme is generated from it ' +
      'automatically. Switch the theme with the sun/moon toggle to preview the dark result; ' +
      'edits you make are applied to light and the dark theme re-derives.',
  },
  {
    heading: 'A11Y mode',
    body:
      'Toggle A11Y to rebuild every ramp on a perceived-brightness scale that keeps a ' +
      'guaranteed contrast step between neighboring shades — useful for accessible UI.',
  },
  {
    heading: 'Manual mode',
    body:
      'Toggle Manual to pin (lock) individual shades. Locked shades act as anchors and ' +
      'survive regeneration; use the ↺ on a row to clear its locks.',
  },
  {
    heading: 'Export',
    body:
      'Export JSON downloads tokens (Figma-native or Token Studio format). Send to Figma ' +
      'applies them directly as Figma Variables. Load from Figma reads existing variables ' +
      'back into the plugin.',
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
