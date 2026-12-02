// The renderer: paints the night garden from the world state and nothing else.
// Deep indigo sky, a fat moon, hedge silhouettes, one warm lantern. The HUD the
// arcade contract asks for is always on the playfield: score across the top,
// wicks in the bottom-left corner, the wave number at the top-left, the oil
// gauge at the bottom-right.
import { BEAM, COLOURS, FIELD, KEEPER, MOTHS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const W = FIELD.width;
const H = FIELD.height;
const GROUND = H - 76;

// Stars are dealt once, from a fixed seed, so every frame and every screenshot agrees.
const STARS = (() => {
  let s = 1234567;
  const rnd = () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  return Array.from({ length: 130 }, () => ({
    x: rnd() * W,
    y: rnd() * H * 0.62,
    r: 0.8 + rnd() * 1.7,
    tw: rnd() * Math.PI * 2,
  }));
})();

// Hedge tufts along the bottom, also fixed.
const TUFTS = (() => {
  let s = 987654;
  const rnd = () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  return Array.from({ length: 46 }, () => ({ x: rnd() * W, h: 10 + rnd() * 22, lean: rnd() * 8 - 4 }));
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.width / W, canvas.height / H);
    return { scale, ox: (canvas.width - W * scale) / 2, oy: (canvas.height - H * scale) / 2 };
  }

  function drawSky(state) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, COLOURS.skyTop);
    sky.addColorStop(1, COLOURS.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    for (const star of STARS) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 0.7 + star.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#e8e4ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The moon, fat and pale, top-right.
    const glow = ctx.createRadialGradient(1096, 128, 10, 1096, 128, 150);
    glow.addColorStop(0, 'rgba(244,234,208,0.35)');
    glow.addColorStop(1, 'rgba(244,234,208,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(920, 0, 360, 320);
    ctx.fillStyle = '#f4ead0';
    ctx.beginPath();
    ctx.arc(1096, 128, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,175,140,0.5)';
    ctx.beginPath();
    ctx.arc(1078, 112, 10, 0, Math.PI * 2);
    ctx.arc(1114, 148, 7, 0, Math.PI * 2);
    ctx.arc(1108, 104, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGarden() {
    ctx.fillStyle = COLOURS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, GROUND - 60);
    ctx.bezierCurveTo(300, GROUND - 150, 520, GROUND - 40, 800, GROUND - 96);
    ctx.bezierCurveTo(1020, GROUND - 132, 1180, GROUND - 70, W, GROUND - 104);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLOURS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, GROUND + 8);
    ctx.bezierCurveTo(360, GROUND - 34, 760, GROUND + 30, W, GROUND - 12);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    // The hedge the keeper walks: a scalloped band along the bottom.
    ctx.fillStyle = COLOURS.hedge;
    ctx.fillRect(0, GROUND + 26, W, H - GROUND - 26);
    ctx.beginPath();
    for (let x = 0; x <= W; x += 64) ctx.arc(x + 32, GROUND + 28, 34, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(47,216,200,0.25)';
    ctx.lineWidth = 2;
    for (const tuft of TUFTS) {
      ctx.beginPath();
      ctx.moveTo(tuft.x, H);
      ctx.quadraticCurveTo(tuft.x + tuft.lean, H - tuft.h * 0.6, tuft.x + tuft.lean * 1.6, H - tuft.h);
      ctx.stroke();
    }
    // Sleeping glow-flowers in the hedge.
    ctx.fillStyle = 'rgba(255,182,60,0.8)';
    for (let i = 0; i < TUFTS.length; i += 3) {
      ctx.beginPath();
      ctx.arc(TUFTS[i].x + 6, GROUND + 52 + (i % 4) * 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBeam(state, flame) {
    if (!state.beam.lit) return;
    const topY = flame.y - BEAM.length;
    const spread = Math.tan(BEAM.halfAngle) * BEAM.length;
    const flicker = 0.9 + 0.1 * Math.sin(state.time * 37) * Math.sin(state.time * 23);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(flame.x - spread, 0, flame.x + spread, 0);
    grad.addColorStop(0, 'rgba(255,170,50,0)');
    grad.addColorStop(0.5, `rgba(255,190,80,${0.30 * flicker})`);
    grad.addColorStop(1, 'rgba(255,170,50,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(flame.x, flame.y);
    ctx.lineTo(flame.x - spread, topY);
    ctx.lineTo(flame.x + spread, topY);
    ctx.closePath();
    ctx.fill();
    const core = ctx.createLinearGradient(flame.x - spread * 0.4, 0, flame.x + spread * 0.4, 0);
    core.addColorStop(0, 'rgba(255,230,160,0)');
    core.addColorStop(0.5, `rgba(255,236,180,${0.35 * flicker})`);
    core.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(flame.x, flame.y);
    ctx.lineTo(flame.x - spread * 0.4, topY);
    ctx.lineTo(flame.x + spread * 0.4, topY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMoth(moth, time) {
    const spec = MOTHS[moth.kind];
    const flap = Math.sin(moth.age * 16 + moth.phase) * 0.55;
    ctx.save();
    ctx.translate(moth.x, moth.y);
    ctx.rotate(Math.sin(moth.age * 2.2 + moth.phase) * 0.18);
    ctx.shadowColor = spec.colour;
    ctx.shadowBlur = 16;
    ctx.fillStyle = spec.wing;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.5 + flap * side * 0.4));
      ctx.beginPath();
      ctx.ellipse(side * moth.r * 0.85, -moth.r * 0.15, moth.r * 0.95, moth.r * 0.55, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = spec.colour;
    ctx.beginPath();
    ctx.ellipse(0, 0, moth.r * 0.34, moth.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241447';
    ctx.beginPath();
    ctx.arc(0, -moth.r * 0.55, moth.r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    if (moth.kind === 'gilded') {
      ctx.fillStyle = '#fff3c4';
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.arc(dx, -moth.r - 2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // Beam exposure: a ring that closes as the light takes hold.
    if (moth.exposure > 0.02) {
      ctx.strokeStyle = COLOURS.amberHot;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(moth.x, moth.y, moth.r + 7, -Math.PI / 2, -Math.PI / 2 + (moth.exposure / spec.exposure) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawKeeper(state, flame) {
    const x = state.keeper.x;
    const base = H - 6;
    // Lantern light pooling around the keeper.
    const pool = ctx.createRadialGradient(x, flame.y, 8, x, flame.y, 190);
    pool.addColorStop(0, 'rgba(255,182,60,0.40)');
    pool.addColorStop(1, 'rgba(255,182,60,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(x - 200, flame.y - 200, 400, 400);
    // Cloak: a tall hooded robe, deep teal against the night.
    ctx.fillStyle = '#12403c';
    ctx.beginPath();
    ctx.moveTo(x, base - 118);
    ctx.bezierCurveTo(x + 34, base - 84, x + 38, base - 30, x + 44, base);
    ctx.lineTo(x - 44, base);
    ctx.bezierCurveTo(x - 38, base - 30, x - 34, base - 84, x, base - 118);
    ctx.fill();
    ctx.strokeStyle = COLOURS.amber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 44, base - 2);
    ctx.lineTo(x + 44, base - 2);
    ctx.stroke();
    // Face in the hood.
    ctx.fillStyle = '#f2c894';
    ctx.beginPath();
    ctx.arc(x, base - 100, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d2a28';
    ctx.beginPath();
    ctx.arc(x, base - 104, 15, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    // The raised arm and the lantern itself, at the flame point.
    ctx.strokeStyle = '#12403c';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x + 10, base - 62);
    ctx.lineTo(flame.x + 4, flame.y + 16);
    ctx.stroke();
    const blink = state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0;
    if (!blink) {
      ctx.strokeStyle = COLOURS.amber;
      ctx.lineWidth = 3;
      roundRect(ctx, flame.x - 10, flame.y - 12, 20, 26, 4);
      ctx.stroke();
      ctx.fillStyle = COLOURS.amberHot;
      ctx.beginPath();
      ctx.arc(flame.x, flame.y + 1, 6 + Math.sin(state.time * 9) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSparks(state) {
    for (const spark of state.sparks) {
      const a = 1 - spark.age / spark.life;
      ctx.globalAlpha = a;
      ctx.fillStyle = spark.colour;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const fl of state.floaters) {
      const a = 1 - fl.age / fl.life;
      ctx.globalAlpha = a;
      ctx.fillStyle = fl.colour;
      ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  function flameIcon(x, y, lit) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = lit ? COLOURS.amber : 'rgba(157,148,200,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.bezierCurveTo(8, -2, 9, 4, 0, 12);
    ctx.bezierCurveTo(-9, 4, -8, -2, 0, -13);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = COLOURS.amberHot;
      ctx.beginPath();
      ctx.arc(0, 5, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(state, best, muted) {
    ctx.textBaseline = 'alphabetic';
    // Wave, top-left.
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.cream;
    ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`WAVE ${Math.max(1, state.wave)}`, 26, 46);
    // Score, top-centre, with the streak multiplier riding under it.
    ctx.textAlign = 'center';
    ctx.fillStyle = COLOURS.cream;
    ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(state.score).padStart(6, '0'), W / 2, 52);
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLOURS.dim;
    ctx.fillText('SCORE', W / 2, 76);
    if (state.mult > 1) {
      ctx.fillStyle = COLOURS.teal;
      ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`STREAK ×${state.mult}`, W / 2, 106);
    }
    // Best, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, W - 26, 46);
    // Wicks, bottom-left corner.
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('WICKS', 26, H - 42);
    for (let i = 0; i < 3; i += 1) flameIcon(44 + i * 34, H - 18, i < state.wicks);
    // Oil, bottom-right corner.
    ctx.fillText('OIL', W - 196, H - 42);
    ctx.strokeStyle = 'rgba(253,243,216,0.5)';
    ctx.lineWidth = 2;
    roundRect(ctx, W - 196, H - 34, 170, 16, 8);
    ctx.stroke();
    ctx.fillStyle = state.beam.locked ? COLOURS.danger : COLOURS.amber;
    const oilW = Math.max(0, 162 * state.beam.oil);
    if (oilW > 2) {
      roundRect(ctx, W - 192, H - 30, oilW, 8, 4);
      ctx.fill();
    }
    if (muted) {
      ctx.textAlign = 'right';
      ctx.fillStyle = COLOURS.dim;
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('MUTED', W - 26, 76);
    }
    // Wave banner.
    if (state.bannerT > 0 && state.banner) {
      const a = Math.min(1, state.bannerT / 0.5);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.fillStyle = COLOURS.amberHot;
      ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
      ctx.shadowColor = COLOURS.amber;
      ctx.shadowBlur = 24;
      ctx.fillText(state.banner, W / 2, 300);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }

  function centreLines(lines) {
    ctx.textAlign = 'center';
    for (const line of lines) {
      ctx.fillStyle = line.colour;
      ctx.font = line.font;
      if (line.glow) {
        ctx.shadowColor = line.glow;
        ctx.shadowBlur = 30;
      }
      ctx.fillText(line.text, W / 2, line.y);
      ctx.shadowBlur = 0;
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,6,24,0.45)';
    ctx.fillRect(0, 0, W, H);
    centreLines([
      { text: 'MOTHLIGHT', y: 300, font: '900 118px "Segoe UI", system-ui, sans-serif', colour: COLOURS.amberHot, glow: COLOURS.amber },
      { text: 'KEEPER OF THE LAST LANTERN', y: 356, font: '700 30px "Segoe UI", system-ui, sans-serif', colour: COLOURS.teal },
      { text: 'The moths are riding the dark down to your flame.', y: 452, font: '400 27px "Segoe UI", system-ui, sans-serif', colour: COLOURS.cream },
      { text: 'Dazzle them in the beam before they reach it — the closer they get, the more they pay.', y: 492, font: '400 27px "Segoe UI", system-ui, sans-serif', colour: COLOURS.cream },
      { text: 'MOVE  ← →  or  A / D  or the mouse      BEAM  hold SPACE or the mouse button', y: 566, font: '700 23px "Segoe UI", system-ui, sans-serif', colour: COLOURS.dim },
      { text: 'Mind the oil: an emptied lamp must refill before it lights again.', y: 602, font: '400 23px "Segoe UI", system-ui, sans-serif', colour: COLOURS.dim },
      { text: 'PRESS SPACE OR CLICK TO PLAY', y: 700, font: '800 34px "Segoe UI", system-ui, sans-serif', colour: COLOURS.amber },
      ...(best > 0 ? [{ text: `BEST ${best}`, y: 756, font: '700 24px "Segoe UI", system-ui, sans-serif', colour: COLOURS.dim }] : []),
    ]);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6,4,18,0.66)';
    ctx.fillRect(0, 0, W, H);
    centreLines([
      { text: 'THE FLAME IS OUT', y: 330, font: '900 84px "Segoe UI", system-ui, sans-serif', colour: COLOURS.danger, glow: '#a32418' },
      { text: `FINAL SCORE  ${state.score}`, y: 452, font: '800 46px "Segoe UI", system-ui, sans-serif', colour: COLOURS.cream },
      { text: `BEST  ${Math.max(best, state.score)}`, y: 512, font: '700 30px "Segoe UI", system-ui, sans-serif', colour: COLOURS.dim },
      { text: `You popped ${state.pops} moths and reached wave ${state.wave}.`, y: 576, font: '400 26px "Segoe UI", system-ui, sans-serif', colour: COLOURS.cream },
      { text: 'PRESS SPACE OR CLICK TO LIGHT IT AGAIN', y: 676, font: '800 30px "Segoe UI", system-ui, sans-serif', colour: COLOURS.amber },
    ]);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,6,24,0.55)';
    ctx.fillRect(0, 0, W, H);
    centreLines([
      { text: 'PAUSED', y: 470, font: '900 72px "Segoe UI", system-ui, sans-serif', colour: COLOURS.cream },
      { text: 'Press P or SPACE to go on', y: 530, font: '400 26px "Segoe UI", system-ui, sans-serif', colour: COLOURS.dim },
    ]);
  }

  function draw(state, screen, best, flame, muted) {
    const { scale, ox, oy } = fit();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05050f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    if (state.shake > 0) {
      const s = state.shake * 9;
      ctx.translate((Math.sin(state.time * 71) * s) / scale * scale, (Math.cos(state.time * 83) * s) / scale * scale);
    }
    drawSky(state);
    drawGarden();
    drawBeam(state, flame);
    for (const moth of state.moths) drawMoth(moth, state.time);
    drawKeeper(state, flame);
    drawSparks(state);
    drawHud(state, best, muted);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw };
}
