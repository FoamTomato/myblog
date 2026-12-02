// Brush marks are applied once to the body cel, before its swimming animation.
const inks = {
  kohaku: ['#743f36', '#ffe7b5', '#8c5561'],
  showa: ['#455263', '#e4e6ce', '#586878'],
  platinum: ['#865625', '#fff0b0', '#9b6a39'],
};

// Sparse islands follow the curvature of each flank, leaving areas of clean colour.
const scaleIslands = [
  [244, 94, 5, -0.28],
  [254, 99, 6, -0.14],
  [259, 85, 5, -0.19],
  [306, 97, 8, -0.19],
  [320, 102, 9, -0.12],
  [337, 104, 7, -0.05],
  [326, 87, 7, -0.13],
  [341, 89, 6, -0.08],
  [399, 82, 8, 0.06],
  [416, 85, 9, 0.12],
  [435, 90, 7, 0.17],
  [408, 97, 8, 0.15],
  [426, 100, 7, 0.24],
  [483, 111, 6, 0.27],
  [494, 116, 5, 0.34],
];

const tailRays = new Path2D(
  'M14 38 Q43 41 69 60 Q94 77 133 85 ' +
    'M39 49 Q55 52 67 59 M51 66 Q69 71 80 74 ' +
    'M20 152 Q48 147 73 129 Q105 105 139 99 ' +
    'M45 141 Q58 133 73 129 M64 114 Q77 108 89 109'
);

const reflectedRays = new Path2D(
  'M21 38 Q43 41 62 53 M70 65 Q93 78 116 83 ' +
    'M26 150 Q54 142 67 133 M86 123 Q105 110 123 104'
);

const lateralShadow = new Path2D(
  'M183 94 Q219 94 240 98 M259 101 Q280 107 296 108 ' +
    'M352 116 Q373 119 386 117 M441 118 Q461 117 477 115'
);

export function finishKoiCel(bodyCanvas, style) {
  const pen = bodyCanvas.getContext('2d');
  const [ink, light, shade] = inks[style] || inks.kohaku;
  pen.save();
  pen.scale(bodyCanvas.width / 680, bodyCanvas.height / 180);
  pen.globalCompositeOperation = 'source-atop';
  pen.lineCap = 'round';
  pen.lineJoin = 'round';

  // A cool broken lateral line and warm fin-ray film continue the painted outline.
  pen.strokeStyle = shade;
  pen.globalAlpha = 0.32;
  pen.lineWidth = 1.9;
  pen.stroke(lateralShadow);
  pen.strokeStyle = ink;
  pen.globalAlpha = 0.46;
  pen.lineWidth = 1.7;
  pen.stroke(tailRays);
  pen.strokeStyle = light;
  pen.globalAlpha = 0.64;
  pen.lineWidth = 2.0;
  pen.stroke(reflectedRays);

  for (const [x, y, r, roll] of scaleIslands) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(roll);
    pen.strokeStyle = ink;
    pen.globalAlpha = style === 'showa' ? 0.48 : 0.37;
    pen.lineWidth = r * 0.27;
    pen.beginPath();
    pen.moveTo(r * 0.55, -r * 0.61);
    pen.bezierCurveTo(
      -r * 0.7,
      -r * 0.57,
      -r * 0.93,
      r * 0.12,
      -r * 0.32,
      r * 0.5
    );
    pen.quadraticCurveTo(-r * 0.05, r * 0.68, r * 0.42, r * 0.67);
    pen.stroke();
    pen.strokeStyle = light;
    pen.globalAlpha = style === 'showa' ? 0.56 : 0.63;
    pen.lineWidth = r * 0.28;
    pen.beginPath();
    pen.moveTo(r * 0.37, -r * 0.39);
    pen.quadraticCurveTo(-r * 0.16, -r * 0.43, -r * 0.41, -r * 0.07);
    pen.stroke();
    pen.restore();
  }

  // The edge of the shoulder catches a wider brush and tapers toward the head.
  pen.fillStyle = light;
  pen.globalAlpha = 0.47;
  pen.beginPath();
  pen.moveTo(466, 59);
  pen.quadraticCurveTo(490, 47, 516, 51);
  pen.quadraticCurveTo(486, 52, 466, 59);
  pen.fill();
  pen.restore();
}
