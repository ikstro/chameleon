import { colord, extend } from 'colord';
import mixPlugin from 'colord/plugins/mix';
import { ColorShade } from '../types';

// Perceptual (LAB) mixing for smooth interpolation between anchors.
extend([mixPlugin]);

/**
 * Applies per-shade manual "locks" to a freshly generated shade ramp.
 *
 * Manual mode lets the user pin any shade to a hand-picked color. Pinned shades
 * become anchors; unlocked shades between two anchors are re-interpolated
 * (perceptual LAB mix) so the ramp passes smoothly through the pinned points.
 * Anchors are the ramp ends (first/last), the base shade, and every locked shade.
 *
 * Lock state + manual value are carried over from `previous` by matching shade
 * `name` ('50','100',… are stable across shade-count changes). When nothing is
 * locked, `generated` is returned untouched — zero regression for the default
 * generation path.
 *
 * Only segments with at least one LOCKED endpoint are re-interpolated; segments
 * between two unlocked anchors keep their algorithmic values. So locking just the
 * dark edge reshapes only the half of the ramp near it, leaving the rest as the
 * algorithm produced it.
 *
 * @param generated The fresh algorithmic ramp (light or dark).
 * @param previous  The prior ramp to read lock state + manual colors from.
 */
export function applyLockedShades(
  generated: ColorShade[],
  previous?: ColorShade[]
): ColorShade[] {
  // Collect manual colors of locked shades from the previous ramp, keyed by name.
  const lockedByName = new Map<string, string>();
  if (previous) {
    for (const shade of previous) {
      if (shade.locked) lockedByName.set(shade.name, shade.value);
    }
  }

  // Fast path: no locks → the ramp is purely algorithmic, nothing to do.
  if (lockedByName.size === 0) return generated;

  // Merge lock state into the generated ramp (override locked values).
  const shades: ColorShade[] = generated.map(shade =>
    lockedByName.has(shade.name)
      ? { ...shade, value: lockedByName.get(shade.name)!, locked: true }
      : { ...shade, locked: false }
  );

  const lockedIndices = shades
    .map((shade, index) => (shade.locked ? index : -1))
    .filter(index => index >= 0);

  // A locked name may no longer exist after a shade-count reduction.
  if (lockedIndices.length === 0) return shades;

  // Anchors: ends + base + every lock, sorted and de-duplicated.
  const last = shades.length - 1;
  const baseIndex = shades.findIndex(shade => shade.isBase);
  const anchorSet = new Set<number>([0, last, ...lockedIndices]);
  if (baseIndex >= 0) anchorSet.add(baseIndex);
  const anchors = Array.from(anchorSet).sort((a, b) => a - b);

  const isLocked = (index: number) => shades[index].locked === true;

  // Re-interpolate unlocked shades only inside segments that touch a lock.
  for (let k = 0; k < anchors.length - 1; k++) {
    const a = anchors[k];
    const b = anchors[k + 1];
    if (!isLocked(a) && !isLocked(b)) continue;

    const colorA = colord(shades[a].value);
    const colorB = shades[b].value;
    for (let i = a + 1; i < b; i++) {
      const ratio = (i - a) / (b - a);
      shades[i] = { ...shades[i], value: colorA.mix(colorB, ratio).toHex() };
    }
  }

  return shades;
}
