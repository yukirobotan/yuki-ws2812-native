/**
 * Effects Engine for WS2812 LEDs
 * Inspired by WLED effects
 */

// HSV to RGB conversion
function hsvToRgb(h, s, v) {
  h = h - Math.floor(h);
  s = Math.max(0, Math.min(1, s));
  v = Math.max(0, Math.min(1, v));

  let r, g, b;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }

  return ((Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255));
}

// Extract RGB components
function getRgb(color) {
  return {
    r: (color >> 16) & 0xFF,
    g: (color >> 8) & 0xFF,
    b: color & 0xFF
  };
}

// Combine RGB components
function rgb(r, g, b) {
  return ((Math.round(r) & 0xFF) << 16) | ((Math.round(g) & 0xFF) << 8) | (Math.round(b) & 0xFF);
}

// Blend two colors
function blend(c1, c2, ratio) {
  const a = getRgb(c1);
  const b = getRgb(c2);
  return rgb(
    a.r + (b.r - a.r) * ratio,
    a.g + (b.g - a.g) * ratio,
    a.b + (b.b - a.b) * ratio
  );
}

// Scale color brightness
function scale(color, factor) {
  const c = getRgb(color);
  return rgb(c.r * factor, c.g * factor, c.b * factor);
}

// Random integer
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Effects Engine
 */
class EffectsEngine {
  constructor(ws2812) {
    this.ws = ws2812;
    this.count = ws2812.count;
    this.running = false;
    this.effect = 'solid';
    this.params = {
      color1: 0xff0000,
      color2: 0x00ff00,
      color3: 0x0000ff,
      speed: 0.5,
      intensity: 0.5,
      palette: 'default'
    };
    this.fps = 60;
    this.interval = null;
    this.startTime = 0;

    // Effect state
    this._state = {};
  }

  setEffect(name, params = {}) {
    this.effect = name;
    Object.assign(this.params, params);
    this._state = {}; // Reset state for new effect
    this._initEffect();
  }

  setParams(params) {
    Object.assign(this.params, params);
  }

  start(fps = 60) {
    if (this.running) this.stop();
    this.fps = fps;
    this.running = true;
    this.startTime = Date.now();
    this._initEffect();

    this.interval = setInterval(() => {
      this._renderFrame();
    }, 1000 / this.fps);
  }

