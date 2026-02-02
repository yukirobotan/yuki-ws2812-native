/**
 * System Audio Monitor for Raspberry Pi
 * Captures audio output level from PulseAudio
 */

const { spawn } = require('child_process');
const EventEmitter = require('events');

class AudioMonitor extends EventEmitter {
  constructor(options = {}) {
    super();
    this.sampleRate = options.sampleRate || 20; // Hz
    this.smoothing = options.smoothing || 0.3;
    this.running = false;
    this.process = null;
    this.level = 0;
    this.peak = 0;
    this.peakHold = options.peakHold || 30; // frames
    this.peakCounter = 0;
  }

  /**
   * Start monitoring system audio
   * Uses pacat to capture PulseAudio monitor
   */
  start() {
    if (this.running) return;
    this.running = true;

    // Get default sink monitor
    this._findMonitor().then(monitor => {
      if (!monitor) {
        this.emit('error', new Error('No PulseAudio monitor found'));
        this.running = false;
        return;
      }

      this._startCapture(monitor);
    }).catch(err => {
      this.emit('error', err);
      this.running = false;
    });
  }

  stop() {
    this.running = false;
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
    if (this._interval) {
      clearInterval(this._interval);
      this._interval = null;
    }
  }

  async _findMonitor() {
    return new Promise((resolve, reject) => {
      const proc = spawn('pactl', ['list', 'short', 'sources']);
      let output = '';

      proc.stdout.on('data', data => { output += data.toString(); });
      proc.on('close', code => {
        if (code !== 0) {
          resolve(null);
          return;
        }

        // Find monitor source (usually ends with .monitor)
        const lines = output.trim().split('\n');
        for (const line of lines) {
          const parts = line.split('\t');
          if (parts.length >= 2 && parts[1].includes('.monitor')) {
            resolve(parts[1]);
            return;
          }
        }

        // Fallback: try default monitor
        resolve('@DEFAULT_MONITOR@');
      });

      proc.on('error', () => resolve(null));
    });
  }

  _startCapture(monitor) {
    // Use parec to capture raw audio
    this.process = spawn('parec', [
      '--device=' + monitor,
      '--format=s16le',
      '--channels=1',
      '--rate=8000',
      '--latency-msec=50'
    ]);

    const samples = [];
    const samplesNeeded = Math.floor(8000 / this.sampleRate);

    this.process.stdout.on('data', (data) => {
      // Parse 16-bit signed samples
      for (let i = 0; i < data.length - 1; i += 2) {
        const sample = data.readInt16LE(i);
        samples.push(Math.abs(sample));

        if (samples.length >= samplesNeeded) {
          // Calculate RMS
          const sum = samples.reduce((a, b) => a + b * b, 0);
          const rms = Math.sqrt(sum / samples.length);
          const normalized = Math.min(1, rms / 16384); // Normalize to 0-1

          // Apply smoothing
          this.level = this.level * this.smoothing + normalized * (1 - this.smoothing);

          // Peak detection
          if (this.level > this.peak) {
            this.peak = this.level;
            this.peakCounter = 0;
          } else {
            this.peakCounter++;
            if (this.peakCounter > this.peakHold) {
              this.peak = Math.max(this.level, this.peak * 0.95);
            }
          }

          this.emit('level', {
            level: this.level,
            peak: this.peak,
            raw: normalized
          });

          samples.length = 0;
        }
      }
    });

    this.process.stderr.on('data', (data) => {
      // Ignore stderr (usually PulseAudio warnings)
    });

    this.process.on('close', (code) => {
      if (this.running) {
        // Restart if it died unexpectedly
        setTimeout(() => {
          if (this.running) this._startCapture(monitor);
        }, 1000);
      }
    });

    this.process.on('error', (err) => {
      this.emit('error', err);
    });
  }

  /**
   * Get current audio level (0-1)
   */
  getLevel() {
    return this.level;
  }

  /**
   * Get peak level (0-1)
   */
  getPeak() {
    return this.peak;
  }
}

/**
 * Check if PulseAudio is available
 */
async function checkPulseAudio() {
  return new Promise((resolve) => {
    const proc = spawn('pactl', ['info']);
    proc.on('close', code => resolve(code === 0));
    proc.on('error', () => resolve(false));
  });
}

module.exports = { AudioMonitor, checkPulseAudio };
