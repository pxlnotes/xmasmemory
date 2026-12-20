import { decodeUseTextureRgba8, WebGpuDeviceRequirements, WebGpuGraphicsOptions, WebGpuPlatform } from "@glooper/framework-webgpu";
import { Game1 } from "./game1.js";
import { GAME_CONFIG } from "./game-config.js";
import { BackgroundMusic } from "./background-music.js";
const platform = new WebGpuPlatform(GAME_CONFIG.canvasId, new WebGpuDeviceRequirements(GAME_CONFIG.deviceLimits, GAME_CONFIG.deviceFeatures), new WebGpuGraphicsOptions(true), GAME_CONFIG.contentRequestCache);
const music = new BackgroundMusic(() => platform.createAudioContent());
const game = new Game1(platform, music);
void music.start();
void drawLoadingLogo().then(() => game.runAsync()).finally(() => music.dispose()).catch((error) => {
    document.getElementById(GAME_CONFIG.loadingElementId)?.remove();
    if (document.pointerLockElement !== null)
        document.exitPointerLock();
    const alert = document.getElementById(GAME_CONFIG.errorElementId);
    if (alert) {
        alert.textContent = "XmasMemory could not continue. Please reload the page in a WebGPU-compatible browser.";
        alert.style.display = "block";
    }
    console.error(error);
});
async function drawLoadingLogo() {
    const canvas = document.querySelector("canvas[data-logo]");
    const url = canvas?.dataset["logo"];
    if (!canvas || !url)
        throw new Error("Missing XmasMemory loading logo.");
    const hat = document.querySelector("#glooper-loading img");
    const hatReady = hat?.decode().then(() => hat, () => undefined);
    const response = await fetch(url);
    if (!response.ok)
        throw new Error("Cannot load " + url + ": HTTP " + response.status);
    const { width, height, pixels } = await decodeUseTextureRgba8(await response.arrayBuffer(), url);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context)
        throw new Error("Cannot draw the XmasMemory loading logo.");
    const image = context.createImageData(width, height);
    image.data.set(pixels);
    const readyHat = await hatReady;
    context.putImageData(image, 0, 0);
    if (readyHat)
        readyHat.hidden = false;
}
