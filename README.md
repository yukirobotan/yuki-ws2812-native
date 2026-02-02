# yuki-ws2812-native

Node.js driver for WS2812 (NeoPixel) LEDs on Raspberry Pi with effects engine.

## Features

- **RPi 5 compatible** via SPI
- **17+ built-in effects** inspired by WLED
- **Audio-reactive mode** using system audio (PulseAudio)
- **Color utilities** (HSV, blend, scale)

## Platform Support

| Platform | Driver | Data Pin | Notes |
|----------|--------|----------|-------|
| **Raspberry Pi 5** | SPI | GPIO 20 (pin 38) | Requires SPI1 overlay |
| **Raspberry Pi 4/3/2** | rpi_ws281x | GPIO 18 (default) | Uses PWM/DMA |

The module auto-detects the platform and uses the appropriate driver.

## Installation

```bash
npm install
npm run rebuild
```

### Raspberry Pi 5 Setup

RPi 5 requires SPI1 to be enabled. Add to `/boot/firmware/config.txt`:

```
dtoverlay=spi1-1cs
```

Then reboot:

```bash
sudo reboot
```

After reboot, verify SPI1 is available:

```bash
ls /dev/spidev1.0
```

### Wiring (RPi 5)

| WS2812 | Raspberry Pi 5 |
|--------|----------------|
| DIN (Data) | GPIO 20 (Pin 38) |
| VCC | 5V |
| GND | GND |

## Basic Usage

```javascript
const { WS2812 } = require('yuki-ws2812-native');

async function main() {
  const ring = new WS2812({ count: 12, brightness: 0.25 });
  await ring.init();

  ring.fill(0xff0000);  // Red
  await ring.render();

  ring.close();
}

main();
```

## Effects Engine

```javascript
const { WS2812, EffectsEngine } = require('yuki-ws2812-native');

async function main() {
  const ring = new WS2812({ count: 12, brightness: 0.25 });
  await ring.init();

  const fx = new EffectsEngine(ring);
  fx.setEffect('fire', { intensity: 0.7 });
  fx.start(60);  // 60 FPS

  // Change effect
  fx.setEffect('rainbow', { speed: 0.5 });

  // Stop
  fx.stop();
}
```

### Available Effects

| Effect | Description |
|--------|-------------|
| `solid` | Solid color |
| `blink` | Blinking on/off |
| `breath` | Breathing/pulsing |
| `rainbow` | Moving rainbow |
| `rainbowCycle` | Static rainbow cycling |
| `chase` | Chasing dot with tail |
| `colorWipe` | Color wipe transition |
| `fire` | Fire simulation |
| `meteor` | Meteor with fading tail |
| `twinkle` | Random twinkling |
| `sparkle` | Random sparkles |
| `larson` | Knight Rider scanner |
| `colorWaves` | Sine wave colors |
| `bouncingBalls` | Physics-based bouncing |
| `fireworks` | Firework explosions |
| `candle` | Candle flicker |
| `gradient` | Two-color gradient |
| `audioLevel` | VU meter (audio-reactive) |

### Effect Parameters

```javascript
fx.setEffect('chase', {
  color1: 0xff0000,    // Primary color
  color2: 0x00ff00,    // Secondary color
  speed: 0.5,          // Speed (0.0 - 1.0)
  intensity: 0.5       // Intensity/size (0.0 - 1.0)
});
```

## Audio-Reactive Mode

React to system audio output:

```javascript
const { WS2812, EffectsEngine, AudioMonitor, checkPulseAudio } = require('yuki-ws2812-native');

async function main() {
  if (!await checkPulseAudio()) {
    console.error('PulseAudio required');
    return;
  }

  const ring = new WS2812({ count: 12, brightness: 0.5 });
  await ring.init();

  const fx = new EffectsEngine(ring);
  const audio = new AudioMonitor({ smoothing: 0.2 });

  fx.setEffect('audioLevel');
  fx.start(60);

  audio.on('level', ({ level }) => {
    fx.setAudioLevel(level);
  });

  audio.start();
}
```

## Examples

```bash
# Clear all LEDs
sudo node examples/clear.js

# Solid color
sudo node examples/solid-color.js ff0000 12

# Fire effect
sudo node examples/fire.js 12

# Demo all effects
sudo node examples/effects-demo.js

# Audio-reactive
sudo node examples/audio-reactive.js
```

## API Reference

### WS2812

| Method | Description |
|--------|-------------|
| `new WS2812(options)` | Create instance |
| `init()` | Initialize (async) |
| `setPixel(index, color)` | Set pixel (0xRRGGBB) |
| `getPixel(index)` | Get pixel color |
| `fill(color)` | Fill all pixels |
| `clear()` | Turn off all pixels |
| `setBrightness(value)` | Set brightness (0-1) |
| `render()` | Send to LEDs (async) |
| `close()` | Cleanup |

### EffectsEngine

| Method | Description |
|--------|-------------|
| `new EffectsEngine(ws2812)` | Create instance |
| `setEffect(name, params)` | Set active effect |
| `setParams(params)` | Update parameters |
| `start(fps)` | Start rendering |
| `stop()` | Stop rendering |
| `setAudioLevel(level)` | Set audio level (0-1) |

### Color Utilities

```javascript
const { hsvToRgb, rgb, getRgb, blend, scale } = require('yuki-ws2812-native');

hsvToRgb(0.5, 1, 1);        // HSV to RGB
rgb(255, 0, 0);              // RGB components to color
getRgb(0xff0000);            // Color to {r, g, b}
blend(0xff0000, 0x0000ff, 0.5); // Blend two colors
scale(0xff0000, 0.5);        // Scale brightness
```

## Why SPI on RPi 5?

Raspberry Pi 5 uses the new RP1 I/O controller which is incompatible with the traditional PWM/DMA approach used by rpi_ws281x. The SPI-based driver provides reliable timing for WS2812 LEDs.

## License

MIT
