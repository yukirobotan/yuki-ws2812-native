#!/usr/bin/env node
/**
 * Set all LEDs to a solid color
 * Usage: sudo node solid-color.js [color] [count]
 * Example: sudo node solid-color.js ff0000 12
 */

const { WS2812 } = require('../');

async function main() {
  const colorHex = process.argv[2] || 'ff0000';
  const count = parseInt(process.argv[3]) || 12;
  const color = parseInt(colorHex, 16);

  const ring = new WS2812({ count, brightness: 0.25 });
  await ring.init();

  ring.fill(color);
  await ring.render();

  console.log(`Set ${count} LEDs to #${colorHex}`);

  // Keep running to maintain the color
  console.log('Press Ctrl+C to exit');
  process.on('SIGINT', () => {
    ring.clear();
    ring.render();
    ring.close(() => process.exit(0));
  });
}

main().catch(console.error);