  stop() {
    this.running = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  _initEffect() {
    const n = this.count;
    switch (this.effect) {
      case 'fire':
        this._state.heat = new Array(n).fill(0);
        break;
      case 'meteor':
        this._state.pos = 0;
        break;
      case 'bouncingBalls':
        const ballCount = Math.max(1, Math.floor(this.params.intensity * 5) + 1);
        this._state.balls = [];
        for (let i = 0; i < ballCount; i++) {
          this._state.balls.push({
            pos: 0,
            vel: Math.sqrt(2 * 9.8 * (n * 0.8)),
            color: hsvToRgb(i / ballCount, 1, 1)
          });
        }
        this._state.lastTime = Date.now();
        break;
      case 'twinkle':
      case 'sparkle':
        this._state.pixels = new Array(n).fill(0);
        break;
      case 'larson':
        this._state.pos = 0;
        this._state.dir = 1;
        break;
      case 'colorWaves':
        break;
      case 'fireworks':
        this._state.particles = [];
        this._state.lastLaunch = 0;
        break;
      case 'candle':
        this._state.flicker = new Array(n).fill(255);
        break;
      case 'audioLevel':
        this._state.level = 0;
        this._state.peak = 0;
        this._state.peakDecay = 0;
        break;
    }
  }

  _renderFrame() {
    const t = (Date.now() - this.startTime) / 1000;
    const p = this.params;

    switch (this.effect) {
      case 'solid': this._fxSolid(); break;
      case 'blink': this._fxBlink(t); break;
      case 'breath': this._fxBreath(t); break;
      case 'rainbow': this._fxRainbow(t); break;
      case 'rainbowCycle': this._fxRainbowCycle(t); break;
      case 'chase': this._fxChase(t); break;
      case 'colorWipe': this._fxColorWipe(t); break;
      case 'fire': this._fxFire(); break;
      case 'meteor': this._fxMeteor(t); break;
      case 'twinkle': this._fxTwinkle(); break;
      case 'sparkle': this._fxSparkle(); break;
      case 'larson': this._fxLarson(t); break;
      case 'colorWaves': this._fxColorWaves(t); break;
      case 'bouncingBalls': this._fxBouncingBalls(); break;
      case 'fireworks': this._fxFireworks(t); break;
      case 'candle': this._fxCandle(); break;
      case 'gradient': this._fxGradient(); break;
      case 'audioLevel': this._fxAudioLevel(); break;
      default: this._fxSolid();
    }

    this.ws.render();
  }

  // --- Effects ---

  _fxSolid() {
    this.ws.fill(this.params.color1);
  }

  _fxBlink(t) {
    const hz = 0.5 + this.params.speed * 7.5;
    const on = (t * hz) % 1 < 0.5;
    this.ws.fill(on ? this.params.color1 : 0);
  }

  _fxBreath(t) {
    const hz = 0.08 + this.params.speed * 0.9;
    let s = 0.5 + 0.5 * Math.sin(2 * Math.PI * t * hz);
    s = Math.pow(s, 2.2); // Gamma correction
    this.ws.fill(scale(this.params.color1, s));
  }

  _fxRainbow(t) {
    const rate = 0.02 + this.params.speed * 0.45;
    const base = (t * rate) % 1;
    for (let i = 0; i < this.count; i++) {
      const h = (base + i / this.count) % 1;
      this.ws.setPixel(i, hsvToRgb(h, 1, 1));
    }
  }

  _fxRainbowCycle(t) {
    const rate = 0.1 + this.params.speed * 2;
    const offset = (t * rate) % 1;
    for (let i = 0; i < this.count; i++) {
      const h = (i / this.count + offset) % 1;
      this.ws.setPixel(i, hsvToRgb(h, 1, 1));
    }
  }

  _fxChase(t) {
    const hz = 0.3 + this.params.speed * 8;
    const head = Math.floor((t * hz % 1) * this.count);
    const tail = Math.max(1, Math.round(1 + this.params.intensity * (this.count / 2)));

    this.ws.fill(0);
    for (let k = 0; k < tail; k++) {
      const idx = (head - k + this.count) % this.count;
      const a = Math.pow(1 - k / tail, 2);
      this.ws.setPixel(idx, scale(this.params.color1, a));
    }
  }

  _fxColorWipe(t) {
    const hz = 0.2 + this.params.speed * 1.5;
    const phase = (t * hz) % 2;
    const pos = phase < 1 ? Math.floor(phase * this.count) : Math.floor((2 - phase) * this.count);
    const color = phase < 1 ? this.params.color1 : this.params.color2;

    for (let i = 0; i < this.count; i++) {
      this.ws.setPixel(i, i <= pos ? color : (phase < 1 ? this.params.color2 : this.params.color1));
    }
  }

  _fxFire() {
    const heat = this._state.heat;
    const cooling = 55 + (1 - this.params.intensity) * 100;
    const sparking = 50 + this.params.intensity * 150;

    // Cool down
    for (let i = 0; i < this.count; i++) {
      heat[i] = Math.max(0, heat[i] - randInt(0, Math.floor(cooling / this.count) + 2));
    }

    // Heat diffusion
    for (let i = this.count - 1; i >= 2; i--) {
      heat[i] = (heat[i - 1] + heat[i - 2] * 2) / 3;
    }

    // Spark
    if (Math.random() * 255 < sparking) {
      const y = randInt(0, Math.min(7, this.count - 1));
      heat[y] = Math.min(255, heat[y] + randInt(160, 255));
    }

    // Map heat to color
    for (let i = 0; i < this.count; i++) {
      const h = heat[i];
      let color;
      if (h < 85) {
        color = rgb(h * 3, 0, 0);
      } else if (h < 170) {
        color = rgb(255, (h - 85) * 3, 0);
      } else {
        color = rgb(255, 255, (h - 170) * 3);
      }
      this.ws.setPixel(i, color);
    }
  }

  _fxMeteor(t) {
    const speed = 0.5 + this.params.speed * 4;
    const size = Math.max(1, Math.floor(this.params.intensity * 5) + 2);
    const pos = Math.floor((t * speed * this.count) % (this.count * 2));

    // Fade all pixels
    for (let i = 0; i < this.count; i++) {
      const c = getRgb(this.ws.getPixel(i));
      this.ws.setPixel(i, rgb(c.r * 0.75, c.g * 0.75, c.b * 0.75));
    }

    // Draw meteor
    for (let i = 0; i < size; i++) {
      const idx = pos - i;
      if (idx >= 0 && idx < this.count) {
        const bright = 1 - (i / size) * 0.5;
        this.ws.setPixel(idx, scale(this.params.color1, bright));
      }
    }
  }

  _fxTwinkle() {
    const pixels = this._state.pixels;
    const chance = 0.02 + this.params.intensity * 0.15;

    for (let i = 0; i < this.count; i++) {
      if (pixels[i] > 0) {
        pixels[i] = Math.max(0, pixels[i] - (5 + this.params.speed * 20));
      } else if (Math.random() < chance) {
        pixels[i] = 255;
      }
      this.ws.setPixel(i, scale(this.params.color1, pixels[i] / 255));
    }
  }

  _fxSparkle() {
    this.ws.fill(this.params.color2 || 0);
    const sparks = Math.max(1, Math.floor(this.params.intensity * 4) + 1);
    for (let i = 0; i < sparks; i++) {
      this.ws.setPixel(randInt(0, this.count - 1), this.params.color1);
    }
  }

  _fxLarson(t) {
    const speed = 0.3 + this.params.speed * 3;
    const width = Math.max(1, Math.floor(this.params.intensity * 4) + 1);

    // Calculate position (bouncing)
    const period = (this.count - 1) * 2;
    const rawPos = (t * speed * this.count) % period;
    const pos = rawPos < this.count ? rawPos : period - rawPos;

    this.ws.fill(0);

    for (let i = 0; i < this.count; i++) {
      const dist = Math.abs(i - pos);
      if (dist < width) {
        const bright = 1 - (dist / width);
        this.ws.setPixel(i, scale(this.params.color1, bright * bright));
      }
    }
  }

  _fxColorWaves(t) {
    const speed = 0.1 + this.params.speed * 0.5;
    for (let i = 0; i < this.count; i++) {
      const wave1 = Math.sin(i * 0.3 + t * speed * 5);
      const wave2 = Math.sin(i * 0.5 + t * speed * 3);
      const wave3 = Math.sin(i * 0.7 + t * speed * 7);

      const r = Math.floor(((wave1 + 1) / 2) * 255);
      const g = Math.floor(((wave2 + 1) / 2) * 255);
      const b = Math.floor(((wave3 + 1) / 2) * 255);

      this.ws.setPixel(i, rgb(r, g, b));
    }
  }

  _fxBouncingBalls() {
    const now = Date.now();
    const dt = (now - this._state.lastTime) / 1000;
    this._state.lastTime = now;

    const gravity = 9.8 * (this.count / 2);
    const damping = 0.9 - this.params.speed * 0.2;

    this.ws.fill(0);

    for (const ball of this._state.balls) {
      ball.vel -= gravity * dt;
      ball.pos += ball.vel * dt;

      if (ball.pos < 0) {
        ball.pos = 0;
        ball.vel = -ball.vel * damping;
        if (Math.abs(ball.vel) < 1) {
          ball.vel = Math.sqrt(2 * gravity * (this.count * 0.8));
        }
      }

      const idx = Math.floor(ball.pos);
      if (idx >= 0 && idx < this.count) {
        this.ws.setPixel(idx, ball.color);
      }
    }
  }

  _fxFireworks(t) {
    const particles = this._state.particles;
    const launchInterval = 1 / (0.5 + this.params.speed * 2);

    // Launch new firework
    if (t - this._state.lastLaunch > launchInterval) {
      this._state.lastLaunch = t;
      const color = hsvToRgb(Math.random(), 1, 1);
      const center = randInt(2, this.count - 3);
      for (let i = 0; i < 5 + this.params.intensity * 10; i++) {
        particles.push({
          pos: center,
          vel: (Math.random() - 0.5) * 20 * (0.5 + this.params.intensity),
          color,
          life: 1
        });
      }
    }

    this.ws.fill(0);

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.pos += p.vel * 0.05;
      p.vel *= 0.95;
      p.life -= 0.02 + this.params.speed * 0.03;

      if (p.life <= 0 || p.pos < 0 || p.pos >= this.count) {
        particles.splice(i, 1);
      } else {
        const idx = Math.floor(p.pos);
        if (idx >= 0 && idx < this.count) {
          const current = this.ws.getPixel(idx);
          this.ws.setPixel(idx, blend(current, scale(p.color, p.life), 0.5));
        }
      }
    }
  }

