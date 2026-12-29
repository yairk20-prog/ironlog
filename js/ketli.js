/* ==========================================================================
   ketli.js — קטלי, the kettlebell who lives on the home screen.

   Drawn flat, without outlines: each part has a base tone, a shadow on its
   underside and a highlight where light falls. The arms are real shapes
   (deltoid, biceps, triceps, a forearm that tapers to the wrist), not thick
   lines, and they carry the mood: one flexed and one on the hip when she is
   happy, both pumped when proud, hanging when she is thirsty or tired.
   What she wears comes with the level (game.stageOf).
   ========================================================================== */

const NS = 'http://www.w3.org/2000/svg';
const C = {
  base: '#FF7A1F', shade: '#E35A08', deep: '#BC4300', light: '#FFA254', shine: '#FFD0A0',
  ink: '#2A1420', white: '#FFFFFF', tongue: '#FF6B7E', blush: '#FF4A4A',
  band: '#2F6BFF', bandShade: '#1E4BC4', shoe: '#3A3550', sole: '#D9D4EA'
};

/* ---------- arms: drawn for the right side, mirrored for the left ---------- */

const FLEX = 'M-10 -11 C-3 -21 12 -21 16 -12 C19 -27 37 -28 40 -14 C38 -22 37 -31 38 -39 L51 -39 C59 -31 62 -13 57 1 C54 10 46 12 39 10 C28 18 8 18 -10 12 Z';
const PUMP = 'M-10 -12 C-2 -24 13 -24 17 -14 C19 -34 41 -35 43 -15 C39 -23 37 -31 38 -39 L52 -39 C62 -31 65 -12 59 3 C56 12 47 14 40 12 C28 22 8 21 -10 13 Z';
const HANG = 'M-10 -11 C4 -19 17 -11 18 3 C21 15 18 24 19 33 C19 40 17 45 16 50 L5 50 C2 43 2 36 2 30 C0 21 -4 14 -10 10 Z';
const HIP = 'M-10 -11 C3 -21 17 -14 23 -3 C32 5 40 14 39 21 C38 30 27 35 13 42 L4 32 C12 28 18 24 19 21 C15 16 4 14 -10 11 Z';

const fist = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})">
  <path d="M-13 -3 C-14 -13 -7 -16 1 -16 C10 -16 14 -12 14 -4 C14 6 10 10 1 10 C-8 10 -12 6 -13 -3Z" fill="${C.light}"/>
  <path d="M-13 -1 C-12 6 -8 10 1 10 C10 10 14 6 14 -3 C10 4 -6 5 -13 -1Z" fill="${C.base}"/>
  <path d="M-5 -15 v7 M2 -16 v7 M8.500 -14.500 v6" stroke="${C.shade}" stroke-width="2" stroke-linecap="round" fill="none"/>
</g>`;

function arm(pose, wrist) {
  if (pose === 'hang') {
    return `<path d="${HANG}" fill="${C.base}"/><path d="M2 30 C2 36 2 43 5 50 L10 50 C8 38 8 22 -2 8 L-10 10 C-4 14 0 21 2 30Z" fill="${C.shade}"/>
      ${wrist ? `<rect x="3" y="42" width="16" height="8" rx="3" fill="${C.band}"/>` : ''}
      <path d="M2 53 C1 47 20 47 20 54 C20 63 16 67 11 67 C5 67 2 62 2 53Z" fill="${C.light}"/>`;
  }
  if (pose === 'hip') {
    return `<path d="${HIP}" fill="${C.base}"/><path d="M39 21 C38 30 27 35 13 42 L9 37 C22 31 30 27 31 20 C31 14 28 9 24 4 C32 8 40 14 39 21Z" fill="${C.shade}"/>
      <path d="M0 -12 C7 -14 13 -10 16 -5" stroke="${C.light}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  }
  const big = pose === 'pump';
  return `<path d="${big ? PUMP : FLEX}" fill="${C.base}"/>
    <path d="${big ? 'M59 3 C56 12 47 14 40 12 C28 22 8 21 -10 13 L-10 5 C8 12 26 12 38 4 C46 6 54 4 61 -8 C61 -4 60 0 59 3Z' : 'M57 1 C54 10 46 12 39 10 C28 18 8 18 -10 12 L-10 5 C8 10 26 9 37 2 C45 4 53 2 59 -9 C59 -5 58 -2 57 1Z'}" fill="${C.shade}"/>
    <path d="${big ? 'M23 -24 C26 -29 34 -29 37 -23' : 'M23 -18 C26 -22 32 -22 35 -17'}" stroke="${C.light}" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="${big ? 'M-1 -16 C4 -19 9 -18 12 -15' : 'M-1 -14 C4 -17 8 -16 11 -13'}" stroke="${C.light}" stroke-width="3.500" stroke-linecap="round" fill="none"/>
    <path d="M40 -14 C41 -9 40 -5 37 -2" stroke="${C.deep}" stroke-width="2.200" stroke-linecap="round" fill="none" opacity=".7"/>
    ${wrist ? `<rect x="36" y="-43" width="17" height="9" rx="3.500" fill="${C.band}"/><rect x="36" y="-38" width="17" height="4" rx="2" fill="${C.bandShade}"/>` : ''}
    ${fist(43, -49, -8)}`;
}

