// Remotion CLI settings (used by `npx remotion studio` / `npx remotion render`).
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
// three.js needs WebGL in headless Chromium. "angle" (graphics card) is what the bridge short used on Windows;
// Linux cloud machines have no GPU, so they use "swangle" (software). Override with REMOTION_GL=angle|swangle|...
type GlMode = "angle" | "swangle" | "egl" | "swiftshader" | "vulkan" | "angle-egl";
const gl = (process.env.REMOTION_GL as GlMode | undefined) ?? (process.platform === "linux" ? "swangle" : "angle");
Config.setChromiumOpenGlRenderer(gl);