  _fxCandle() {
    const flicker = this._state.flicker;

    for (let i = 0; i < this.count; i++) {
      // Random flicker
      const target = 180 + randInt(0, 75);
      flicker[i] += (target - flicker[i]) * (0.1 + this.params.speed * 0.3);

      const brightness = flicker[i] / 255;
      // Warm candle color
      const r = Math.floor(255 * brightness);
      const g = Math.floor(147 * brightness * (0.8 + Math.random() * 0.2));
      const b = Math.floor(41 * brightness * 0.5);

      this.ws.setPixel(i, rgb(r, g, b));
    }
  }

  _fxGradient() {
    for (let i = 0; i < this.count; i++) {
      const ratio = i / (this.count - 1);
      this.ws.setPixel(i, blend(this.params.color1, this.params.color2, ratio));
    }
  }

  // Audio-reactive effect (call setAudioLevel() to update)
  _fxAudioLevel() {
    const level = this._state.level;
    const peak = this._state.peak;
    const litPixels = Math.floor(level * this.count);

    for (let i = 0; i < this.count; i++) {
      if (i < litPixels) {
        // Color based on position (green -> yellow -> red)
        const ratio = i / this.count;
        let color;
        if (ratio < 0.6) {
          color = 0x00ff00; // Green
        } else if (ratio < 0.8) {
          color = 0xffff00; // Yellow
        } else {
          color = 0xff0000; // Red
        }
        this.ws.setPixel(i, color);
      } else {
        this.ws.setPixel(i, 0);
      }
    }

    // Peak indicator
    const peakIdx = Math.floor(peak * (this.count - 1));
    if (peakIdx >= 0 && peakIdx < this.count) {
      this.ws.setPixel(peakIdx, 0xffffff);
    }

    // Decay peak
    this._state.peak = Math.max(level, this._state.peak - 0.02);
  }

  // External method to set audio level (0-1)
  setAudioLevel(level) {
    this._state.level = Math.max(0, Math.min(1, level));
    if (level > this._state.peak) {
      this._state.peak = level;
    }
  }
}

// List of available effects
const EFFECTS = [
  'solid',
  'blink',
  'breath',
  'rainbow',
  'rainbowCycle',
  'chase',
  'colorWipe',
  'fire',
  'meteor',
  'twinkle',
  'sparkle',
  'larson',
  'colorWaves',
  'bouncingBalls',
  'fireworks',
  'candle',
  'gradient',
  'audioLevel'
];

module.exports = { EffectsEngine, EFFECTS, hsvToRgb, rgb, getRgb, blend, scale };
