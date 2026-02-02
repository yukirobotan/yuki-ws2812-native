#!/usr/bin/env node
/**
 * Audio-reactive LED visualization
 * Reacts to system audio output (PulseAudio)
 * Usage: sudo node audio-reactive.js [count]
 */

const { WS2812, EffectsEngine, AudioMonitor, checkPulseAudio } = require('../');

async function main() {
  const count = parseInt(process.argv[2]) || 12;

  // Check PulseAudio
  const hasPulse = await checkPulseAudio();
  if (!hasPulse) {
    console.error('PulseAudio not available. Install with: sudo apt install pulseaudio');
    process.exit(1);
  }

  const ring = new WS2812({ count, brightness: 0.5 });
  await ring.init();

  const fx = new EffectsEngine(ring);
  const audio = new AudioMonitor({ smoothing: 0.2 });

  fx.setEffect('audioLevel', {
    color1: 0x00ff00,
    speed: 0.5,
    intensity: 0.5
  });
  fx.start(60);

  audio.on('level', ({ level, peak }) => {
    fx.setAudioLevel(level);
  });

  audio.on('error', (err) => {
    console.error('Audio error:', err.message);
  });

  audio.start();

  console.log('Audio-reactive mode active');
  console.log('Play some audio on this device to see the LEDs react');
  console.log('Press Ctrl+C to exit');

  process.on('SIGINT', () => {
    audio.stop();
    fx.stop();
    ring.clear();
    ring.render();
    ring.close(() => process.exit(0));
  });
}

main().catch(console.error);
