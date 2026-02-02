#!/usr/bin/env node
/**
 * Clear all LEDs (turn off)
 * Usage: sudo node clear.js
 */

const { WS2812 } = require('../');

async function main() {
  const count = parseInt(process.argv[2]) || 12;

  const ring = new WS2812({ count });
  await ring.init();

  ring.clear();
  await ring.render();

  console.log(`Cleared ${count} LEDs`);

  ring.close();
}

main().catch(console.error);
