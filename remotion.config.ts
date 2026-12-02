// Remotion CLI settings (used by `npx remotion studio` / `npx remotion render`).
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
// three.js needs WebGL in headless Chromium: "angle" is what the bridge short used.
Config.setChromiumOpenGlRenderer("angle");
