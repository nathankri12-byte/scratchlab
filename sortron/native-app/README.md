# Sortron App

Sortron is a native Capacitor app for Android, iPhone and iPad. It uses the existing Sortron control UI, the native Bluetooth Low Energy plugin, and the camera/Teachable Machine workflow. The public website remains separate.

## Requirements

- Node.js 20.19+ (or a compatible current LTS)
- Android: Android Studio + Android SDK
- iOS device installation: a Mac with Xcode and an Apple ID for device signing. A free Personal Team can install a development build on a connected device for testing (provisioning is temporary); TestFlight/App Store distribution requires Apple Developer Program membership.

## Android setup (Windows or macOS)

From this directory:

```bash
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, build and run on a physical Android phone or tablet. The GitHub Actions workflow builds a debug APK; download it from the workflow run's Artifacts section.

## iPhone and iPad setup (Mac required for device installation)

```bash
npm install
npm run build
npx cap add ios
npm run ios
npx cap open ios
```

In Xcode:
1. Connect the iPad/iPhone and select it as the run destination.
2. Open Signing & Capabilities, enable Automatically manage signing, and select your Apple ID Personal Team.
3. Set a unique Bundle Identifier if Xcode asks.
4. Trust/enable Developer Mode on the device if prompted, then press Run.

The GitHub Actions iOS workflow builds an **iOS Simulator** app to verify that the project compiles. This simulator artifact cannot be installed on a physical iPad. A physical-device build must be signed by Xcode with an Apple development team. TestFlight/App Store distribution needs Apple Developer Program membership.

The app supports iPad portrait and landscape orientations and includes Bluetooth and camera permission descriptions.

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

The app's current UI setup flow configures the model, camera and robot connection. Do not assume that a successful Bluetooth connection means motors are calibrated. The separate `Sortron_MiniR4_BLE_M1_Test.ino` firmware is only a short M1 BLE test: commands 1–4 all run M1 at +50 power for 500 ms. It is not the final four-way sorting motion. Keep the existing V6 servo firmware unchanged until the final motor protocol is agreed and tested.

## Device testing still required

Test BLE connect/disconnect, camera permission, AI model loading, and the actual sorter on physical iPad/iPhone and Android devices. Simulator builds cannot verify real BLE or camera hardware.
