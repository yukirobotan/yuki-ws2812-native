{
  "targets": [
    {
      "target_name": "yuki_ws2812",
      "sources": [
        "src/addon.cc",
        "src/ws2812.cc",
        "src/effects.cc",

        "vendor_rpi_ws281x/ws2811.c",
        "vendor_rpi_ws281x/dma.c",
        "vendor_rpi_ws281x/pwm.c",
        "vendor_rpi_ws281x/pcm.c",
        "vendor_rpi_ws281x/rpihw.c",
        "vendor_rpi_ws281x/mailbox.c"
      ],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include\")",
        "vendor_rpi_ws281x"
      ],
      "dependencies": [
        "<!(node -p \"require('node-addon-api').gyp\")"
      ],
      "defines": [
        "NAPI_DISABLE_CPP_EXCEPTIONS=0"
      ],
      "cflags_cc": ["-O3", "-std=c++17", "-fexceptions"],
      "cflags": ["-O3"],
      "libraries": ["-lrt", "-lpthread"],
      "conditions": [
        ["OS=='linux'", {
          "cflags": ["-O3"],
          "cflags_cc": ["-O3", "-std=c++17", "-fexceptions"],
          "libraries": ["-lrt", "-lpthread"]
        }]
      ]
    }
  ]
}
