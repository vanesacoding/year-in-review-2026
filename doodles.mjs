// Original hand-drawn marks. Reference images are used for study only, never shipped.
const numberPaths = {
  2: ['M11 30 17 14 34 7 53 10 65 23 63 39 47 58 28 75 11 94 36 91 66 94'],
  0: ['M40 8 23 11 12 32 10 60 19 84 35 94 54 88 66 63 67 33 57 14 43 8'],
  6: ['M61 10 44 9 26 25 15 49 13 72 24 91 42 95 60 83 66 65 58 50 42 46 21 56'],
  7: ['M11 13 65 10 58 26 45 51 35 75 28 95']
};
const workerPaths = {
  carry: ['M69 14 58 17 52 28 57 39 69 43 79 35 82 24 75 15', 'M61 46 55 56 53 80 73 83 80 62 77 47', 'M54 56 37 67 20 59', 'M79 55 95 66 112 58', 'M58 85 49 108 30 110', 'M71 86 79 106 96 109', 'M12 50 38 48 35 67 18 67 12 52', 'M101 49 127 50 122 69 106 68 101 52'],
  climb: ['M61 16 49 19 44 29 50 40 62 42 73 34 72 23 65 16', 'M51 46 47 70 65 82 79 63 67 48', 'M50 49 34 57 26 42', 'M69 50 88 39 96 27', 'M54 78 38 91 42 108 30 109', 'M68 82 80 94 95 88', 'M100 15 74 123', 'M118 17 94 126', 'M94 43 112 47', 'M87 68 106 73', 'M81 95 99 99'],
  rest: ['M75 13 61 17 56 30 64 40 78 43 87 31 83 18', 'M62 45 52 67 64 82 87 75 82 51', 'M60 49 43 47 36 31', 'M83 52 100 63 113 51', 'M62 84 43 94 27 90', 'M82 81 99 92 114 86', 'M16 103 43 105 72 102 106 105 130 102'],
  grow: ['M49 10 37 15 33 27 41 38 53 37 62 28 59 17 52 11', 'M40 43 36 68 56 79 68 62 57 43', 'M40 48 26 62 17 59', 'M60 47 78 51 86 40', 'M41 79 34 104 20 104', 'M58 81 70 102 85 105', 'M96 104 126 105 122 80 101 79 96 101', 'M110 79 111 53 98 40 91 41 95 51 109 58', 'M111 65 123 49 134 47 129 60 113 67'],
  cheer: ['M65 17 52 18 47 30 53 42 67 44 77 33 73 22', 'M55 48 51 74 73 78 78 50', 'M53 51 34 36 27 20', 'M78 51 94 36 102 17', 'M55 81 43 105 29 103', 'M71 82 84 104 100 106', 'M17 7 23 12', 'M116 9 110 14', 'M43 5 44 11']
};
const svgPaths = (paths, width = 4) => paths.map((d, i) => `<path d="${d}" stroke-width="${width + [0, .7, -.4, .3][i % 4]}"/>`).join('');
export function worker(mode = 'carry', cls = '') {
  return `<svg class="doodle-worker ${cls}" viewBox="0 0 150 135" fill="none" stroke="currentColor" stroke-linecap="square" stroke-linejoin="round" aria-hidden="true">${svgPaths(workerPaths[mode] || workerPaths.carry)}</svg>`;
}
export function yearArt(next = false, cls = '') {
  const digits = next ? '2027' : '2026';
  return `<svg class="doodle-year ${cls}" viewBox="0 0 338 112" fill="none" stroke="currentColor" stroke-linecap="square" stroke-linejoin="round" aria-hidden="true">${[...digits].map((d, i) => `<g transform="translate(${i * 84 + 3} ${[5, 0, 4, 1][i]}) rotate(${[-4, 3, -2, 4][i]} 38 50)">${svgPaths(numberPaths[d], 10 + (i % 2))}</g>`).join('')}</svg>`;
}
// Each Chinese character is drawn from individual strokes, rather than a distorted font.
const titleGlyphs = [
  ['M46 8 50 18', 'M25 30 76 25', 'M38 33 62 55 78 70', 'M66 31 54 50 31 68', 'M8 33 16 40', 'M3 55 18 53 13 72 7 81', 'M8 83 28 88 54 89 91 83'],
  ['M9 51 33 48 59 50 89 44'],
  ['M29 10 20 24 9 36', 'M28 25 79 22', 'M19 46 86 43', 'M30 48 28 66', 'M12 71 43 69 91 65', 'M55 29 54 59 57 94'],
  ['M46 7 50 16', 'M22 26 83 22', 'M31 36 39 46', 'M69 33 60 46', 'M13 57 91 52', 'M25 75 83 70', 'M53 55 52 95'],
  ['M9 23 91 19', 'M31 9 34 34', 'M71 8 68 34', 'M12 50 90 46', 'M53 36 54 66', 'M29 69 29 95', 'M32 69 76 66 77 93 28 96'],
  ['M14 14 85 17 53 44', 'M54 46 52 75 49 89 40 95 28 87']
];
export function handwrittenTitle() {
  return `<svg class="handwritten-title" viewBox="0 0 376 248" fill="none" stroke="currentColor" stroke-linecap="square" stroke-linejoin="round" aria-hidden="true">${titleGlyphs.map((paths, i) => `<g transform="translate(${[7, 125, 241, 0, 118, 239][i]} ${[1, 2, 4, 133, 129, 137][i]}) rotate(${[-3, 4, 2, -2, 3, -4][i]} 50 50)">${svgPaths(paths, 8.5)}</g>`).join('')}<path d="M353 79 350 94" stroke-width="9"/><path d="M352 225 357 224 360 229 357 235 351 232Z" stroke-width="4"/></svg>`;
}
export function homeScene() {
  return `<svg class="home-doodle-scene" viewBox="0 0 500 440" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="square" aria-hidden="true"><path d="m91 61 315 9-8 291-311-14 4-286" fill="#edf3e3" stroke="none"/><path d="m95 57 311 12-9 288-305-12 3-281" stroke-width="2.5"/><path d="m95 100 308 9M148 42l-2 34M345 49l-2 32" stroke-width="4"/><path d="M125 317 153 319m14 0 33 2m14 0 46 2" stroke-width="2"/><g transform="translate(110 137) scale(.82)">${[...'2026'].map((d, i) => `<g transform="translate(${i * 82} ${[4, 0, 3, 5][i]}) rotate(${[-3, 2, -3, 3][i]} 38 50)">${svgPaths(numberPaths[d], 10 + i % 2)}</g>`).join('')}</g><path d="m134 275 41 1 17-7m-18 8 17 6" stroke-width="3"/><path d="m303 279 41 3 16-8m-17 9 15 5" stroke-width="3"/><g transform="translate(354 251) rotate(8)">${svgPaths(workerPaths.climb, 4)}</g><path d="M84 382 136 386 195 383 255 386m26-2 53 3m17-1 61 2" stroke-width="2"/><path d="m63 132-17-6m23-9-5-18m353 88 16-8m-13 25 22 3" stroke-width="3"/></svg>`;
}
export function drawYear(c, x, y, width, next = false, color = '#1b1b1b') {
  c.save(); c.translate(x, y); c.scale(width / 338, width / 338); c.strokeStyle = color; c.lineCap = 'square'; c.lineJoin = 'round';
  [...(next ? '2027' : '2026')].forEach((d, i) => { c.save(); c.translate(i * 84 + 3, [5, 0, 4, 1][i]); c.translate(38, 50); c.rotate([-4, 3, -2, 4][i] * Math.PI / 180); c.translate(-38, -50); c.lineWidth = 10 + i % 2; for (const p of numberPaths[d]) c.stroke(new Path2D(p)); c.restore(); });
  c.restore();
}
export function drawWorker(c, x, y, width, mode = 'carry', color = '#1b1b1b') {
  c.save(); c.translate(x, y); c.scale(width / 150, width / 150); c.strokeStyle = color; c.lineCap = 'square'; c.lineJoin = 'round';
  (workerPaths[mode] || workerPaths.carry).forEach((p, i) => { c.lineWidth = 4 + [0, .7, -.4, .3][i % 4]; c.stroke(new Path2D(p)); }); c.restore();
}
