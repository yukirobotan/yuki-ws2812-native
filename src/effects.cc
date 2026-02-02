#include "effects.h"

#include <algorithm>
#include <chrono>
#include <cmath>

static inline float clampf(float v, float a, float b) {
  return std::max(a, std::min(b, v));
}

EffectsEngine::EffectsEngine(WS2812Device* dev) : dev_(dev) {}
EffectsEngine::~EffectsEngine() { stop(); }

void EffectsEngine::start(int fps) {
  stop();
  stopFlag_.store(false);
  running_.store(true);
  th_ = std::thread(&EffectsEngine::threadMain, this, fps);
}

void EffectsEngine::stop() {
  stopFlag_.store(true);
  if (th_.joinable()) th_.join();
  stopFlag_.store(false);
  running_.store(false);
}

void EffectsEngine::setEffect(const EffectParams& p) {
  std::lock_guard<std::mutex> lk(mu_);
  params_ = p;
}

void EffectsEngine::threadMain(int fps) {
  try {
    fps = std::max(10, std::min(120, fps));
    auto now = std::chrono::steady_clock::now;
    auto next = now();

    while (!stopFlag_.load()) {
      double t = std::chrono::duration<double>(now().time_since_epoch()).count();
      renderFrame(t);
      try {
        dev_->render();
      } catch (...) {
        // if render fails, keep running but avoid crashing the process
      }

      next += std::chrono::milliseconds(static_cast<int>(1000.0 / fps));
      std::this_thread::sleep_until(next);
    }
  } catch (...) {
  }
  running_.store(false);
}

void EffectsEngine::renderFrame(double t) {
  EffectParams p;
  {
    std::lock_guard<std::mutex> lk(mu_);
    p = params_;
  }

  const std::string& n = p.name;
  if (n == "solid") return fxSolid(p);
  if (n == "blink") return fxBlink(p, t);
  if (n == "breath" || n == "breathe") return fxBreath(p, t);
  if (n == "rainbow") return fxRainbow(p, t);
  if (n == "chase") return fxChase(p, t);

  // fallback
  fxSolid(p);
}

void EffectsEngine::fxSolid(const EffectParams& p) {
  dev_->fill(p.color1);
}

void EffectsEngine::fxBlink(const EffectParams& p, double t) {
  float sp = clampf(p.speed, 0.0f, 1.0f);
  float hz = 0.5f + sp * 7.5f;
  double phase = std::fmod(t * hz, 1.0);
  bool on = phase < 0.5;
  dev_->fill(on ? p.color1 : 0);
}

void EffectsEngine::fxBreath(const EffectParams& p, double t) {
  float sp = clampf(p.speed, 0.0f, 1.0f);
  float hz = 0.08f + sp * 0.9f;
  float s = static_cast<float>(0.5 + 0.5 * std::sin(2.0 * M_PI * (t * hz)));
  // gamma-ish
  s = std::pow(s, 2.2f);

  uint32_t c = p.color1 & 0x00ffffff;
  uint8_t r = (c >> 16) & 0xff;
  uint8_t g = (c >> 8) & 0xff;
  uint8_t b = (c >> 0) & 0xff;
  uint32_t out = ((uint32_t)std::lround(r * s) << 16) | ((uint32_t)std::lround(g * s) << 8) | (uint32_t)std::lround(b * s);
  dev_->fill(out);
}

void EffectsEngine::fxRainbow(const EffectParams& p, double t) {
  float sp = clampf(p.speed, 0.0f, 1.0f);
  float rate = 0.02f + sp * 0.45f; // cycles per second
  float base = static_cast<float>(std::fmod(t * rate, 1.0));
  for (int i = 0; i < dev_->count(); i++) {
    float h = std::fmod(base + (float)i / std::max(1, dev_->count()), 1.0f);
    dev_->setPixel(i, hsvToRgb(h, 1.0f, 1.0f));
  }
}

void EffectsEngine::fxChase(const EffectParams& p, double t) {
  float sp = clampf(p.speed, 0.0f, 1.0f);
  float hz = 0.3f + sp * 8.0f;
  int n = dev_->count();
  int head = (int)std::floor(std::fmod(t * hz, 1.0) * n);
  dev_->fill(0);

  int tail = std::max(1, (int)std::lround(1 + clampf(p.intensity, 0.0f, 1.0f) * (n / 2.0f)));
  for (int k = 0; k < tail; k++) {
    int idx = (head - k + n) % n;
    float a = 1.0f - (float)k / (float)tail;
    a = a * a;
    uint32_t c = p.color1 & 0x00ffffff;
    uint8_t r = (c >> 16) & 0xff;
    uint8_t g = (c >> 8) & 0xff;
    uint8_t b = (c >> 0) & 0xff;
    uint32_t out = ((uint32_t)std::lround(r * a) << 16) | ((uint32_t)std::lround(g * a) << 8) | (uint32_t)std::lround(b * a);
    dev_->setPixel(idx, out);
  }
}

uint32_t EffectsEngine::hsvToRgb(float h, float s, float v) {
  h = h - std::floor(h);
  s = clampf(s, 0.0f, 1.0f);
  v = clampf(v, 0.0f, 1.0f);

  float r = 0, g = 0, b = 0;
  float i = std::floor(h * 6.0f);
  float f = h * 6.0f - i;
  float p = v * (1.0f - s);
  float q = v * (1.0f - f * s);
  float t = v * (1.0f - (1.0f - f) * s);

  switch ((int)i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }

  return ((uint32_t)std::lround(r * 255.0f) << 16) |
         ((uint32_t)std::lround(g * 255.0f) << 8) |
         ((uint32_t)std::lround(b * 255.0f) << 0);
}
