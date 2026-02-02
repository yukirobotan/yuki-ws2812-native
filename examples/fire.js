#!/usr/bin/env node
/**
 * Fire effect
 * Usage: sudo node fire.js [count] [intensity]
 */

const { WS2812, EffectsEngine } = require('../');

async function main() {
  const count = parseInt(process.argv[2]) || 12;
  const intensity = parseFloat(process.argv[3]) || 0.7;

  const ring = new WS2812({ count, brightness: 0.4 });
  await ring.init();

  const fx = new EffectsEngine(ring);
  fx.setEffect('fire', { intensity });
  fx.start(60);

  console.log(`Fire effect running on ${count} LEDs`);
  console.log('Press Ctrl+C to exit');

  process.on('SIGINT', () => {
    fx.stop();
    ring.clear();
    ring.render();
    ring.close(() => process.exit(0));
  });
}

main().catch(console.error);