/* ---------- the face, around (100, 108) ---------- */

const EYE_L = 83, EYE_R = 117, EYE_Y = 106;
const eyePair = (draw) => draw(EYE_L, 1) + draw(EYE_R, -1);
const roundEye = (w, h) => (x, s) => `<rect x="${x - w / 2}" y="${EYE_Y - h / 2}" width="${w}" height="${h}" rx="${w / 2}" fill="${C.white}"/>
  <g class="k-pupil"><rect x="${x - 7 + s * 1.5}" y="${EYE_Y - 8}" width="14" height="18" rx="7" fill="${C.ink}"/>
  <circle cx="${x + 2 + s * 1.5}" cy="${EYE_Y - 3}" r="3.400" fill="${C.white}"/><circle cx="${x - 2.500 + s * 1.5}" cy="${EYE_Y + 5}" r="1.500" fill="${C.white}"/></g>`;
const arcEye = (x) => `<path d="M${x - 10} ${EYE_Y + 4} Q${x} ${EYE_Y - 13} ${x + 10} ${EYE_Y + 4}" stroke="${C.ink}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
const shutEye = (x) => `<path d="M${x - 10} ${EYE_Y} Q${x} ${EYE_Y + 9} ${x + 10} ${EYE_Y}" stroke="${C.ink}" stroke-width="4.500" stroke-linecap="round" fill="none"/>`;
/* a heavy lid: the eye, with the top covered in body colour */
const lidEye = (x, s) => `${roundEye(23, 27)(x, s)}<path d="M${x - 13} ${EYE_Y - 15} h26 v14 h-26z" fill="${C.base}"/><path d="M${x - 11.500} ${EYE_Y - 1} h23" stroke="${C.deep}" stroke-width="3.500" stroke-linecap="round"/>`;

const brow = (l, r) => `<path d="${l}" stroke="${C.deep}" stroke-width="5" stroke-linecap="round" fill="none"/><path d="${r}" stroke="${C.deep}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
const BROWS = {
  up: brow('M74 86 Q82 81 90 85', 'M110 83 Q119 78 127 84'),
  fierce: brow('M72 85 L91 92', 'M128 85 L109 92'),
  worry: brow('M73 90 Q80 84 90 84', 'M127 90 Q120 84 110 84'),
  none: ''
};
const MOUTHS = {
  grin: `<path d="M84 125 Q100 130 117 123 Q116 143 101 143 Q86 143 84 125Z" fill="${C.ink}"/><path d="M87 127 Q101 131 114 126 L113.500 130 Q101 134 88 131Z" fill="${C.white}"/><path d="M92 139 Q101 133 110 138 Q106 143 101 143 Q95 143 92 139Z" fill="${C.tongue}"/>`,
  smirk: `<path d="M88 128 Q101 138 115 125" stroke="${C.ink}" stroke-width="4.500" stroke-linecap="round" fill="none"/>`,
  teeth: `<rect x="84" y="124" width="33" height="14" rx="6" fill="${C.ink}"/><path d="M87 127 h27 v3.500 h-27z M87 132 h27 v3 h-27z" fill="${C.white}"/>`,
  dry: `<path d="M87 133 Q92 126 98 131 T109 131 Q112 128 115 131" stroke="${C.ink}" stroke-width="4.500" stroke-linecap="round" fill="none"/>`,
  drool: `<path d="M89 126 Q101 122 112 126 Q113 141 101 141 Q89 141 89 126Z" fill="${C.ink}"/><path d="M93 137 Q101 131 109 137 Q105 141 101 141 Q96 141 93 137Z" fill="${C.tongue}"/><path class="k-drop" d="M112 134 q5 8 0 12 q-6 -3 0 -12Z" fill="#8FDBFF"/>`,
  snooze: `<path d="M95 131 Q101 126 107 131 Q107 138 101 138 Q95 138 95 131Z" fill="${C.ink}"/>`,
  calm: `<path d="M91 129 Q100 135 110 128" stroke="${C.ink}" stroke-width="4.500" stroke-linecap="round" fill="none"/>`
};

