/**
 * WS2812 driver using SPI for Raspberry Pi 5
 * Uses /dev/spidev1.0 (GPIO 20 / pin 38)
 */

const spi = require('spi-device');

const SPI_SPEED = 2500000; // 2.5 MHz for WS2812 timing

// Encode a single byte to 3 SPI bytes (each bit -> 3 SPI bits)
function encodeByte(byte) {
  let result = 0n;
  for (let i = 7; i >= 0; i--) {
    const bit = (byte >> i) & 1;
    // bit 1 = 110, bit 0 = 100
    result = (result << 3n) | (bit ? 0b110n : 0b100n);
  }
  return [
    Number((result >> 16n) & 0xFFn),
    Number((result >> 8n) & 0xFFn),
    Number(result & 0xFFn)
  ];
}

class WS2812 {
  constructor(options = {}) {
    this.count = options.count || 12;
    this.brightness = Math.max(0, Math.min(1, options.brightness ?? 1.0));
    this.spiDevice = options.spiDevice ?? 1;  // SPI1 by default (RPi 5)
    this.spiChannel = options.spiChannel ?? 0;

    // Internal pixel buffer (0x00RRGGBB format)
    this._pixels = new Uint32Array(this.count);
    this._device = null;
    this._ready = false;
    this._initPromise = this._init();
  }

  async _init() {
    return new Promise((resolve, reject) => {
      this._device = spi.open(this.spiDevice, this.spiChannel, (err) => {
        if (err) {
          reject(new Error(`SPI open failed: ${err.message}`));
          return;
        }
        this._ready = true;
        resolve();
      });
    });
  }

  _ensureReady() {
    if (!this._ready) {
      throw new Error('WS2812 not initialized. Call await init() first or use callback.');
    }
  }

  // Build SPI buffer from pixel array
  _buildBuffer() {
    const bytesPerLed = 9; // 3 colors * 3 SPI bytes each
    const resetBytes = 90; // Reset pulse (~300us at 2.5MHz)
    const buffer = Buffer.alloc(this.count * bytesPerLed + resetBytes);

    let offset = 0;
    for (let i = 0; i < this.count; i++) {
      const pixel = this._pixels[i];
      // Apply brightness
      const r = Math.floor(((pixel >> 16) & 0xFF) * this.brightness);
      const g = Math.floor(((pixel >> 8) & 0xFF) * this.brightness);
      const b = Math.floor((pixel & 0xFF) * this.brightness);

      // WS2812 expects GRB order
      const encoded = [
        ...encodeByte(g),
        ...encodeByte(r),
        ...encodeByte(b)
      ];
      for (const byte of encoded) {
        buffer[offset++] = byte;
      }
    }
    // Reset bytes are already 0
    return buffer;
  }

  // --- Public API (matches native addon) ---

  setPixel(index, color) {
    if (index >= 0 && index < this.count) {
      this._pixels[index] = color & 0x00FFFFFF;
    }
  }

  getPixel(index) {
    if (index >= 0 && index < this.count) {
      return this._pixels[index];
    }
    return 0;
  }

  fill(color) {
    const c = color & 0x00FFFFFF;
    for (let i = 0; i < this.count; i++) {
      this._pixels[i] = c;
    }
  }

  clear() {
    this.fill(0);
  }

  setBrightness(b) {
    this.brightness = Math.max(0, Math.min(1, b));
  }

  getBrightness() {
    return this.brightness;
  }

  render(callback) {
    if (!this._ready) {
      const err = new Error('WS2812 not initialized');
      if (callback) { callback(err); return; }
      throw err;
    }

    const buffer = this._buildBuffer();
    const message = [{
      sendBuffer: buffer,
      byteLength: buffer.length,
      speedHz: SPI_SPEED
    }];

    if (callback) {
      this._device.transfer(message, callback);
    } else {
      return new Promise((resolve, reject) => {
        this._device.transfer(message, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }
  }

  // Sync render (blocking) - for compatibility with native addon
  renderSync() {
    this._ensureReady();
    const buffer = this._buildBuffer();
    // spi-device doesn't have sync transfer, use blocking approach
    return this._device.transferSync([{
      sendBuffer: buffer,
      byteLength: buffer.length,
      speedHz: SPI_SPEED
    }]);
  }

  close(callback) {
    if (this._device) {
      this.clear();
      const buffer = this._buildBuffer();
      this._device.transfer([{
        sendBuffer: buffer,
        byteLength: buffer.length,
        speedHz: SPI_SPEED
      }], () => {
        this._device.close((err) => {
          this._device = null;
          this._ready = false;
          if (callback) callback(err);
        });
      });
    } else if (callback) {
      callback();
    }
  }

  // Async initializer for waiting until ready
  async init() {
    await this._initPromise;
    return this;
  }
}

module.exports = { WS2812 };
