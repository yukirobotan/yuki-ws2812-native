// WS2812 LED driver for Raspberry Pi
//
// On RPi 5: Uses SPI (GPIO 20 / pin 38) - requires dtoverlay=spi1-1cs
// On RPi 4 and older: Uses native rpi_ws281x (GPIO 18 default)
//
// Usage:
//   const { WS2812, EffectsEngine, EFFECTS } = require('yuki-ws2812-native');
//   const ring = new WS2812({ count: 12, brightness: 0.25 });
//   await ring.init();
//
//   const fx = new EffectsEngine(ring);
//   fx.setEffect('fire');
//   fx.start(60);

const fs = require('fs');

function isRPi5() {
  try {
    const model = fs.readFileSync('/proc/device-tree/model', 'utf8');
    return model.includes('Raspberry Pi 5');
  } catch {
    return false;
  }
}

// Load appropriate WS2812 driver
let WS2812;
if (isRPi5()) {
  WS2812 = require('./spi-ws2812.js').WS2812;
} else {
  // RPi 4 and older: Use native rpi_ws281x
  try {
    WS2812 = require('./build/Release/yuki_ws2812.node').WS2812;
  } catch {
    // Fallback to SPI if native not built
    WS2812 = require('./spi-ws2812.js').WS2812;
  }
}

// Load effects engine
const { EffectsEngine, EFFECTS, hsvToRgb, rgb, getRgb, blend, scale } = require('./effects.js');

// Load audio monitor
const { AudioMonitor, checkPulseAudio } = require('./audio-monitor.js');

module.exports = {
  WS2812,
  EffectsEngine,
  EFFECTS,
  AudioMonitor,
  checkPulseAudio,
  // Color utilities
  hsvToRgb,
  rgb,
  getRgb,
  blend,
  scale,
  // Platform detection
  isRPi5
};