/* mood → eyes, brows, mouth, left arm, right arm (as seen), tilt */
const MOODS = {
  happy: [roundEye(23, 28), 'none', 'grin', 'hip', 'flex', 2],
  eager: [roundEye(24, 30), 'up', 'grin', 'flex', 'flex', 0],
  proud: [arcEye, 'up', 'grin', 'pump', 'pump', -2],
  party: [arcEye, 'none', 'grin', 'pump', 'pump', 0],
  fire: [roundEye(23, 25), 'fierce', 'teeth', 'pump', 'pump', 0],
  thirsty: [lidEye, 'worry', 'dry', 'hang', 'hang', 3],
  hungry: [roundEye(24, 29), 'worry', 'drool', 'hip', 'hang', 2],
  sleepy: [shutEye, 'none', 'snooze', 'hang', 'hang', -4],
  chill: [lidEye, 'none', 'smirk', 'hip', 'hip', 2]
};

const star = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="k-conf" d="M0 -10 Q2 -3 9 -3 Q4 2 6 9 Q0 5 -6 9 Q-4 2 -9 -3 Q-2 -3 0 -10Z" fill="#FFD23F"/></g>`;
const bit = (x, y, r, col) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect class="k-conf" x="-4" y="-3" width="8" height="6" rx="1.500" fill="${col}"/></g>`;
const EXTRAS = {
  proud: star(12, 22, 1) + star(190, 14, 0.8),
  party: bit(14, 24, 20, '#3BA4FF') + bit(40, 8, -30, '#2BE08A') + bit(162, 8, 35, '#FF5FA2') + bit(188, 24, -15, '#FFD23F') + bit(4, 60, 40, '#FFD23F') + bit(198, 62, 10, '#A77BFF'),
  thirsty: '<path class="k-drop" d="M146 76 q9 12 2 18 q-11 0 -8 -10 q2 -4 6 -8Z" fill="#7FD3FF"/>',
  sleepy: '<path class="k-z" d="M146 58 h12 l-12 13 h12" stroke="#C9B8FF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path class="k-z k-z2" d="M166 36 h9 l-9 10 h9" stroke="#C9B8FF" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  fire: '<path class="k-flame" d="M100 -6 C104 4 118 8 116 22 C114 32 86 32 84 22 C83 14 89 12 90 6 C93 9 95 10 96 12 C98 6 97 0 100 -6Z" fill="#FFB020"/><path class="k-flame" d="M101 10 C103 16 109 18 107 24 C105 29 95 29 93 24 C92 19 99 17 101 10Z" fill="#FFE68A"/>'
};

const BODY = 'M100 64 C130 64 149 84 149 111 C149 132 140 147 126 153 C120 155 80 155 74 153 C60 147 51 132 51 111 C51 84 70 64 100 64Z';

/* What she wears now, so she looks the same on every screen. Set at start
   from the last level seen, and again whenever home works the level out. */
let wearing = 0;
export const dress = (stage) => { wearing = stage; };

