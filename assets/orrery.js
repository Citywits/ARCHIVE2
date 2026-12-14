// All artwork is drawn here in a 600-unit coordinate system.
// Cache the engraving on transparent plates so only the moving parts cost a frame.
function makeOrrery(canvas, sea) {
  const c = canvas.getContext('2d');
  const tide = makeTide(sea, () => canvas.dispatchEvent(new Event('tuned')));
  const tau = Math.PI * 2,
    { sin, cos, abs, pow, sqrt, exp } = Math;
  const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
  const gold = '#ffda94',
    milk = '#fff1c7',
    ink = '#050914';
  let seed = 41;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  }
  function gradient(g, ...colors) {
    for (const [at, color] of colors) g.addColorStop(at, color);
    return g;
  }
  function circle(ctx, x, y, r, fill, stroke, weight = 1) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function line(ctx, x, y, u, v, color, weight = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function plate(size, paint) {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = size * 2;
    const ctx = sheet.getContext('2d');
    ctx.translate(size, size);
    ctx.scale(2, 2);
    paint(ctx);
    return (scale = 1, angle = 0) => {
      c.save();
      c.rotate(angle);
      const s = size * scale;
      c.drawImage(sheet, -s / 2, -s / 2, s, s);
      c.restore();
    };
  }
  function star(ctx, x, y, r, color = milk) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(r * 0.03, -r * 0.03, r * 0.69, 0);
      ctx.rotate(Math.PI / 2);
      // Join the short point to the next ray.
      ctx.lineTo(0, -r);
    }
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  const flare = plate(92, (ctx) => {
    const g = gradient(
      ctx.createRadialGradient(0, 0, 0, 0, 0, 46),
      [0, '#fff8cb'],
      [0.07, '#ffd89099'],
      [0.25, '#fc9a3940'],
      [1, '#ee7e2200'],
    );
    circle(ctx, 0, 0, 46, g);
    star(ctx, 0, 0, 24);
    circle(ctx, 0, 0, 2, 'white');
  });

  function makeIris() {
    return plate(206, (ctx) => {
      const iris = gradient(
        ctx.createRadialGradient(0, 0, 30, 0, 0, 100),
        [0, '#070f19'],
        [0.2, '#895833'],
        [0.29, '#e6b875'],
        [0.39, '#47909a'],
        [0.62, '#215977'],
        [0.81, '#13385a'],
        [0.96, '#08111e'],
        [1, '#010814'],
      );
      circle(ctx, 0, 0, 100, iris, '#08101d', 3);
      ctx.save();
      // Broken, branched fibres, collarette and dark limbal ring.
      const threads = ['#fff1bf', '#9afaff', '#bbd9de', '#fff4cd', '#061126', '#000410', '#000412'];
      for (let i = 0; i < 3200; i++) {
        const a = (i * tau) / 3200;
        const knot = 51 + sin(a * 23) * 2.4 + sin(a * 39) * 2 + sin(a * 11) * 3 + rand() * 7;
        const end = 67 + 29 * rand();
        const bend = (rand() - 0.5) * 5;
        ctx.rotate(tau / 3200);
        ctx.globalAlpha = 0.09 + rand() * 0.47;
        ctx.strokeStyle = threads[Math.floor(rand() * threads.length)];
        ctx.lineWidth = 0.2 + rand() * 0.86;
        ctx.beginPath();
        ctx.moveTo(32 + rand() * 7, 0);
        ctx.lineTo(knot * 0.89, bend * 0.2);
        ctx.lineTo(knot, bend);
        ctx.quadraticCurveTo(knot + 8, bend * -1.25, end, bend * 0.6);
        ctx.stroke();
        if (i % 3 === 0) circle(ctx, knot, bend, rand() * 1.7, '#f6c576');
      }
      ctx.restore();
      const glass = gradient(
        ctx.createRadialGradient(0, 0, 40, 0, 0, 100),
        [0, '#00081400'],
        [0.48, '#11326900'],
        [0.81, '#030c2390'],
        [1, '#02071bfa'],
      );
      circle(ctx, 0, 0, 100, glass);
      for (let i = 0; i < 650; i++) {
        ctx.rotate(2.39);
        circle(ctx, 44 + rand() * 47, 0, rand() * 0.77, rand() > 0.55 ? '#fffbd879' : '#050e14a0');
      }
    });
  }

  function makeFace() {
    return plate(444, (ctx) => {
      const g = gradient(
        ctx.createRadialGradient(-20, -10, 32, 0, 0, 216),
        [0, '#fff7da'],
        [0.44, '#fff1cf'],
        [0.68, '#dcc59d'],
        [0.86, '#aa7e4d'],
        [1, '#78452b'],
      );
      ctx.fillStyle = g;
      ctx.fillRect(-220, -115, 440, 230);
      // Curved intaglio lines converge at the corners.
      for (let k of [-1, 1]) {
        ctx.save();
        ctx.scale(k, 1);
        for (let i = 0; i < 185; i++) {
          const u = i / 184,
            y = 215 * u - 105;
          ctx.beginPath();
          ctx.moveTo(206, 0);
          ctx.bezierCurveTo(166, y * 0.68, 92, y * 1.1, rand() * 57, y + rand() * 3);
          ctx.lineWidth = 0.24 + rand() * 0.79;
          ctx.strokeStyle = 'rgba(48,22,14,' + (0.07 + rand() * 0.45) + ')';
          ctx.stroke();
        }
        for (let i = 0; i < 4000; i++)
          circle(ctx, rand() * 210, rand() * 210 - 105, rand() * 0.73, '#3d1b1050');
        ctx.restore();
      }
      ctx.fillStyle = gradient(
        ctx.createLinearGradient(0, -101, 0, 98),
        [0, '#241109c9'],
        [0.34, '#5b371526'],
        [0.66, '#fffbe72e'],
        [1, '#965c336e'],
      );
      ctx.fillRect(-220, -115, 440, 230);
    });
  }

  const iris = makeIris(),
    face = makeFace();
  // Concentric hand-cut scales and two counter-rotating star charts.
  const sun = plate(736, (ctx) => {
    for (let i = 0; i < 720; i++) {
      ctx.rotate(tau / 720);
      const f = sin((i * tau) / 90),
        j = i % 10 === 0;
      const r = j ? 265 + f * 31 : 177 + rand() * 80;
      const start = 113 + rand() * 56;
      const g = gradient(
        ctx.createLinearGradient(start, 0, r, 0),
        [0, '#ffd08d00'],
        [0.44, j ? '#ffe7a8' : '#ffd188a0'],
        [1, '#ffbd7500'],
      );
      line(ctx, start, 0, r, 0, g, j ? 1.68 : 0.84);
      if (i % 15 === 0) circle(ctx, 238, 0, 1.65, gold);
      if (i % 30 === 0) star(ctx, 262, 0, 5);
    }
    for (const [r, w] of [
      [176, 0.6],
      [192, 0.96],
      [196, 0.42],
      [224, 1.35],
      [231, 0.6],
      [245, 0.55],
      [285, 0.92],
      [290, 0.4],
    ])
      circle(ctx, 0, 0, r, null, '#f2bf7199', w);
  });
  const dial = plate(674, (ctx) => {
    for (let i = 0; i < 360; i++) {
      ctx.rotate(tau / 360);
      if (i % 30 === 0) {
        circle(ctx, 283, 0, 8.7, ink, gold, 1.1);
        star(ctx, 283, 0, 7.2);
        line(ctx, 293, 0, 314, 0, gold, 0.94);
        circle(ctx, 316, 0, 1.7, milk);
      } else {
        line(ctx, 273, 0, i % 5 ? 278 : 284, 0, i % 5 ? '#ffd18ba1' : milk, i % 5 ? 0.73 : 1.16);
        if (i % 3 === 0) circle(ctx, 236, 0, 0.97, gold);
      }
    }
    circle(ctx, 0, 0, 271, null, gold, 0.88);
    circle(ctx, 0, 0, 299, null, '#ffeab666', 0.85);
  });

  // Stippled shaded satellites. Each is lit from the side facing the eye.
  function moonPlate(tint) {
    return plate(110, (ctx) => {
      let g = gradient(
        ctx.createRadialGradient(-31, -22, 0, -25, -18, 82),
        [0, '#fffce3'],
        [0.17, tint],
        [0.55, '#463b3c'],
        [0.7, '#0a1024'],
        [1, '#010518'],
      );
      circle(ctx, 0, 0, 51, g, gold, 0.9);
      ctx.clip();
      for (let i = 0; i < 11000; i++)
        circle(
          ctx,
          rand() * 105 - 52,
          rand() * 105 - 52,
          rand() * 1.1,
          rand() > 0.35 ? '#09091b4b' : '#ffe6a437',
        );
      for (let i = 0; i < 27; i++) {
        const x = rand() * 96 - 48,
          y = rand() * 96 - 48,
          r = rand() ** 3 * 7 + 1;
        circle(ctx, x, y + 0.7, r, '#fff3ba47');
        circle(ctx, x, y, r, '#1c122548');
      }
      ctx.beginPath();
      ctx.arc(0, 0, 50, 2.8, 5.02);
      ctx.strokeStyle = milk;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });
  }
  const moon = moonPlate('#ddab66'),
    silver = moonPlate('#b5d7ee');
  const dust = Array.from({ length: 1400 }, () => [rand(), rand(), rand(), rand()]);
  const tracks = [
    // radius, flattening, tilt, speed, phase, satellite size
    [412, 0.38, -0.44, 0.126, 3.68, 31],
    [369, 0.52, 0.65, -0.095, 0.36, 19],
    [320, 0.89, -0.96, 0.083, 5.73, 14],
    [475, 0.72, -0.13, -0.055, 1.8, 8],
  ];
  function orbit(t, front, dx, dy, energy) {
    for (const [i, [rad, squash, tilt, speed, phase, size]] of tracks.entries()) {
      const a = t * speed + phase,
        angle = tilt + 0.14 * sin(t * 0.22 + i) + 0.13 * dx;
      const b = rad * (squash + dy * 0.076 + 0.05 * sin(t * 0.27 + i) + 0.025 * energy);
      c.save();
      c.rotate(angle);
      const start = front ? 0 : Math.PI;
      c.beginPath();
      c.ellipse(0, 0, rad, b, 0, start, start + Math.PI);
      c.lineWidth = i === 0 ? 1.32 : 0.88;
      c.strokeStyle = i === 0 ? '#ffe4abca' : i === 3 ? '#ffce834f' : '#ffd38d9a';
      c.stroke();
      if (i < 2) {
        c.beginPath();
        c.ellipse(0, 0, rad + 6, b + 3, 0, start, start + Math.PI);
        c.lineWidth = 0.56;
        c.strokeStyle = '#ffd3977d';
        c.stroke();
      }
      for (let j = 0; j < 3; j++) {
        const p = a + j * 2.41;
        if (sin(p) >= 0 !== front) continue;
        c.save();
        c.translate(rad * cos(p), b * sin(p));
        if (!j)
          (i % 2 ? silver : moon)(
            (size / 51) * (1 + sin(p) * 0.18),
            Math.atan2(b * sin(p), rad * cos(p)) - 0.6,
          );
        else if (j === 1) flare(0.48 + 0.21 * sin(t * 1.4 + i));
        else circle(c, 0, 0, 3, gold);
        c.restore();
      }
      c.restore();
    }
  }
  function lid(ctx, w, h, k) {
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.bezierCurveTo(-w * 0.66, -h * k, -w * 0.31, -h * 1.36 * k, 0, -h * 1.36 * k);
    ctx.bezierCurveTo(w * 0.31, -h * 1.36 * k, w * 0.66, -h * k, w, 0);
  }
  function watch(time, dx, dy, bass, opening, dive) {
    const open = 1 - (1 - opening) * (1 - dive);
    const high = 75 * open,
      low = 61 * open;
    const x = dx * 60 * (1 - dive),
      y = dy * 32 * (1 - dive);
    const pupil = 38 + 5 * sin(time * 1.36) + bass * 11 + dive * 34;
    c.save();
    c.beginPath();
    c.moveTo(-210, 0);
    c.bezierCurveTo(-82, -high * 1.81, 82, -high * 1.81, 210, 0);
    c.bezierCurveTo(82, low * 1.81, -82, low * 1.81, -210, 0);
    c.clip();
    face();
    c.save();
    c.translate(x, y - 5);
    c.scale(1 - abs(dx) * 0.1, 1 - abs(dy) * 0.1);
    iris(1 + bass * 0.024, -dx * 0.14 + time * 0.022);
    circle(c, 0, 0, pupil + 1.2, ink, '#100b09', 1.4);
    circle(c, 0, 0, pupil - 1, '#01030b');
    const glint = gradient(
      c.createRadialGradient(-29, -44, 2, -25, -40, 72),
      [0, '#88d4ff74'],
      [0.46, '#60aaff36'],
      [1, '#409fff00'],
    );
    circle(c, 0, 0, 96, glint);
    c.globalAlpha *= 1 - dive;
    c.translate(-37 - x * 0.28, -39 - y * 0.2);
    circle(c, 0, 0, 10.4, '#fffbe7ed');
    circle(c, 17, 7, 3.45, '#fffdfb');
    circle(c, 81, 74, 4, '#ffefcaac');
    flare(0.69);
    c.restore();
    c.restore();

    // Engraved rims and lashes. The aperture actually closes while blinking.
    for (const k of [1, -1]) {
      const h = k > 0 ? high : low;
      for (let i = 12; i >= 0; i--) {
        const w = 210 + i * 2.6,
          a = h + i * 2.43 * (0.5 + 0.5 * open);
        lid(c, w, a, k);
        c.strokeStyle = i === 0 ? ink : i === 1 ? milk : i % 3 ? '#ffda90c9' : '#26170fd4';
        c.lineWidth = i === 0 ? 4.6 : i === 1 ? 4 : i % 3 ? 0.78 : 2.1;
        c.stroke();
      }
      for (let i = -31; i <= 31; i++) {
        const u = i / 32,
          f = 1 - u * u;
        const l = (i % 4 === 0 ? 57 : i % 2 === 0 ? 39 : 26) * (1 - 0.38 * abs(u));
        const py = -k * (h * 1.36 + 30) * f;
        c.beginPath();
        c.moveTo(u * 232, py);
        c.quadraticCurveTo(u * 249, py - k * l * 0.59, u * (241 + l * 0.7), py - k * l * f);
        c.lineWidth = i % 4 === 0 ? 1.62 : 0.74;
        c.strokeStyle = i % 4 === 0 ? milk : gold;
        c.stroke();
      }
    }
    for (let k of [-1, 1]) {
      circle(c, 221 * k, 0, 6, ink, gold, 1.7);
      line(c, 230 * k, 0, 344 * k, 0, gold, 1);
      star(c, 305 * k, 0, 15);
      circle(c, 348 * k, 0, 2, gold);
    }
  }

  // The lens changes size and brightness, but the curves are fixed in units
  // of the event horizon radius. Reuse them when zooming or reacting to bass.
  const lensRings = Array.from({ length: 40 }, (_, i) => {
    const path = new Path2D();
    const k = i / 40;
    const radius = 1.03 + k * 2.8;
    for (let j = 0; j <= 88; j++) {
      const angle = j * tau / 88;
      const x = radius * cos(angle);
      const bend = exp(-1.55 * x * x) * Math.max(0, -sin(angle)) * (0.95 + k * 0.55);
      path.lineTo(x, radius * 0.139 * sin(angle) - bend);
    }
    return { path, width: 0.036 + 0.07 * k, opacity: exp(-k * 4) * 0.35 };
  });

  // Lens centre measured on IMG_2176 in a 630 x 840 reference frame.
  // Lens the reflection already in the photograph. Keep the outer
  // edge untouched and let the event horizon grow as the camera enters.
  function singularity(t, dive, bass) {
    const r = 5.1 + dive * 6.6 + bass * .42;
    c.save();
    c.rotate(-.31 + .07 * sin(t * .38));
    const haze = gradient(c.createRadialGradient(0,0,r*.85,0,0,r*3.4),
      [0,'#00010a'], [.22,'#030919cd'], [.55,'#0b101e79'], [1,'#02071200']);
    circle(c,0,0,r*3.4,haze);
    const brightness = .37 + .63 * clamp(dive * 2.4);
    c.globalAlpha *= brightness;
    c.globalCompositeOperation = 'lighter';
    c.scale(r, r);
    for (let i = 0; i < lensRings.length; i++) {
      const ring = lensRings[i];
      const power = (0.62 + 0.38 * sin(i * 9 + t * 1.6)) * ring.opacity;
      c.lineWidth = ring.width;
      c.strokeStyle = 'rgba(255,165,84,' + power + ')';
      c.stroke(ring.path);
    }
    c.restore();
    circle(c,0,0,r,'#01020a');
    c.save();
    c.rotate(-.31);
    const rim=gradient(c.createLinearGradient(-r,0,r,0),[0,'#ffefc7c9'],[.37,'#f1a06d80'],[1,'#76afff42']);
    circle(c,0,0,r,null,rim,.12+.1*dive);
    c.restore();
  }
  const portrait = new Image();
  // Rasterize once so zooming never asks the browser to rescale the
  // 24 MP source. Keep the reflection at its original detail for close-ups.
  const portraitSource = document.createElement('canvas');
  const reflection = document.createElement('canvas');
  const lensX = 373, lensY = 164, sourceScale = 6.8;
  portrait.onload = () => {
    portraitSource.width = 1890;
    portraitSource.height = 2520;
    const ctx = portraitSource.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(portrait, 0, 0, portraitSource.width, portraitSource.height);
    reflection.width = reflection.height = 280;
    reflection.getContext('2d').drawImage(portrait,
      140 - lensX * sourceScale, 140 - lensY * sourceScale);
    canvas.dispatchEvent(new Event('tuned'));
  };
  portrait.src = 'assets/portrait.webp';
  const glass = new Path2D('M342 151 Q345 131 386 136 Q409 136 399 176 Q396 196 366 191 Q341 189 342 151Z');
  function witness(t, dx, dy, bass, opening, dive) {
    if (portraitSource.width !== 1890) {
      watch(t, dx, dy, bass, opening, dive);
      return;
    }
    const a = clamp(dive / 0.59);
    const lock = a * a * (3 - 2 * a);
    const frame = 225;
    const magnify = 1.18;
    const px = lensX,
      py = lensY;
    const tx = (px - 321) * magnify;
    const ty = (py - 202) * magnify;
    const vx = (1 - lock) * (dx * 7 + 3 * sin(t * 0.61)),
      vy = (1 - lock) * (dy * 5 + 3 * cos(t * 0.74));

    c.save();
    c.translate(-tx * lock, -ty * lock);
    circle(c, 0, 0, frame + 6, ink, gold, 1.65);
    circle(c, 0, 0, frame + 2, ink, '#ce996b', 1.2);
    circle(c, 0, 0, frame, ink);
    c.clip();
    c.save();
    c.translate(vx, vy);
    c.scale(magnify, magnify);
    c.translate(-321, -202);
    c.drawImage(portraitSource, 0, 0, 630, 840);
    c.restore();
    c.fillStyle = gradient(
      c.createRadialGradient(38, -46, 46, 0, 0, frame),
      [0, '#160c1c00'],
      [0.52, '#0618342b'],
      [0.86, '#080a2370'],
      [1, '#010922ed'],
    );
    c.fillRect(-frame, -frame, frame * 2, frame * 2);
    c.save();
    c.translate(vx, vy);
    c.scale(magnify, magnify);
    c.translate(-321, -202);
    c.clip(glass);
    c.translate(px, py);
    // Compress strips of the source reflection toward the shadow.
    for (let i=20; i>=6; i--) {
      const w = i * (1 + .38 * (1-i/20)**2);
      c.save();
      circle(c,0,0,i);
      c.clip();
      const half = w * sourceScale;
      c.drawImage(reflection, 140-half, 140-half, half*2, half*2, -i, -i, i*2, i*2);
      c.restore();
    }
    singularity(t, dive, bass);
    c.restore();
    // The second lens catches a few moving reflections from the sky.
    if (dive < 0.57) {
      c.save();
      c.translate(vx - 36 + dx * 6, vy - 39 + dy * 6);
      c.globalAlpha *= 0.77;
      flare(0.41 + 0.094 * sin(t * 2));
      c.restore();
    }
    c.restore();
  }

  // Hundreds of cross sections projected down a twisting tube. Each section
  // travels toward the camera, with a rolling offset to hide the loop.
  function vortex(t, dx, dy, bass) {
    const phase = t * 0.51 + bass * 0.047;
    const rings = 130,
      points = 116;
    c.save();
    circle(c, 0, 0, 226, '#06031b', gold, 1.2);
    c.clip();
    c.rotate(t * 0.13);
    for (let i = 0; i < rings; i++) {
      const u = (i + ((phase * 48) % 1)) / rings;
      const z = u * u;
      const r = 9 + z * 258;
      const bend = 1 - z;
      const x = bend * (dx * 76 + 43 * sin(3.7 * z + phase));
      const y = bend * (dy * 64 + 43 * cos(3.7 * z + phase));
      const twist = 12.5 * u - 3 * phase + sin(6 * u - phase) * 0.36;
      const hue = (u * 492 + phase * 37 + 197) % 360;
      const bright = 5 + 41 * Math.sqrt(u) + 20 * sin((i * tau) / 12 + phase * 8) + 8 * bass;
      c.beginPath();
      for (let j = 0; j <= points; j++) {
        const a = (j * tau) / points;
        const k = 4 * a + twist * 2;
        const w =
          r *
          (1 + 0.18 * sin(k) + 0.057 * cos(k * 2 + phase) + 0.011 * sin(24 * a - twist)) *
          (1 + 0.05 * bass);
        c.lineTo(x + w * cos(a), y + w * sin(a));
      }
      c.closePath();
      c.strokeStyle = 'hsla(' + hue + ',98%,' + (bright + 16) + '%,.82)';
      c.lineWidth = 1 + r * 0.0108;
      c.stroke();
      if (i % 4 === 0) {
        c.strokeStyle = 'hsla(' + (hue + 24) + ',100%,84%,.81)';
        c.lineWidth = 0.86;
        c.stroke();
      }
    }
    c.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 380; j++) {
      const [a, b, size] = dust[j];
      const u = (b + t * 0.26) % 1,
        z = u * u;
      const angle = a * tau - 4 * u + phase;
      const r = u * u * 236;
      const x = (1 - z) * (dx * 76 + 43 * sin(3.7 * z + phase)) + r * cos(angle);
      const y = (1 - z) * (dy * 64 + 43 * cos(3.7 * z + phase)) + r * sin(angle);
      line(c, x, y, x + u * 9 * sin(angle + 0.4), y - u * 9 * cos(angle + 0.4), '#ffefec9e', size * 1.94);
    }
    c.restore();
    circle(c, 0, 0, 229, null, '#ffc484', 1.4);
  }

  // Third instrument. Lensed star paths run above and behind the dark disc.
  const corona = plate(510, (ctx) => {
    const g = gradient(
      ctx.createRadialGradient(0, 0, 107, 0, 0, 253),
      [0, '#fff'],
      [0.05, '#cafefa'],
      [0.11, '#47fcf7b5'],
      [0.28, '#329bd354'],
      [1, '#041c3300'],
    );
    circle(ctx, 0, 0, 252, g);
    for (let i = 0; i < 1450; i++) {
      ctx.rotate(tau / 1450);
      const r = 115 + rand() ** 4 * 106;
      line(ctx, 106, 0, r, 16, rand() > 0.2 ? '#6efffb44' : '#f6f8d899', 0.8);
    }
  });
  function eclipse(t, dx, dy, bass) {
    c.save();
    c.rotate(-0.25 + dx * 0.32 + sin(t * 0.22) * 0.16);
    const r = 110 + bass * 10;
    const slope = 0.21 + dy * 0.12;
    c.scale(r / 110, r / 110);
    corona(1, t * 0.19);
    circle(c, 0, 0, 108, '#00030b', '#edffff', 3);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 110; i++) {
      const rail = 138 + i * 1.8;
      const bend = sin(t * 1.87 - i * 0.21) * 4;
      c.beginPath();
      for (let k = 0; k <= 96; k++) {
        const a = (tau * k) / 96,
          x = rail * cos(a);
        const y = rail * slope * sin(a) + bend + 31 - 203 * exp((-x * x) / 17700) * Math.max(-sin(a), 0);
        c.lineTo(x, y);
      }
      c.strokeStyle = 'rgba(88,242,247,' + exp(-i / 29) * (0.1 + 0.49 * pow(cos(i * 0.3 + t), 6)) + ')';
      c.lineWidth = i % 3 === 0 ? 1.41 : 0.62;
      c.stroke();
    }
    for (let i = 0; i < 685; i++) {
      const [u, v, q] = dust[i];
      const s = 141 + v * v * 212,
        a = t * (1.4 - v) + u * tau;
      const x = s * cos(a),
        y = s * slope * sin(a) + 29 - 203 * exp((-x * x) / 17700) * Math.max(-sin(a), 0);
      c.fillStyle = i % 3 === 0 ? '#fff8cecb' : '#6be8ffa1';
      c.fillRect(x, y, q * 4, 1.21);
    }
    c.restore();
  }

  // 36 three-second slots of existing Citywits pictures and footage.
  // One muted loop avoids a new network connection for every channel.
  const tv = document.createElement('video');
  tv.muted = tv.defaultMuted = tv.playsInline = tv.loop = true;
  let starting = false,
    requested = null,
    pausedMotion = false;
  const station = () => Math.floor(tv.currentTime / 3) % 36;
  function tune(n = (station() + 1) % 36) {
    requested = n;
    if (!tv.src) tv.src = 'assets/channel-zero.mp4';
    if (tv.readyState >= 1) {
      tv.currentTime = n * 3 + 0.02;
      requested = null;
    }
  }
  tv.onloadedmetadata = () => {
    if (requested !== null) tune(requested);
  };
  tv.onseeked = () => {
    if (pausedMotion) canvas.dispatchEvent(new Event('tuned'));
  };
  function sleep() {
    if (!tv.paused) tv.pause();
  }
  function broadcast(t, dx, dy, bass, opening, dive, still) {
    pausedMotion = still;
    if (!tv.src) tune(0);
    if (still) sleep();
    else if (tv.paused && !starting) {
      starting = true;
      tv.play()
        .catch(() => {})
        .finally(() => {
          starting = false;
        });
    }
    c.save();
    c.rotate(0.048 * dx);
    const tube = new Path2D(
      'M-174 -130Q0 -150 174 -130Q207 -126 212 -98Q226 0 212 98Q208 126 174 130Q0 150 -174 130Q-207 126 -212 98Q-226 0 -212 -98Q-208 -126 -174 -130Z',
    );
    for (const [size, color] of [
      [24, ink],
      [19, '#ebb465'],
      [15, '#1b141b'],
      [9, gold],
      [6, ink],
    ]) {
      c.lineWidth = size;
      c.strokeStyle = color;
      c.stroke(tube);
    }
    c.clip(tube);
    c.fillStyle = ink;
    c.fillRect(-229, -145, 458, 290);
    if (tv.readyState >= 2) {
      const r = tv.videoWidth / tv.videoHeight;
      const w = Math.max(450, 286 * r),
        h = w / r;
      c.drawImage(tv, -w / 2, -h / 2, w, h);
      const y = ((t * 56) % 265) - 135;
      const cut = (bass * 29 + 8 + 57 * clamp(1 - (tv.currentTime % 3) * 7)) * sin(t * 46);
      c.save();
      c.beginPath();
      c.rect(-227, y, 454, 2 + bass * 15);
      c.clip();
      c.drawImage(tv, cut - w / 2, -h / 2, w, h);
      c.restore();
    } else {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = [
          '#ebd4b0',
          '#e7bd4c',
          '#2bbccc',
          '#5baf79',
          '#c64663',
          '#973558',
          '#2d509a',
          '#171520',
        ][i];
        c.fillRect(i * 56 - 224, -150, 56, 300);
      }
    }
    c.fillStyle = '#43273929';
    c.fillRect(-220, -139, 440, 278);
    c.fillStyle = '#09041362';
    for (let y = -143; y < 145; y += 3) c.fillRect(-220, y, 440, 1.3);
    c.fillStyle = gradient(
      c.createRadialGradient(0, 0, 73, 0, 0, 231),
      [0, '#00152100'],
      [0.65, '#090c1832'],
      [1, '#010412ce'],
    );
    c.fillRect(-226, -150, 452, 300);
    c.fillStyle = milk;
    c.font = 'bold 14px monospace';
    c.fillText('CW // ' + String(station() + 1).padStart(2, '0'), -181, -98);
    circle(c, 170, -102, 5, '#ff4c36');
    c.restore();
  }

  // Spectral filaments: lower frequencies run closer to the ring.
  function strings(t, fft, bass, focus) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 5; j++) {
      c.beginPath();
      for (let i = 0; i <= 360; i++) {
        const a = (tau * i) / 360;
        const sample = Math.round(abs(sin(a * 1.5 + t * 0.17)) ** 2 * 135) + 1;
        const amp = clamp((fft[sample] - 68) / 180);
        const wave = sin(6 * a - t * 3 + j * 0.16) + 0.5 * sin(11 * a + t * 1.8 + j * 0.32);
        const r = 303 + amp * (24 + wave * 31 + 9 * j + bass * 28) * (1 + 0.43 * focus);
        c.lineTo(cos(a) * r, sin(a) * r);
      }
      c.strokeStyle = j === 0 ? '#ffda938f' : '#ffcc7538';
      c.lineWidth = j === 0 ? 1.22 : 0.89;
      c.stroke();
    }
    c.restore();
  }

  // The immersive view turns the sky into a procession of echoes.
  // Both ribbons share a vanishing point and turn with the viewer.
  const littleEye = plate(382, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-172, 0);
    ctx.quadraticCurveTo(0, -160, 172, 0);
    ctx.quadraticCurveTo(0, 160, -172, 0);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = gold;
    ctx.stroke();
    for (let i = 0; i < 45; i++) {
      const x = 3.86 * i;
      for (let k of [-1, 1])
        for (let side of [-1, 1]) {
          const y = side * 80 * (1 - (x / 172) ** 2);
          line(ctx, k * x, y, k * x * 1.18, y * (1.26 + rand() * 0.45), gold, i % 4 ? 1.35 : 3);
        }
    }
    circle(ctx, 0, 0, 76, '#152039', milk, 2.5);
    for (let i = 0; i < 152; i++) {
      ctx.rotate(tau / 152);
      line(ctx, 33, 0, 57 + rand() * 17, 3, i % 3 ? gold : milk, rand() * 2.7);
    }
    circle(ctx, 0, 0, 31, '#060a17', gold, 1.8);
    star(ctx, -16, -22, 16, milk);
  });
  function echoes(t, scene, focus, x, y, bass, mobile) {
    if (focus < 0.025) return;
    c.save();
    if (mobile) c.rotate(Math.PI / 2);
    const tilt = (mobile ? x : y) * 0.18;
    const f = 1 - (1 - focus) ** 2;
    for (let side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      for (let i = 14; i >= 0; i--) {
        let z = (i + 1 - ((t * 0.37) % 1)) / 15;
        let angle = t * 0.42 - z * 8.4;
        let u = (350 + z * 695) / f,
          v = (108 + z * 146) * sin(angle) + tilt * u;
        if (mobile) {
          u *= 0.96;
          v *= 0.77;
        }
        const size = (0.24 + 0.15 * z + 0.087 * bass) * (0.92 + 0.3 * cos(angle));
        c.save();
        c.translate(u, v);
        c.globalAlpha *= f * clamp(z * 9) * clamp((1 - z) * 6) * (0.68 + 0.27 * cos(angle));
        c.rotate(0.39 * sin(angle * 1.23) + tilt);
        if (mobile) c.rotate(-Math.PI / 2);
        if (scene === 0) {
          const squint = pow(Math.max(0, cos(angle * 1.6 + t * 1.8)), 35);
          c.scale(1, 1 - 0.88 * squint);
          littleEye(size);
        } else if (scene === 1) {
          for (let k = 0; k < 19; k++) {
            c.rotate(0.32);
            c.beginPath();
            c.ellipse(0, 0, size * (30 + 4 * k), size * (18 + 4 * k), t, 0, tau);
            c.strokeStyle = 'hsl(' + (t * 51 + k * 12) + ',89%,63%)';
            c.lineWidth = 1.44;
            c.stroke();
          }
          flare(size * 1.4);
        } else if (scene === 2) {
          corona(size * 0.7, t * 0.5);
          circle(c, 0, 0, size * 76, ink, milk, 1.5);
        } else if (tv.readyState >= 2) {
          const width = size * 328;
          c.drawImage(tv, -width / 2, -width * 0.31, width, width * 0.62);
          c.lineWidth = 1.25;
          c.strokeStyle = gold;
          c.strokeRect(-width / 2, -width * 0.31, width, width * 0.62);
        }
        c.restore();
      }
      c.restore();
    }
    c.restore();
  }

  const worlds = [
    { sky: [0.105, 0.36, 0.73], fire: [1, 0.66, 0.27], draw: witness },
    { sky: [0.48, 0.1, 0.91], fire: [1, 0.23, 0.58], draw: vortex },
    { sky: [0.028, 0.43, 0.47], fire: [0.47, 0.93, 1], draw: eclipse },
    { sky: [0.35, 0.145, 0.53], fire: [1, 0.49, 0.28], draw: broadcast },
  ];
  let ratio = 1;
  function resize(width, height) {
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3900000 / (width * height)));
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  }

  function paint(state) {
    const {
      width: w,
      height: h,
      mobile,
      time: t,
      dx,
      dy,
      bass,
      treble,
      scene,
      progress,
      focus,
      transition,
      blink,
    } = state;
    const world = worlds[scene];
    const dive = progress * progress * (3 - 2 * progress);
    const center = 1 - (1 - focus) * (1 - clamp(dive * 1.65));
    let x = w * (0.5 + (mobile ? 0 : 0.213) * (1 - center)) + dx * 11;
    let y = h * (0.46 - (mobile ? 0.159 : 0) * (1 - center) + 0.04 * center) + dy * 9;
    let radius = mobile ? Math.min(0.315 * w, 0.174 * h) : Math.min(0.184 * w, 0.298 * h);
    radius += (Math.min(0.324 * w, 0.34 * h) - radius) * focus;
    const horizon = mobile ? 0.523 + 0.26 * focus : 0.793;
    tide({ width: w, height: h, x, y, radius, horizon, dx, dy, time: t, bass, sky: world.sky, fire: world.fire });

    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    const jump = sin(transition * Math.PI);
    // Wind up the scales and open the lid once, without blocking input.
    const winding = state.still ? 0 : (1 - clamp(t / 1.68)) ** 3;
    const speed = Math.max(dive, jump * 0.9, winding * 0.44);
    if (speed > 0) {
      c.fillStyle = 'rgba(1,4,14,' + speed * 0.94 + ')';
      c.fillRect(0, 0, w, h);
    }
    c.save();
    c.translate(x, y);
    const zoom =
      (1 + winding * 0.26) *
      (scene === 0 && portraitSource.width === 1890 ? Math.exp(6.6 * Math.pow(dive, 1.66)) : 1 / (1 - 0.964 * dive));
    c.scale((radius / 300) * zoom, (radius / 300) * zoom);
    c.globalAlpha = (1 - jump * jump) * (1 - clamp((dive - 0.83) * 7));
    c.rotate(0.07 * dx + 0.42 * dive + jump * 1.3);
    c.scale(1 - 0.81 * jump, 1 - 0.81 * jump);
    const clock = t + treble * 0.12 - winding * 3.6;
    echoes(t, scene, focus, dx, dy, bass, mobile);
    orbit(clock, false, dx, dy, bass);
    if (state.bins) strings(t, state.bins, bass, focus);
    c.save();
    c.scale(1 + bass * 0.06, 1 + bass * 0.06);
    sun(1 + sin(t * 0.43) * 0.022, -t * 0.044 + winding * 0.55);
    dial(1, clock * 0.089 - winding * 0.66);
    c.restore();
    if (scene !== 3) sleep();
    const lid = state.still ? 1 : 1 - (1 - clamp(t / 0.86)) ** 2;
    world.draw(t, dx, dy, bass, (1 - blink) * lid, dive, state.still);
    orbit(clock, true, dx, dy, bass);
    c.restore();
    // Project dust into the camera during scene changes and the scroll-through.
    const amount = Math.min(dust.length, Math.floor((w * h) / 770) + 380);
    const spread = 1 + speed * 1.84;
    const alpha = 1 - clamp((dive - 0.76) * 4.2);
    for (let i = 0; i < amount; i++) {
      const [u, v, z, f] = dust[i];
      const sx = (((u * w + z * (dx * 24 + t * 1.83)) % w) + w) % w,
        sy = v * h;
      const away = Math.hypot(sx - x, sy - y) / radius;
      if (away < 0.78 && speed < 0.025) continue;
      const scale = 1 + (spread - 1) * (z + 0.4);
      let px = x + (sx - x) * scale;
      let py = y + (sy - y) * scale + sin(z * t + f * 66) * 3 + z * dy * 23;
      // Bend dust around the cursor, like filings near a moving magnet.
      if (state.cursor && speed < 0.1) {
        const vx = px - state.cursor.x,
          vy = py - state.cursor.y;
        const force = (state.cursor.power * 8000) / (5200 + vx * vx + vy * vy);
        px += force * (0.45 * vx - vy);
        py += force * (0.45 * vy + vx);
      }
      if (px < 0 || px > w || py < 0 || py > h) continue;
      const flicker = 0.66 + 0.34 * sin(t * (0.66 + z * 1.6) + f * 171);
      const fade = clamp((h * horizon - sy) / (h * 0.1));
      c.globalAlpha = alpha * flicker * (fade + speed * (1 - fade)) * clamp(away * 2 - 0.64 + speed);
      if (!mobile && px < w * 0.48 && py > h * 0.22 && py < h * 0.68 && speed < 0.1 && focus < 0.1) {
        c.globalAlpha *= 0.17;
      }
      if (c.globalAlpha < 0.045) continue;
      const color = i % 3 ? '#ffe2a9' : '#c3ddff';
      if (speed > 0.025) {
        const trail = speed * speed * z * 0.26;
        line(c, px, py, px + (px - x) * trail, py + (py - y) * trail, color, z * 1.49 + 0.23);
      } else if (i % 38 === 0 && away > 1.1) {
        c.save();
        c.translate(px, py);
        flare((0.17 + f * 0.36) * (0.82 + treble * 0.28));
        c.restore();
      } else {
        c.fillStyle = color;
        const point = 0.53 + z ** 5 * 1.83;
        c.fillRect(px, py, point, point);
      }
    }
    c.globalAlpha = 1;
  }
  return { paint, resize, sleep, tune };
}
