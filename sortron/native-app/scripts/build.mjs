import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const sortronRoot = path.resolve(appRoot, "..");
const webDir = path.join(appRoot, "www");

fs.rmSync(webDir, { recursive: true, force: true });
fs.mkdirSync(webDir, { recursive: true });

// Copy the existing Sortron app into the Capacitor bundle.
for (const entry of fs.readdirSync(sortronRoot, { withFileTypes: true })) {
  if (entry.name === "native-app") continue;
  fs.cpSync(
    path.join(sortronRoot, entry.name),
    path.join(webDir, entry.name),
    { recursive: true }
  );
}

const softwarePath = path.join(webDir, "software.html");
let html = fs.readFileSync(softwarePath, "utf8");
const browserBridge = '<script src="js/sortron-ble.js"></script>';
const nativeBridge = '<script src="js/native-ble.js"></script>';

if (!html.includes(nativeBridge)) {
  if (!html.includes(browserBridge)) {
    throw new Error("BLE script marker not found in software.html");
  }
  html = html.replace(browserBridge, nativeBridge + "\n" + browserBridge);
}
fs.writeFileSync(softwarePath, html);

// Capacitor opens index.html. Point the native app directly at the control UI,
// not the public marketing homepage.
fs.writeFileSync(path.join(webDir, "index.html"), html);

// Bundle the Capacitor BLE plugin bridge at www/js/native-ble.js.
await build({ configFile: path.join(appRoot, "vite.config.mjs") });
console.log("Sortron control UI and native BLE bridge built into www/.");
