#pragma once

#include <atomic>
#include <cstdint>
#include <mutex>
#include <string>
#include <thread>

#include "ws2812.h"

struct EffectParams {
  std::string name{"solid"};
  // 0xRRGGBB
  uint32_t color1{0x00ff00};
  uint32_t color2{0x0000ff};
  // speed/intensity are 0..1
  float speed{0.5f};
  float intensity{0.5f};
};

class EffectsEngine {
 public:
  explicit EffectsEngine(WS2812Device* dev);
  ~EffectsEngine();

  void start(int fps = 60);
  void stop();
  bool isRunning() const { return running_.load(); }

  void setEffect(const EffectParams& p);

 private:
  void threadMain(int fps);
  void renderFrame(double t);

  // effects
  void fxSolid(const EffectParams& p);
  void fxBlink(const EffectParams& p, double t);
  void fxBreath(const EffectParams& p, double t);
  void fxRainbow(const EffectParams& p, double t);
  void fxChase(const EffectParams& p, double t);

  static uint32_t hsvToRgb(float h, float s, float v);

  WS2812Device* dev_;
  std::thread th_;
  std::atomic<bool> stopFlag_{false};
  std::atomic<bool> running_{false};
  std::mutex mu_;
  EffectParams params_;
};
