#!/usr/bin/env node
/**
 * Demo all available effects
 * Usage: sudo node effects-demo.js [count]
 */

const { WS2812, EffectsEngine, EFFECTS } = require('../');

async function main() {
  const count = parseInt(process.argv[2]) || 12;
  const durationPerEffect = 5000; // 5 seconds per effect

  const ring = new WS2812({ count, brightness: 0.25 });
  await ring.init();

  const fx = new EffectsEngine(ring);

  console.log('Effects Demo');
  console.log('============');
  console.log(`LEDs: ${count}`);
  console.log(`Effects: ${EFFECTS.length}`);
  console.log('');

  let effectIndex = 0;

  function nextEffect() {
    const effect = EFFECTS[effectIndex];
    console.log(`Playing: ${effect}`);

    fx.setEffect(effect, {
      color1: 0xff0000,
      color2: 0x00ff00,
      speed: 0.5,
      intensity: 0.5
    });

    effectIndex = (effectIndex + 1) % EFFECTS.length;
  }

  fx.start(60);
  nextEffect();

  setInterval(nextEffect, durationPerEffect);

  console.log('');
  console.log('Press Ctrl+C to exit');

  process.on('SIGINT', () => {
    fx.stop();
    ring.clear();
    ring.render();
    ring.close(() => process.exit(0));
  });
}

main().catch(console.error);
