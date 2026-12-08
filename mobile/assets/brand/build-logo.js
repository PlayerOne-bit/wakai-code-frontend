// Regenerates the Wakai One logo + icon PNGs from geometric shapes.
// Not part of the app bundle. Run from a folder with @resvg/resvg-js installed:
//   npm i @resvg/resvg-js && node build-logo.js ../images
/* eslint-disable */
// Builds the Wakai One logo (W + 1, red gradient on black) and renders
// every app icon size. Usage: node build.js <outDir>
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });

// The mark, drawn in a 1024 box. Geometric strokes (no font needed).
// W: five-point zigzag; "1": flag + stem to the right of the W.
// Each W arm is a parallelogram with flat (horizontal) top and bottom.
const H = 58; // half the horizontal arm width
const arm = (xt, yt, xb, yb) =>
  `<polygon points="${xt - H},${yt} ${xt + H},${yt} ${xb + H},${yb} ${xb - H},${yb}"/>`;
const TOP = 300;
const BOTTOM = 724;
const W_SHAPE = [
  arm(205, TOP, 325, BOTTOM), // outer left
  arm(445, 410, 325, BOTTOM), // inner left (down from the middle peak)
  arm(445, 410, 565, BOTTOM), // inner right
  arm(685, TOP, 565, BOTTOM), // outer right
].join('');
// "1": stem plus a flag slanting down-left, sharing the W's cap height.
const ONE_SHAPE = `
  <rect x="830" y="${TOP}" width="110" height="${BOTTOM - TOP}"/>
  <polygon points="762,362 840,${TOP} 840,412 762,474"/>`;

const mark = (fill, scale = 1) => {
  // Centre the artwork (spans x 147–940), then scale around the middle so
  // it can sit inside safe zones.
  const t = `translate(512 512) scale(${scale}) translate(-512 -512) translate(-31 0)`;
  return `<g transform="${t}" fill="${fill}">${W_SHAPE}${ONE_SHAPE}</g>`;
};

const defs = `
  <defs>
    <linearGradient id="red" x1="0" y1="0" x2="1" y2="0" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="#ff5a74"/>
      <stop offset="0.5" stop-color="#e0455f"/>
      <stop offset="1" stop-color="#7a1424"/>
    </linearGradient>
    <linearGradient id="redStroke" x1="147" y1="0" x2="940" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ff5a74"/>
      <stop offset="0.55" stop-color="#e0455f"/>
      <stop offset="1" stop-color="#8a1426"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.65">
      <stop offset="0" stop-color="#3a0d14"/>
      <stop offset="0.6" stop-color="#140608"/>
      <stop offset="1" stop-color="#0a0a0a"/>
    </radialGradient>
  </defs>`;

const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${defs}${body}</svg>`;

const variants = {
  // Full-bleed square app icon (iOS rounds the corners itself)
  icon: svg(`<rect width="1024" height="1024" fill="url(#glow)"/>${mark('url(#redStroke)', 0.82)}`),
  // Transparent mark for in-app use and the splash screen
  mark: svg(mark('url(#redStroke)', 0.92)),
  // Android adaptive icon: foreground must stay inside the ~66% safe zone
  adaptiveFg: svg(mark('url(#redStroke)', 0.56)),
  adaptiveBg: svg(`<rect width="1024" height="1024" fill="url(#glow)"/>`),
  // Android 13 themed icon: single-colour silhouette, also in the safe zone
  monochrome: svg(mark('#ffffff', 0.56)),
};

fs.writeFileSync(path.join(out, 'wakai-one-logo.svg'), variants.icon);
fs.writeFileSync(path.join(out, 'wakai-one-mark.svg'), variants.mark);

const render = (name, width, file) => {
  const png = new Resvg(variants[name], { fitTo: { mode: 'width', value: width } }).render().asPng();
  fs.writeFileSync(path.join(out, file), png);
  console.log(file, width);
};

render('icon', 1024, 'icon.png');
render('mark', 1024, 'splash-icon.png');
render('mark', 512, 'logo-mark.png');
render('adaptiveFg', 512, 'android-icon-foreground.png');
render('adaptiveBg', 512, 'android-icon-background.png');
render('monochrome', 432, 'android-icon-monochrome.png');
render('icon', 48, 'favicon.png');
render('icon', 1024, 'preview-icon.png');