let uid = 0;
/** Ketli as an SVG element, for a mood and a stage (0–5, what she wears). */
export function ketli(mood = 'happy', stage = wearing) {
  const [eyes, brows, mouth, armL, armR, tilt] = MOODS[mood] || MOODS.happy;
  const id = `ketli${++uid}`;
  const wrist = stage >= 2;
  const place = (pose, side) => `<g transform="translate(${side > 0 ? 144 : 56} 108) scale(${side} 1)"><g class="${pose === 'flex' || pose === 'pump' ? 'k-arm' : ''}">${arm(pose, wrist)}</g></g>`;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-12 -8 224 188');
  svg.setAttribute('class', `ketli k-${mood}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <defs><clipPath id="${id}"><path d="${BODY}"/></clipPath></defs>
    ${stage >= 4 ? '<path d="M66 84 C40 104 30 142 34 170 Q48 162 60 170 Q80 162 100 170 Q120 162 140 170 Q152 162 166 170 C170 142 160 104 134 84Z" fill="#7A4DFF"/><path d="M66 84 C40 104 30 142 34 170 Q42 165 50 166 C48 140 54 112 70 90Z M134 84 C160 104 170 142 166 170 Q158 165 150 166 C152 140 146 112 130 90Z" fill="#5C33D6"/>' : ''}
    <path d="M76 146 h17 v18 h-17z M107 146 h17 v18 h-17z" fill="${C.deep}"/>
    <path d="M66 171 C65 161 74 158 84 158 C92 158 95 162 95 171Z M134 171 C135 161 126 158 116 158 C108 158 105 162 105 171Z" fill="${C.shoe}"/>
    <path d="M64 170 h32 v2 a3 3 0 0 1 -3 3 h-26 a3 3 0 0 1 -3 -3z M104 170 h32 v2 a3 3 0 0 1 -3 3 h-26 a3 3 0 0 1 -3 -3z" fill="${C.sole}"/>
    <g transform="rotate(${tilt} 100 160)">
      ${place(armL, -1)}${place(armR, 1)}
      <path d="M70 84 C58 52 68 25 100 25 C132 25 142 52 130 84" fill="none" stroke="${C.deep}" stroke-width="18" stroke-linecap="round"/>
      <path d="M67 66 C63 44 75 27 100 27 C112 27 121 31 127 38" fill="none" stroke="${C.shade}" stroke-width="10" stroke-linecap="round"/>
      <path d="M74 38 C80 29 90 25 101 25" fill="none" stroke="${C.light}" stroke-width="4.500" stroke-linecap="round"/>
      ${stage >= 5 ? '<path d="M79 18 L75 -4 L89 5 L100 -7 L111 5 L125 -4 L121 18 Q100 23 79 18Z" fill="#FFD23F"/><path d="M79 18 L78 11 Q100 16 122 11 L121 18 Q100 23 79 18Z" fill="#E5A800"/><circle cx="100" cy="8" r="3.500" fill="#FF4F7B"/>' : ''}
      <path d="${BODY}" fill="${C.base}" stroke="${C.deep}" stroke-width="3.500" paint-order="stroke"/>
      <g clip-path="url(#${id})">
        <path d="M149 78 C152 128 122 146 48 138 L48 160 H156 V78Z" fill="${C.shade}"/>
        <path d="M61 96 C64 82 74 73 88 71" stroke="${C.shine}" stroke-width="7" stroke-linecap="round" fill="none" opacity=".85"/>
        <circle cx="59.500" cy="107" r="3.500" fill="${C.shine}" opacity=".85"/>
        ${stage >= 1 ? '<path d="M46 86 Q100 66 154 86 V97 Q100 77 46 97Z" fill="#FF2E57"/><path d="M46 93 Q100 73 154 93 V97 Q100 77 46 97Z" fill="#C9143C"/>' : ''}
      </g>
      ${stage >= 1 ? '<path d="M143 82 C152 74 162 74 166 78 C161 80 156 84 152 89Z M144 86 C155 86 163 91 164 97 C158 95 151 94 146 95Z" fill="#FF2E57"/>' : ''}
      <ellipse cx="68" cy="123" rx="7.500" ry="5" fill="${C.blush}" opacity=".4"/><ellipse cx="132" cy="123" rx="7.500" ry="5" fill="${C.blush}" opacity=".4"/>
      <g class="k-eyes">${eyePair(eyes)}</g>
      ${stage >= 1 && brows !== 'fierce' ? '' : BROWS[brows]}
      ${MOUTHS[mouth]}
      ${stage >= 3 ? '<path d="M121 137 l6 9 l6 -9z" fill="#2F6BFF"/><circle cx="127" cy="150" r="8" fill="#FFD23F"/><circle cx="127" cy="150" r="5" fill="#F0B400"/>' : ''}
      ${armL === 'hip' ? `<g transform="translate(56 108) scale(-1 1)"><path d="M-6 36 C-7 29 2 26 9 29 C15 32 15 40 9 44 C2 47 -5 43 -6 36Z" fill="${C.light}"/></g>` : ''}
      ${armR === 'hip' ? `<g transform="translate(144 108)"><path d="M-6 36 C-7 29 2 26 9 29 C15 32 15 40 9 44 C2 47 -5 43 -6 36Z" fill="${C.light}"/></g>` : ''}
    </g>
    ${EXTRAS[mood] || ''}`;
  return svg;
}
