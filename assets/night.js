(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const stage = $('.stage'),
    voyage = $('.voyage'),
    player = $('.player'),
    audio = $('#audio');
  const motion = $('#motion'),
    focus = $('#focus'),
    listen = $('#listen'),
    seek = $('#seek');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 9/10), (max-width:720px) and (orientation:portrait)');
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const instrument = makeOrrery($('#sky'), $('#sea'));
  // Each song has a companion scene. Visitors can also mix their own pairing.
  const names = ['The Malkovich Door', 'Cutting Lathe', 'Elemeno Contact Sheet', 'Hotel TV'];
  // Sixty equal-duration RMS samples per master, encoded a (quiet) through z.
  // This shows each waveform before a visitor chooses to download the audio.
  const tracks = [
    {
      name: 'Dance Like a Vampire',
      file: 'dance',
      seconds: 221,
      art: 0,
      wave: 'mjmqwyyyyyzxwxxxxwxwxxyxxwwywwusttstsrrtrrqrsrsrsrrrqsrrcaaa',
    },
    {
      name: 'RISE',
      file: 'RISE',
      seconds: 321,
      art: 1,
      wave: 'onsvvwsvyvswxyuzxwwzyyxxyxvrqropuxyuurihdfoqpjklnokjjabbaaaa',
    },
    {
      name: 'Who You Are (Who Are You?)',
      file: 'Who You Are (Who Are You_)',
      seconds: 305,
      art: 3,
      wave: 'rrtvvvwvwvwwwvvuyyxwwxvvxvxxxzxyzzyzyzxxxxwyyxxxxxzzyvxxxrca',
    },
    {
      name: 'Straight Banger',
      file: 'straight-banger',
      seconds: 351,
      art: 2,
      wave: 'zuvuvvuvvuuuuuvwwvvuuuuwxwwvxwvvwwvwwxxwxwwyywwuwvyvvxwvmnle',
    },
  ];
  const s = {
    scene: 0,
    transition: 0,
    progress: 0,
    dx: 0,
    dy: 0,
    time: 0,
    bass: 0,
    treble: 0,
    focus: 0,
    blink: 0,
  };
  let still = reduced.matches,
    immersed = false,
    visible = true;
  let track = 0,
    current = 0,
    pointer = null,
    last = 0,
    request = 0,
    nextBlink = 4.8;
  let context, analyser, bins, frame;
  let swap = null,
    active = false;
  const format = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  function icon(button, id, title) {
    button.querySelector('use').setAttribute('href', '#' + id);
    button.title = title;
    button.setAttribute('aria-label', title);
  }
  function setMotion(stop) {
    still = stop;
    describe();
    document.body.classList.toggle('still', still);
    icon(motion, stop ? 'play' : 'pause', stop ? 'Resume motion' : 'Pause motion');
    if (still) {
      s.dx = s.dy = s.blink = s.bass = s.treble = 0;
      s.focus = Number(immersed);
      s.bins = s.cursor = null;
      if (swap !== null) finishSwap();
    }
    resize();
  }
  function immerse(on) {
    immersed = on;
    document.body.classList.toggle('immersed', on);
    focus.setAttribute('aria-pressed', String(on));
    icon(focus, on ? 'close' : 'expand', on ? 'Exit immersive view' : 'Enter immersive view');
    $('.archive').inert = on;
    if (on) window.scrollTo({ top: 0, behavior: 'instant' });
    if (still) s.focus = Number(on);
    resize();
  }

  function dock() {
    const floating = !immersed && scrollY > s.height * 0.27 && active;
    player.classList.toggle('docked', floating);
    // Keep the transport accessible even after the sticky scene has scrolled away.
    if (floating && player.parentNode !== document.body) document.body.append(player);
    if (!floating && player.parentNode === document.body) $('.deck').prepend(player);
  }
  // The same brass lines carry through the rest of the page. This layer
  // is redrawn on scroll only, including the sleeves' separate arrival.
  const deep = $('#depths');
  const stars = deep.getContext('2d');
  const sleeves = [...document.querySelectorAll('.sleeves a')];
  let pendingScroll = 0;
  function below() {
    pendingScroll = 0;
    const w = s.width,
      h = s.height,
      y = scrollY,
      k = still ? 0 : y / h;
    if (y <= 0) {
      stars.clearRect(0, 0, w, h);
      return;
    }
    const ratio = Math.min(devicePixelRatio, 1.5);
    if (deep.width !== Math.round(w * ratio) || deep.height !== Math.round(h * ratio)) {
      deep.width = Math.round(w * ratio);
      deep.height = Math.round(h * ratio);
    }
    stars.setTransform(ratio, 0, 0, ratio, 0, 0);
    stars.clearRect(0, 0, w, h);
    stars.globalAlpha = 0.67;
    for (let j = 0; j < 430; j++) {
      const u = (j * 109.82) % w,
        v = (((j * 47.74 - k * ((j % 6) + 23)) % h) + h) % h;
      const r = j % 9 === 0 ? 1.5 : 0.87;
      stars.fillStyle = j % 7 === 0 ? '#ffcf8599' : '#b2d8ff77';
      stars.fillRect(u, v, r, r);
    }
    for (let side of [0, 1]) {
      stars.strokeStyle = side ? '#edbb6f40' : '#759cdd61';
      stars.lineWidth = 0.66;
      for (let i = 0; i < 32; i++) {
        stars.beginPath();
        const angle = k * 0.92 + i * 0.054 + side * 4;
        for (let a = 0; a <= 70; a++) {
          const v = a / 70;
          const u =
            (0.012 + 0.041 * Math.cos(v * 6 + angle) + i * 0.0024 * Math.sin(v * 10 + angle * 0.95)) * w;
          stars.lineTo(side ? w - u : u, v * h);
        }
        stars.stroke();
      }
    }
    // Read all geometry before changing any transforms.
    const tops = sleeves.map(a => a.getBoundingClientRect().top);
    const film = $('.screen');
    const distance = still ? 0 : clamp($('#film').getBoundingClientRect().top / (h * 0.58));
    for (const [i, a] of sleeves.entries()) {
      const top = tops[i];
      const away = still ? 0 : clamp((top / h - 0.54) * 2.12);
      a.style.setProperty('--angle', (i - 1) * away * 31 + 'deg');
      a.style.setProperty('--tilt', away * 64 + 'deg');
      a.style.setProperty('--lift', away * 48 + 'px');
    }
    film.style.setProperty('--iris', distance * 46 + '%');
  }
  function scroll() {
    if (!pendingScroll) pendingScroll = requestAnimationFrame(below);
    const distance = voyage.offsetHeight - s.height;
    const before = s.progress;
    s.progress = distance > 0 && !still ? clamp(scrollY / distance) : 0;
    if (before !== s.progress) {
      stage.style.setProperty('--fade', clamp(1 - s.progress * 3.25));
      stage.style.setProperty('--exit', clamp(1 - (s.progress - 0.79) * 4.8));
      stage.classList.toggle('passing', s.progress > 0.34);
      $('.archive').style.setProperty('--reveal', clamp((s.progress - 0.38) * 2.15));
    }
    visible = scrollY < voyage.offsetHeight && !document.hidden;
    dock();
    refresh();
  }
  function resize() {
    s.width = stage.clientWidth;
    s.height = stage.clientHeight;
    s.mobile = portrait.matches;
    pointer = null;
    instrument.resize(s.width, s.height);
    scroll();
  }
  function finishSwap() {
    s.scene = current;
    s.transition = 0;
    swap = null;
  }
  function scene(n) {
    current = (n + names.length) % names.length;
    describe();
    if (still || !visible || s.progress > 0.6) finishSwap();
    else swap = performance.now();
    refresh();
  }
  function select(n) {
    track = (n + tracks.length) % tracks.length;
    const song = tracks[track];
    s.wave = Array.from(song.wave, letter => (letter.charCodeAt(0) - 97) / 25);
    $('#song').textContent = song.name.replace(' (Who Are You?)', '');
    $('#song').title = song.name;
    $('#time').textContent = format(song.seconds);
    seek.value = 0;
    seek.disabled = true;
    const bars = $('#bars');
    bars.replaceChildren();
    [...song.wave].forEach((letter, i) => {
      const height = 1 + Math.pow((letter.charCodeAt(0) - 97) / 25, 3) * 10.5;
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', 'M' + (i * 3 + 1.5) + ' ' + (12 - height) + 'v' + height * 2);
      bars.append(p);
    });
    transport();
  }
  function transport() {
    const paused = audio.paused;
    icon(listen, paused ? 'play' : 'pause', (paused ? 'Play ' : 'Pause ') + tracks[track].name);
    const featuredPlaying = !paused && track === 0;
    icon(releaseButton, featuredPlaying ? 'pause' : 'play',
      (featuredPlaying ? 'Pause ' : 'Play ') + tracks[0].name + ' audio');
    releaseButton.querySelector('span').textContent = featuredPlaying ? 'Pause song' : 'Play song';
    player.classList.toggle('playing', !paused);
    dock();
  }

  // Audio runs only after a gesture. The unmodified signal goes to the speakers.
  function connect() {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine || context) return;
    try {
      context = new AudioEngine();
      analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.68;
      bins = new Uint8Array(analyser.frequencyBinCount);
      const source = context.createMediaElementSource(audio);
      source.connect(context.destination);
      source.connect(analyser);
    } catch {
      analyser = null;
    }
  }
  function play() {
    if (frame) {
      frame.remove();
      frame = null;
      $('#screen-play').hidden = false;
    }
    active = true;
    connect();
    if (context?.state === 'suspended') context.resume().catch(() => {});
    const file = tracks[track].file;
    if (file !== audio.dataset.track || audio.error) {
      audio.dataset.track = file;
      audio.src =
        file === 'dance'
          ? 'assets/dance.m4a'
          : 'Emerald-city/assets/audio/' + encodeURIComponent(file) + '.m4a';
    }
    audio.play().catch((err) => {
      if (err.name === 'AbortError') return;
      transport();
      $('#time').textContent = 'Retry';
    });
  }
  function skip(delta) {
    const playing = !audio.paused || audio.ended;
    audio.pause();
    audio.removeAttribute('src');
    audio.removeAttribute('data-track');
    audio.load();
    select(track + delta);
    scene(tracks[track].art);
    if (playing) play();
  }
  function elapsed() {
    if (!Number.isFinite(audio.duration) || !audio.duration) return;
    seek.disabled = false;
    const progress = audio.currentTime / audio.duration;
    seek.value = progress * 1000;
    $('#time').textContent = format(audio.currentTime);
    seek.setAttribute('aria-valuetext', format(audio.currentTime) + ' of ' + format(audio.duration));
    for (const [i, p] of [...$('#bars').children].entries()) {
      p.classList.toggle('played', i < progress * 60);
    }
  }
  function spectrum() {
    let low = 0,
      high = 0;
    s.bins = null;
    if (analyser && !audio.paused) {
      analyser.getByteFrequencyData(bins);
      s.bins = bins;
      for (let i = 1; i < 6; i++) low += bins[i];
      for (let i = 30; i < 150; i++) high += bins[i];
      low = clamp((low / 5 - 114) / 126);
      high = clamp((high / 120 - 60) / 115);
    }
    s.bass += (low * low - s.bass) * 0.44;
    s.treble += (high - s.treble) * 0.39;
  }
  // Never leave a background tab or the hidden film strip rendering.
  function refresh() {
    if (!request && visible && s.progress < 1) request = requestAnimationFrame(draw);
    if (!visible || s.progress >= 1) instrument.sleep();
  }
  function draw(now) {
    request = 0;
    if (!visible) return;
    const dt = last ? Math.min((now - last) * 0.001, 0.06) : 0.016;
    last = now;
    if (!still) {
      spectrum();
      s.time += dt * (1 + s.bass * 0.37);
      const auto = !pointer || now - pointer.time > 3500;
      const x = auto ? Math.sin(s.time * 0.79) * 0.32 : pointer.x;
      const y = auto ? Math.sin(s.time * 1.23) * 0.18 : pointer.y;
      s.cursor = pointer
        ? { x: pointer.px, y: pointer.py, power: clamp(1 - (now - pointer.time) / 2400) }
        : null;
      s.dx += (x - s.dx) * (1 - Math.exp(-dt * 8));
      s.dy += (y - s.dy) * (1 - Math.exp(-dt * 8));
      s.focus += (Number(immersed) - s.focus) * (1 - Math.exp(-dt * 6.5));
      if (s.time > nextBlink + 0.32) nextBlink = s.time + 4.3 + Math.random() * 4.1;
      s.blink = Math.sin(Math.PI * clamp((s.time - nextBlink) / 0.32)) ** 2;
      if (swap !== null) {
        s.transition = clamp((now - swap) / 1400);
        if (s.transition > 0.5) s.scene = current;
        if (s.transition === 1) finishSwap();
      }
    }
    s.still = still;
    if (visible && s.progress < 1) {
      const bars = $('#bars').children;
      if ((s.bins && now - (s.barsAt || 0) > 40) || (!s.bins && player.classList.contains('signal'))) {
        s.barsAt = now;
        for (let i = 0; i < bars.length; i++) {
          const amp = s.bins ? s.bins[2 + Math.floor(180 * (i / 60) ** 2)] / 245 : 1;
          bars[i].style.transform = s.bins ? 'scaleY(' + (0.16 + amp * 0.98) + ')' : '';
        }
        player.classList.toggle('signal', !!s.bins);
      }
    }
    if (s.progress < 1) instrument.paint(s);
    if (!still && s.progress < 1) refresh();
  }

  stage.addEventListener('pointermove', (e) => {
    if (still) return;
    const r = $('.lens').getBoundingClientRect();
    pointer = {
      x: Math.tanh(((e.clientX - r.left - r.width / 2) * 2) / r.width),
      y: Math.tanh(((e.clientY - r.top - r.height / 2) * 2) / r.height),
      px: e.clientX,
      py: e.clientY,
      time: performance.now(),
    };
  });
  stage.addEventListener('pointerleave', () => (pointer = null));
  window.addEventListener('hashchange', () => {
    if (immersed) immerse(false);
  });
  motion.onclick = () => setMotion(!still);
  focus.onclick = () => immerse(!immersed);
  $('#forward').onclick = () => scene(current + 1);
  $('#back').onclick = () => scene(current - 1);
  listen.onclick = () => (audio.paused ? play() : audio.pause());
  const releaseButton = $('#play-release');
  releaseButton.onclick = () => {
    if (track === 0) return listen.click();
    audio.pause();
    select(0);
    play();
  };
  $('#prev').onclick = () => skip(-1);
  $('#next').onclick = () => skip(1);
  $('#dismiss').onclick = () => {
    active = false;
    audio.pause();
    dock();
    if (audio.ended) audio.currentTime = 0;
  };
  audio.onended = () => skip(1);
  audio.onplay = audio.onpause = transport;
  audio.ontimeupdate = audio.onloadedmetadata = elapsed;
  seek.oninput = () => {
    audio.currentTime = (audio.duration * seek.value) / 1000;
    elapsed();
  };
  $('#screen-play').onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    active = false;
    audio.pause();
    dock();
    frame = document.createElement('iframe');
    frame.title = 'Citywits — Dance Like a Vampire';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = 'https://www.youtube-nocookie.com/embed/nccI2x3w8Vg?autoplay=1&playsinline=1&rel=0';
    e.currentTarget.hidden = true;
    $('.screen').append(frame);
  };
  window.addEventListener('keydown', (e) => {
    if (guide.open) return;
    if (e.key === 'Escape' && immersed) {
      immerse(false);
      focus.focus();
    }
    if (e.target.closest('input,button,a') || e.altKey || e.ctrlKey || e.metaKey || scrollY > 10) return;
    if (e.key === 'ArrowRight') scene(current + 1);
    if (e.key === 'ArrowLeft') scene(current - 1);
  });
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', scroll, { passive: true });
  document.addEventListener('visibilitychange', scroll);
  window.addEventListener('pageshow', resize);
  reduced.addEventListener('change', (e) => setMotion(e.matches));
  document.body.classList.add('ready');
  const destination = $('#destination');
  const lens = $('.lens');
  const doors = [
    ['#transmissions', 'Enter records'],
    ['#transmissions', 'Enter records'],
    ['#transmissions', 'Enter records'],
    ['#film', 'Watch films'],
  ];
  function describe() {
    const [url, title] = doors[current];
    const firstStep = current === 0 && !still;
    const action = current === 3 ? 'Retune Hotel TV' : firstStep ? 'Zoom into the sunglasses' : title;
    $('.glasses-hint').hidden = !firstStep;
    destination.href = url;
    destination.setAttribute('aria-label', firstStep ? action : title);
    destination.target = url.startsWith('#') ? '_self' : '_blank';
    lens.title = action;
    lens.setAttribute('aria-label', action);
    $('#number').textContent = '0' + (current + 1) + ' · ' + title;
    $('#scene').textContent = names[current];
  }
  let trip;
  function enter(id, saveHash = false) {
    trip?.abort();
    if (immersed) immerse(false);
    const target = document.getElementById(id);
    if (still) {
      target.scrollIntoView({ behavior: 'instant' });
      return;
    }
    // Scroll through the lens at film speed. Manual input always wins.
    const from = scrollY;
    const to = Math.min(target.getBoundingClientRect().top + from,
      document.documentElement.scrollHeight - innerHeight);
    const duration = id === 'transmissions' ? 2550 : 2150;
    let previous = performance.now();
    let elapsed = 0;
    const controller = new AbortController();
    trip = controller;
    for (const event of ['wheel', 'pointerdown', 'touchstart', 'keydown'])
      window.addEventListener(event, () => controller.abort(), {
        once: true,
        passive: true,
        signal: controller.signal,
      });
    function step(now) {
      if (controller.signal.aborted) return;
      // A late frame should slow the trip, never skip through the lens.
      elapsed += Math.min(25, Math.max(0, now - previous));
      previous = now;
      const t = still ? 1 : clamp(elapsed / duration);
      const k = t * t * (3 - 2 * t);
      window.scrollTo({ top: from + (to - from) * k, behavior: 'instant' });
      if (t < 1) requestAnimationFrame(step);
      else {
        controller.abort();
        if (saveHash && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
    }
    requestAnimationFrame(step);
  }
  destination.onclick = (e) => {
    if (destination.target === '_self') {
      e.preventDefault();
      enter(destination.hash.slice(1));
    } else audio.pause();
  };
  lens.onclick = () => {
    if (current === 3) {
      instrument.tune();
      refresh();
    } else destination.click();
  };
  for (const link of document.querySelectorAll('header nav a[href^="#"], .descend')) {
    link.onclick = (e) => {
      if (still || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      enter(link.hash.slice(1), !!link.closest('nav'));
    };
  }
  $('#sky').addEventListener('tuned', refresh);

  // The ordinary anchor works with motion off or while the image is loading.
  const entrance = $('.inward');
  const portal = entrance.querySelector('.portal');
  const spiral = portal.querySelector('img');
  // Measure the flat sleeve before the scroll animation tilts its artwork.
  const coverSize = new ResizeObserver(([cover]) => {
    portal.style.setProperty('--portal-size', cover.contentRect.width / 2 + 'px');
  });
  coverSize.observe($('.sleeves .record'));

  const screen = $('.screen');
  const poster = $('#screen-play img');

  entrance.onclick = async (event) => {
    if (still || !spiral.naturalWidth || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if ($('.portal-flight')) return;
    trip?.abort();
    poster.loading = 'eager';

    // A fixed copy can expand beyond the archive without displacing the covers.
    const bounds = portal.getBoundingClientRect();
    const flight = document.createElement('div');
    flight.className = 'portal-flight';
    flight.setAttribute('aria-hidden', 'true');
    const copy = portal.cloneNode(true);
    copy.style.left = bounds.left + 'px';
    copy.style.top = bounds.top + 'px';
    copy.querySelector('img').loading = 'eager';
    flight.append(copy);
    document.body.append(flight);
    const rotation = copy.querySelector('img').getAnimations()[0];
    if (rotation) rotation.currentTime = spiral.getAnimations()[0]?.currentTime ?? 0;

    const x = (innerWidth - bounds.width) / 2 - bounds.left;
    const y = (innerHeight - bounds.height) / 2 - bounds.top;
    const scale = Math.hypot(innerWidth, innerHeight) * 1.65 / bounds.width;
    const center = 'translate(' + x + 'px, ' + y + 'px)';
    const zoom = copy.animate([
      { transform: 'translate(0, 0) scale(1) rotate(0deg)' },
      { transform: center + ' scale(3) rotate(-12deg)', offset: 0.42 },
      { transform: center + ' scale(' + scale + ') rotate(-55deg)' }
    ], { duration: 1200, easing: 'cubic-bezier(.55,0,.35,1)', fill: 'forwards' });

    const controller = new AbortController();
    trip = controller;
    const animations = [zoom];
    controller.signal.addEventListener('abort', () => {
      for (const animation of animations) animation.cancel();
    }, { once: true });
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate']) {
      window.addEventListener(type, () => controller.abort(), { passive: true, signal: controller.signal });
    }
    try {
      await zoom.finished;
      const target = $(entrance.hash);
      if (location.hash !== entrance.hash) history.pushState(null, '', entrance.hash);
      target.scrollIntoView({ behavior: 'instant' });
      target.tabIndex = -1;
      target.focus({ preventScroll: true });

      // Reveal the actual player. Its final frame is also the clickable poster.
      screen.classList.add('arriving');
      const rect = screen.getBoundingClientRect();
      const offset = innerHeight / 2 - rect.top - rect.height / 2;
      const fill = Math.max(innerWidth / rect.width, innerHeight / rect.height) * 1.08;
      const settle = screen.animate([
        { transform: 'translateY(' + offset + 'px) scale(' + fill + ')' },
        { transform: 'none' }
      ], { delay: 220, duration: 1160, fill: 'backwards', easing: 'cubic-bezier(.5,0,.2,1)' });
      flight.classList.add('opening');
      const open = flight.animate([
        { '--aperture': '-23%' }, { '--aperture': '101%' }
      ], { duration: 870, easing: 'ease-in-out', fill: 'forwards' });
      animations.push(settle, open);
      await settle.finished;
    } catch (error) {
      if (error.name !== 'AbortError') throw error;
    } finally {
      controller.abort();
      screen.classList.remove('arriving');
      flight.remove();
    }
  };

  // Hero is an offline command palette. Text never leaves the page.
  const guide = $('#guide'),
    question = $('#query'),
    reply = $('#reply');
  $('#hero').onclick = () => guide.showModal();
  $('#shut').onclick = () => guide.close();
  guide.onclick = (e) => {
    const r = guide.getBoundingClientRect();
    if (
      e.target === guide &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      guide.close();
  };
  function direct(words) {
    const text = words.toLowerCase().trim();
    let answer = 'I know the records, the videos and where the clones are kept. Try one of those.';
    if (/trivia|behind the scenes/.test(text)) {
      reply.textContent = current === 2
        ? 'The six exposures are slices of the Elemeno cover. They line up as you go into Records.'
        : 'The gold trace on the Cutting Lathe comes from the same measured levels as the waveform in the player. Change tracks and watch the trace change.';
      return;
    }
    if (/clone|tank|lathe|vortex|spiral|eye|witness|malkovich|hotel|channel|zero|elemeno|contact sheet|sun/.test(text)) {
      guide.close();
      window.scrollTo({ top: 0, behavior: 'instant' });
      const channel = /clone|tank/.test(text);
      scene(
        channel || /hotel|channel|zero/.test(text) ? 3 : /lathe|vortex|spiral/.test(text) ? 1 : /elemeno|contact sheet|sun/.test(text) ? 2 : 0,
      );
      if (channel) {
        instrument.tune(1);
        immerse(true);
      }
      return;
    }
    const links = [
      [/portal|what.s next|new music|new song|latest release/, 'film'],
      [/records?|album|listen|vinyl/, 'transmissions'],
      [/film|vid|watch|vampire/, 'film'],
      [/bio|contact|email|studio|booking/, 'bio'],
    ];
    for (const [pattern, id] of links) {
      if (pattern.test(text)) {
        guide.close();
        enter(id);
        return;
      }
    }
    if (/cat|hero|claudio|kitt|meow/.test(text)) {
      answer = 'Claudio and I supervise the sessions. Mostly from the warmest piece of equipment.';
      $('#cats').hidden = false;
    } else if (/next|skip|prev|play|pause|stop|music|song/.test(text)) {
      if (/next|skip|prev/.test(text)) skip(text.includes('prev') ? -1 : 1);
      if (/stop|pause/.test(text)) audio.pause();
      else if (audio.paused) play();
      guide.close();
      return;
    } else if (/hello|hey|^hi\b/.test(text))
      answer = 'Hello, human. You get one request before I fall asleep.';
    reply.textContent = answer;
    question.focus();
  }
  $('#ask').onsubmit = (e) => {
    e.preventDefault();
    direct(question.value);
    question.value = '';
  };
  document.querySelectorAll('[data-go]').forEach((el) => (el.onclick = () => direct(el.dataset.go)));
  select(0);
  setMotion(reduced.matches);
})();
