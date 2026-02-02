#include "ws2812.h"

#include <algorithm>
#include <cmath>
#include <stdexcept>

static inline float clampf(float v, float a, float b) {
  return std::max(a, std::min(b, v));
}

static inline ws2811_return_t init_ledstring(ws2811_t* ledstring, const WS2812Config& cfg) {
  *ledstring = ws2811_t{};
  ledstring->freq = WS2811_TARGET_FREQ;
  ledstring->dmanum = 10;

  // Driver selection (PWM vs PCM) is handled internally by rpi_ws281x build/config.

  ledstring->channel[0].gpionum = cfg.gpio;
  ledstring->channel[0].count = cfg.count;
  ledstring->channel[0].invert = 0;
  ledstring->channel[0].brightness = 255;
  ledstring->channel[0].strip_type = cfg.stripType;

  ledstring->channel[1].gpionum = 0;
  ledstring->channel[1].count = 0;
  ledstring->channel[1].invert = 0;
  ledstring->channel[1].brightness = 0;
  ledstring->channel[1].strip_type = 0;

  return ws2811_init(ledstring);
}

WS2812Device::WS2812Device(const WS2812Config& cfg) : cfg_(cfg) {
  if (cfg_.count <= 0 || cfg_.count > 2048) {
    throw std::runtime_error("WS2812 count out of range");
  }
  if (cfg_.gpio < 0) {
    throw std::runtime_error("WS2812 gpio invalid");
  }

  brightness_.store(clampf(cfg_.brightness, 0.0f, 1.0f));

  ws2811_return_t r = init_ledstring(&ledstring_, cfg_);
  if (r != WS2811_SUCCESS) {
    throw std::runtime_error(std::string("ws2811_init failed: ") + ws2811_get_return_t_str(r));
  }

  clear();
  render();
}

WS2812Device::~WS2812Device() {
  try {
    clear();
    render();
  } catch (...) {
  }
  ws2811_fini(&ledstring_);
}

void WS2812Device::setBrightness(float b) {
  brightness_.store(clampf(b, 0.0f, 1.0f));
}

void WS2812Device::setPixel(int idx, uint32_t rgb) {
  std::lock_guard<std::mutex> lk(mu_);
  if (idx < 0 || idx >= cfg_.count) return;
  // Store as 0x00RRGGBB (ws2811 uses 24-bit).
  ledstring_.channel[0].leds[idx] = (rgb & 0x00FFFFFF);
}

uint32_t WS2812Device::getPixel(int idx) const {
  std::lock_guard<std::mutex> lk(mu_);
  if (idx < 0 || idx >= cfg_.count) return 0;
  return static_cast<uint32_t>(ledstring_.channel[0].leds[idx]) & 0x00FFFFFF;
}

void WS2812Device::fill(uint32_t rgb) {
  std::lock_guard<std::mutex> lk(mu_);
  const uint32_t v = rgb & 0x00FFFFFF;
  for (int i = 0; i < cfg_.count; i++) {
    ledstring_.channel[0].leds[i] = v;
  }
}

void WS2812Device::clear() {
  fill(0);
}

void WS2812Device::render() {
  // Apply brightness by scaling the channel brightness (0..255).
  float b = brightness_.load();
  int bri = static_cast<int>(std::round(clampf(b, 0.0f, 1.0f) * 255.0f));
  bri = std::max(0, std::min(255, bri));
  ledstring_.channel[0].brightness = static_cast<uint8_t>(bri);

  std::lock_guard<std::mutex> lk(mu_);
  ws2811_return_t r = ws2811_render(&ledstring_);
  if (r != WS2811_SUCCESS) {
    throw std::runtime_error(std::string("ws2811_render failed: ") + ws2811_get_return_t_str(r));
  }
}
