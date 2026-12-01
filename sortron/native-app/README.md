# Sortron App

Sortron is packaged as a native Android/iOS app with Capacitor. The existing camera and Teachable Machine workflow is bundled locally; native Bluetooth Low Energy (BLE) is used on both platforms. The original website remains separate.

## Requirements

- Node.js 20.19+ (or a compatible current LTS)
- Android: Android Studio + Android SDK
- iOS: macOS + Xcode (iOS builds cannot be produced on Windows)

## Android setup (Windows or macOS)

From this directory:

```bash
npm install
npm run android
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, build and run the app on a physical Android phone. The repository GitHub Actions workflow also builds a debug APK on changes under `sortron/`; download it from the workflow run's Artifacts section.

## iOS setup (macOS only)

```bash
npm install
npm run ios
npx cap add ios
npx cap sync ios
node scripts/patch-ios.mjs
npx cap open ios
```

In Xcode, select a signing team and run on a physical iPhone/iPad. A signed build or TestFlight distribution requires Apple signing.

## Existing Sortron BLE protocol

- BLE name: `MiniR4 Sorter`
- Service: `19b10000-e8f2-537e-4f6c-d104768a1214`
- Characteristic: `19b10001-e8f2-537e-4f6c-d104768a1214`
- Payload: exactly one ASCII byte, `0`–`4`

| Byte | Meaning |
|---|---|
| `0` | Stop / idle |
| `1` | Papier |
| `2` | Plastik |
| `3` | Bio |
| `4` | Restmüll |

## Hardware safety

The app uses the established BLE identifiers and command format. Do not assume that a successful Bluetooth connection means the motors are calibrated. The separate `Sortron_MiniR4_BLE_M1_Test.ino` firmware is only a short M1 BLE test: commands 1–4 all run M1 at +50 power for 500 ms. It is not the final four-way sorting motion. Keep the existing V6 servo firmware unchanged until the final motor protocol is agreed and tested.

## Device testing still required

Test BLE connect/disconnect, camera permission, AI model loading, and the actual sorter on physical iOS and Android devices. iOS and Android permission prompts differ, and a simulator cannot verify the real BLE link.
