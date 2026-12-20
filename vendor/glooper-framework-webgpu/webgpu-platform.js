import { AudioContentManager, Shader, } from "@glooper/framework";
import { BrowserAudioBackend } from "./audio/browser-audio-backend.js";
import { ShaderLoader } from "./content/shader-loader.js";
import { TextureLoader } from "./content/texture-loader.js";
import { BrowserContentReader } from "./content/browser-content-reader.js";
import { BROWSER_CONTENT_READER_CONFIG } from "./content/browser-content-reader-config.js";
import { Texture2D } from "@glooper/framework";
import { WebGpuContext } from "./graphics/webgpu/webgpu-context.js";
import { WebGpuGraphicsDevice } from "./graphics/webgpu/webgpu-graphics-device.js";
import { BrowserLifecycle } from "./platform/web/browser-lifecycle.js";
import { BrowserInputBackend } from "./platform/web/browser-input-backend.js";
import { BrowserWindow } from "./platform/web/browser-window.js";
import { WEBGPU_PLATFORM_CONFIG } from "./webgpu-platform-config.js";
import { WebGpuPresentationStatus } from "./webgpu-presentation-status.js";
import { WebGpuGraphicsOptions } from "./webgpu-graphics-options.js";
export class WebGpuPlatform {
    canvasId;
    deviceRequirements;
    graphicsOptions;
    contentRequestCache;
    lifecycle = new BrowserLifecycle();
    verticalSynchronizationEnabled = true;
    presentationStatusValue = WebGpuPresentationStatus.notRequested();
    graphicsDeviceValue;
    windowValue;
    deviceRequirementsReportValue;
    displayName = WEBGPU_PLATFORM_CONFIG.displayName;
    constructor(canvasId = WEBGPU_PLATFORM_CONFIG.defaultCanvasId, deviceRequirements, graphicsOptions = new WebGpuGraphicsOptions(), contentRequestCache = BROWSER_CONTENT_READER_CONFIG.requestCache) {
        this.canvasId = canvasId;
        this.deviceRequirements = deviceRequirements;
        this.graphicsOptions = graphicsOptions;
        this.contentRequestCache = contentRequestCache;
    }
    get deviceRequirementsReport() {
        return this.deviceRequirementsReportValue;
    }
    createWindow(width, height, title, iconPath) {
        const element = document.getElementById(this.canvasId);
        if (!(element instanceof HTMLCanvasElement)) {
            throw new Error(`Canvas element '${this.canvasId}' was not found.`);
        }
        const window = new BrowserWindow(element, width, height, title, iconPath);
        this.windowValue = window;
        return window;
    }
    requestVerticalSynchronization(enabled) {
        this.verticalSynchronizationEnabled = enabled;
        this.presentationStatusValue = enabled ?
            WebGpuPresentationStatus.requested(1, true, true, 1) :
            WebGpuPresentationStatus.requested(0, false, false, undefined);
    }
    get isVerticalSynchronizationEnabled() {
        return this.verticalSynchronizationEnabled;
    }
    get presentationStatus() {
        return this.presentationStatusValue;
    }
    async createGraphicsDeviceAsync(window) {
        if (!(window instanceof BrowserWindow)) {
            throw new Error("WebGpuPlatform requires a BrowserWindow.");
        }
        const context = await WebGpuContext.createAsync(window.canvas, this.deviceRequirements);
        this.deviceRequirementsReportValue = context.deviceRequirementsReport;
        const graphicsDevice = new WebGpuGraphicsDevice(context, this.graphicsOptions);
        this.graphicsDeviceValue = graphicsDevice;
        return graphicsDevice;
    }
    /** Can be opened before the window, WebGPU device or game loop exists. */
    createAudioContent() {
        const backend = new BrowserAudioBackend();
        return new AudioContentManager(new BrowserContentReader(backend.signal, this.contentRequestCache), backend);
    }
    configureContent(content) {
        const signal = this.windowValue?.contentAbortSignal;
        content.setContentReader(new BrowserContentReader(signal, this.contentRequestCache));
        content.registerLoader(Shader, new ShaderLoader());
        content.registerLoader(Texture2D, new TextureLoader(signal, this.contentRequestCache));
    }
    createInputBackend(window) {
        if (!(window instanceof BrowserWindow)) {
            throw new Error("WebGpuPlatform input requires a BrowserWindow.");
        }
        return new BrowserInputBackend(window);
    }
    disposeInputBackend(inputBackend) {
        if (!(inputBackend instanceof BrowserInputBackend)) {
            throw new Error("WebGpuPlatform requires a BrowserInputBackend.");
        }
        inputBackend.dispose();
    }
    runGameLoop(window, frame, activeFrameSleepMilliseconds) {
        return this.lifecycle.runGameLoop(window, frame, this.verticalSynchronizationEnabled, activeFrameSleepMilliseconds, () => this.graphicsDeviceValue?.hasFrameCapacity ?? true);
    }
}
