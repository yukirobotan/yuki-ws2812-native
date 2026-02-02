#pragma once

#include <atomic>
#include <cstdint>
#include <mutex>
#include <string>
#include <vector>

extern "C" {
#include "ws2811.h"
}

struct WS2812Config {
  int gpio = 18;
  int count = 12;
  // 0..1
  float brightness = 0.25f;
  // 0 = WS2811_STRIP_RGB; 0x00100800 = WS2811_STRIP_GRB, etc.
  uint32_t stripType = WS2811_STRIP_GRB;
};

class WS2812Device {
 public:
  explicit WS2812Device(const WS2812Config& cfg);
  ~WS2812Device();

  WS2812Device(const WS2812Device&) = delete;
  WS2812Device& operator=(const WS2812Device&) = delete;

  int count() const { return cfg_.count; }

  void setBrightness(float b);
  float brightness() const { return brightness_.load(); }

  // 0xRRGGBB
  void setPixel(int idx, uint32_t rgb);
  uint32_t getPixel(int idx) const;
  void fill(uint32_t rgb);
  void clear();

  void render();

 private:
  WS2812Config cfg_;

  ws2811_t ledstring_{};

  std::atomic<float> brightness_{0.25f};
  mutable std::mutex mu_;
};
