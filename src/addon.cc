#include <napi.h>

#include <memory>

#include "ws2812.h"
#include "effects.h"

class WS2812Wrap : public Napi::ObjectWrap<WS2812Wrap> {
 public:
  static Napi::Object Init(Napi::Env env, Napi::Object exports) {
    Napi::Function func = DefineClass(env, "WS2812",
      {
        InstanceMethod("setBrightness", &WS2812Wrap::SetBrightness),
        InstanceMethod("brightness", &WS2812Wrap::Brightness),
        InstanceMethod("count", &WS2812Wrap::Count),
        InstanceMethod("setPixel", &WS2812Wrap::SetPixel),
        InstanceMethod("getPixel", &WS2812Wrap::GetPixel),
        InstanceMethod("fill", &WS2812Wrap::Fill),
        InstanceMethod("clear", &WS2812Wrap::Clear),
        InstanceMethod("render", &WS2812Wrap::Render),
        InstanceMethod("close", &WS2812Wrap::Close),

        // Effects
        InstanceMethod("setEffect", &WS2812Wrap::SetEffect),
        InstanceMethod("start", &WS2812Wrap::Start),
        InstanceMethod("stop", &WS2812Wrap::Stop),
        InstanceMethod("isRunning", &WS2812Wrap::IsRunning),
      });

    constructor = Napi::Persistent(func);
    constructor.SuppressDestruct();

    exports.Set("WS2812", func);
    return exports;
  }

  WS2812Wrap(const Napi::CallbackInfo& info) : Napi::ObjectWrap<WS2812Wrap>(info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsObject()) {
      Napi::TypeError::New(env, "WS2812(config) requires a config object").ThrowAsJavaScriptException();
      return;
    }

    Napi::Object o = info[0].As<Napi::Object>();

    WS2812Config cfg;
    auto getInt = [&](const char* k, int def) {
      if (!o.Has(k)) return def;
      Napi::Value v = o.Get(k);
      if (!v.IsNumber()) return def;
      return v.As<Napi::Number>().Int32Value();
    };
    auto getFloat = [&](const char* k, float def) {
      if (!o.Has(k)) return def;
      Napi::Value v = o.Get(k);
      if (!v.IsNumber()) return def;
      return static_cast<float>(v.As<Napi::Number>().DoubleValue());
    };
    auto getU32 = [&](const char* k, uint32_t def) {
      if (!o.Has(k)) return def;
      Napi::Value v = o.Get(k);
      if (!v.IsNumber()) return def;
      double d = v.As<Napi::Number>().DoubleValue();
      if (d < 0) return def;
      if (d > 4294967295.0) return def;
      return static_cast<uint32_t>(d);
    };

    cfg.gpio = getInt("gpio", cfg.gpio);
    cfg.count = getInt("count", cfg.count);
    cfg.brightness = getFloat("brightness", cfg.brightness);
    cfg.stripType = getU32("stripType", cfg.stripType);

    try {
      dev_ = std::make_unique<WS2812Device>(cfg);
      fx_ = std::make_unique<EffectsEngine>(dev_.get());
    } catch (const std::exception& e) {
      Napi::Error::New(env, std::string("WS2812 init failed: ") + e.what()).ThrowAsJavaScriptException();
    }
  }

 private:
  void SetBrightness(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!dev_) return;
    if (info.Length() < 1 || !info[0].IsNumber()) {
      Napi::TypeError::New(env, "setBrightness(0..1)").ThrowAsJavaScriptException();
      return;
    }
    float b = static_cast<float>(info[0].As<Napi::Number>().DoubleValue());
    dev_->setBrightness(b);
  }

  Napi::Value Brightness(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    float b = dev_ ? dev_->brightness() : 0.0f;
    return Napi::Number::New(env, b);
  }

  Napi::Value Count(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    int n = dev_ ? dev_->count() : 0;
    return Napi::Number::New(env, n);
  }

  void SetPixel(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!dev_) return;
    if (info.Length() < 2 || !info[0].IsNumber() || !info[1].IsNumber()) {
      Napi::TypeError::New(env, "setPixel(index, rgb)").ThrowAsJavaScriptException();
      return;
    }
    int idx = info[0].As<Napi::Number>().Int32Value();
    uint32_t rgb = info[1].As<Napi::Number>().Uint32Value();
    dev_->setPixel(idx, rgb);
  }

  Napi::Value GetPixel(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!dev_) return Napi::Number::New(env, 0);
    if (info.Length() < 1 || !info[0].IsNumber()) {
      Napi::TypeError::New(env, "getPixel(index)").ThrowAsJavaScriptException();
      return env.Undefined();
    }
    int idx = info[0].As<Napi::Number>().Int32Value();
    return Napi::Number::New(env, dev_->getPixel(idx));
  }

  void Fill(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!dev_) return;
    if (info.Length() < 1 || !info[0].IsNumber()) {
      Napi::TypeError::New(env, "fill(rgb)").ThrowAsJavaScriptException();
      return;
    }
    uint32_t rgb = info[0].As<Napi::Number>().Uint32Value();
    dev_->fill(rgb);
  }

  void Clear(const Napi::CallbackInfo& info) {
    (void)info;
    if (!dev_) return;
    dev_->clear();
  }

  void Render(const Napi::CallbackInfo& info) {
    (void)info;
    if (!dev_) return;
    dev_->render();
  }

  void Close(const Napi::CallbackInfo& info) {
    (void)info;
    if (fx_) {
      fx_->stop();
      fx_.reset();
    }
    dev_.reset();
  }

  void SetEffect(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!fx_) return;

    if (info.Length() < 1 || !info[0].IsObject()) {
      Napi::TypeError::New(env, "setEffect({name,color1?,color2?,speed?,intensity?})").ThrowAsJavaScriptException();
      return;
    }

    Napi::Object o = info[0].As<Napi::Object>();
    EffectParams p;

    if (o.Has("name") && o.Get("name").IsString()) p.name = o.Get("name").As<Napi::String>().Utf8Value();
    if (o.Has("color1") && o.Get("color1").IsNumber()) p.color1 = o.Get("color1").As<Napi::Number>().Uint32Value();
    if (o.Has("color2") && o.Get("color2").IsNumber()) p.color2 = o.Get("color2").As<Napi::Number>().Uint32Value();
    if (o.Has("speed") && o.Get("speed").IsNumber()) p.speed = static_cast<float>(o.Get("speed").As<Napi::Number>().DoubleValue());
    if (o.Has("intensity") && o.Get("intensity").IsNumber()) p.intensity = static_cast<float>(o.Get("intensity").As<Napi::Number>().DoubleValue());

    fx_->setEffect(p);
  }

  void Start(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    if (!fx_) return;
    int fps = 60;
    if (info.Length() >= 1 && info[0].IsNumber()) {
      fps = info[0].As<Napi::Number>().Int32Value();
    }
    if (fps < 10 || fps > 240) fps = 60;
    fx_->start(fps);
  }

  void Stop(const Napi::CallbackInfo& info) {
    (void)info;
    if (!fx_) return;
    fx_->stop();
  }

  Napi::Value IsRunning(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    bool v = fx_ ? fx_->isRunning() : false;
    return Napi::Boolean::New(env, v);
  }

  static Napi::FunctionReference constructor;
  std::unique_ptr<WS2812Device> dev_;
  std::unique_ptr<EffectsEngine> fx_;
};

Napi::FunctionReference WS2812Wrap::constructor;

Napi::Object InitAll(Napi::Env env, Napi::Object exports) {
  return WS2812Wrap::Init(env, exports);
}

NODE_API_MODULE(yuki_ws2812, InitAll)
