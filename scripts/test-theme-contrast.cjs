const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const css = readFileSync(join(__dirname, '../src/app/globals.css'), 'utf8');
const modes = ['', '[data-ui-version="new"]', '[data-ui-version="dawn"]']
  .flatMap(style => [':root' + style, ':root.dark' + style]);

function luminance(hex) {
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  const [r, g, b] = hex.slice(1).match(/../g).map(value => {
    const channel = parseInt(value, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const mode of modes) {
  const block = css.split(mode + ' {')[1].split('}')[0];
  const palette = Object.fromEntries([...block.matchAll(/--ov-([\w-]+):\s*(#[\da-f]{6});/gi)]
    .map(([, key, hex]) => [key, hex]));
  function check(foreground, background, minimum = 4.5) {
    const fg = luminance(palette[foreground]);
    const bg = luminance(palette[background]);
    const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    assert(ratio >= minimum, `${mode} ${foreground} on ${background}: ${ratio.toFixed(2)} < ${minimum}`);
    return ratio;
  }
  for (const surface of ['canvas', 'surface', 'soft']) {
    for (const ink of ['ink', 'muted', 'action', 'gold', 'success']) check(ink, surface);
  }
  check('action', 'line', 3); // Journey progress track
  check('gold', 'verse');
  check('on-action', 'action');
  check('on-action', 'success');
  check('danger', 'warning');
  check('on-danger', 'danger');
  const verse = check('verse-ink', 'verse', 7);
  const mark = check('mark-ink', 'mark', 7);
  console.log(`PASS ${mode} One Verse ${verse.toFixed(2)}:1, Mark ${mark.toFixed(2)}:1`);
}
