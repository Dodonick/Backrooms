// Inventory illustrations use procedural ink and a single reusable 2D buffer.
export function illustrate(canvas, item, reverse) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, 640, 336);
  c.save();
  c.translate(320, 168);
  c.rotate(reverse ? 0.055 : -0.055);
  const black = '#171916',
    ivory = '#e8dfbf',
    warn = '#b54a30',
    ochre = '#e7b848';
  const fill = (color) => {
    c.fillStyle = color;
    c.fill();
  };
  function rect(x, y, w, h, color, r = 0) {
    c.beginPath();
    if (r && c.roundRect) c.roundRect(x, y, w, h, r);
    else c.rect(x, y, w, h);
    fill(color);
  }
  function disk(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    fill(color);
  }
  function label(x, y, size, text, color = black) {
    c.fillStyle = color;
    c.font = 'bold ' + size + 'px monospace';
    c.fillText(text, x, y);
  }
  function metal(x, w, palette) {
    const g = c.createLinearGradient(x, -86, x + w, 86);
    palette.forEach((v, i) => g.addColorStop(i / (palette.length - 1), v));
    return g;
  }
  const brass = metal(-200, 340, ['#836434', '#e3c074', '#ffeba5', '#967039']);
  const graphite = metal(-160, 280, ['#1d211e', '#555951', '#31342e', '#151711']);
  if (item.type === 'tape') {
    rect(-228, -138, 456, 280, '#0b0c09', 17);
    rect(-226, -140, 452, 274, graphite, 16);
    for (let i = 0; i < 53; i++) rect(-219, -130 + 4.8 * i, 438, 1, '#0003');
    rect(-204, -116, 408, 192, ivory, 12);
    rect(-204, -55, 408, 95, item.mark === 'A' ? warn : '#396661');
    rect(-204, 44, 408, 8, ochre);
    rect(-187, -105, 38, 38, black, 4);
    label(-177, -77, 28, item.mark, ivory);
    label(-127, -79, 20, reverse ? '17 / 10    03:17' : 'NACHTSCHICHT  /  317');
    label(144, -79, 17, 'C60');
    rect(-152, -46, 304, 76, black, 34);
    rect(-54, -33, 108, 50, '#777660', 5);
    rect(-46, -29, 92, 42, '#37362e', 3);
    for (let x = -42; x <= 42; x += 7) rect(x, -33, 2, 7, ivory);
    for (const s of [-1, 1]) {
      const x = s * 110;
      disk(x, -8, 29, ivory);
      disk(x, -8, 22, black);
      c.save();
      c.translate(x, -8);
      c.rotate(reverse ? 1.39 : 0.13);
      for (let j = 0; j < 6; j++) {
        c.rotate(Math.PI / 3);
        rect(-3, -25, 6, 9, ivory);
      }
      c.restore();
      for (const y of [-122, 117]) {
        disk(208 * s, y, 6, black);
        rect(208 * s - 4, y, 8, 1, ivory);
      }
      disk(s * 90, 109, 8, black);
      disk(s * 53, 98, 6, black);
    }
    label(-177, 69, 14, 'NORMAL POSITION       TYPE I      //    NR OFF');
  } else if (item.type === 'key') {
    c.rotate(-0.27);
    disk(-140, -7, 57, brass);
    disk(-140, -7, 26, black);
    rect(-107, -19, 272, 25, brass, 4);
    rect(-84, -10, 237, 5, '#855a29');
    for (let j = 0; j < 4; j++) rect(76 + j * 23, 2, 16, j % 2 ? 34 : 22, brass);
    rect(-211, -22, 27, 34, brass);
    c.rotate(0.52);
    rect(-92, 28, 186, 67, reverse ? '#657769' : warn, 14);
    disk(-69, 62, 7, ivory);
    label(-34, 77, 41, reverse ? '03:17' : '317', ivory);
  } else if (item.type === 'cell' || item.type === 'light') {
    c.rotate(-0.16);
    const cell = item.type === 'cell';
    const height = cell ? 144 : 102;
    rect(-176, -height / 2, 348, height, graphite, 14);
    for (let x = -115; x < 125; x += 8) rect(x, -height / 2, 3, height, '#0003');
    if (cell) {
      rect(-131, -72, 232, 144, ochre);
      rect(172, -28, 18, 56, '#bba474', 4);
      label(-116, -10, 25, reverse ? '17 OCT 94' : 'BR  /  6V');
      label(-116, 25, 14, 'RECHARGEABLE    +');
    } else {
      rect(-202, -83, 106, 166, graphite, 22);
      rect(-216, -80, 24, 160, ochre, 9);
      rect(133, -57, 53, 114, graphite, 11);
      rect(-54, -48, 98, 38, black, 9);
      rect(reverse ? -8 : -48, -44, 48, 29, warn, 8);
      for (let i = 0; i < 3; i++) rect(89 + i * 8, 22, 2, 18, '#d7c6a2');
    }
  } else if (item.type === 'screen') {
    rect(-191, -133, 382, 266, graphite, 24);
    rect(-166, -112, 332, 206, '#0e291b', 26);
    for (let i = 0; i < 38; i++) rect(-141, -91 + i * 4.4, 282, 1, '#9bff9325');
    label(-112, 13, 74, reverse ? '00:00' : '03:17', '#8ef9b3');
    disk(120, 115, 5, '#8ef9b3');
  } else {
    const call = item.type === 'call';
    rect(-169, -119, 360, 245, '#b39d6c');
    rect(-188, -130, 366, 244, ivory);
    for (let i = 0; i < 11; i++) rect(-160, -102 + 18 * i, 305, 1, '#98856588');
    rect(-125, -130, 1, 244, '#ba514eaa');
    rect(-120, -130, 1, 244, '#ba514eaa');
    for (let i = 0; i < 6; i++) disk(-161, -101 + i * 36, 5, black);
    label(-104, -71, 18, call ? 'TELEFON   /   00' : 'NACHTDIENST', warn);
    for (let i = 0; i < 5; i++) rect(-101, -44 + i * 19, 144 + ((i * 73) % 83), 3, '#48402f99');
    c.rotate(-0.12);
    label(10, 83, 23, reverse ? '317' : '17 OKT 94', warn);
  }
  c.restore();
}
