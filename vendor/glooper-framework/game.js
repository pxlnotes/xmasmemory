import { ContentManager } from "./content/content-manager.js";
import { DrawableGameComponent, GameComponentCollection, } from "./components/game-component.js";
import { GAME_LOOP_CONFIG } from "./game-loop-config.js";
import { GameTime } from "./game-time.js";
import { GraphicsDeviceManager } from "./graphics/graphics-device-manager.js";
import { LoadingSequence } from "./loading/loading-sequence.js";
import { InputContext } from "./input/input-context.js";
import { LoadingScreenRenderer } from "./loading/loading-screen-renderer.js";
import { LOADING_SCREEN_RENDERER_CONFIG } from "./loading/loading-screen-renderer-config.js";
import { requireInt32 } from "./math/numeric.js";
export class Game {
    platform;
    graphics;
    updateGameTime = new GameTime();
    drawGameTime = new GameTime();
    running = false;
    accumulatorMs = 0;
    totalMs = 0;
    previousTimestampMs;
    inputBackend;
    activeFrameSleepMillisecondsValue = GAME_LOOP_CONFIG.defaultActiveFrameSleepMilliseconds;
    windowTitle;
    windowIconPath;
    isFixedTimeStep = true;
    targetElapsedTimeMs = GAME_LOOP_CONFIG.targetElapsedTimeMs;
    inactiveSleepTimeMs = 33.33;
    loadingScreenEnabled = false;
    loadingScreenAssetName = LOADING_SCREEN_RENDERER_CONFIG.defaultAssetName;
    components = new GameComponentCollection();
    content = new ContentManager();
    graphicsDeviceValue;
    windowValue;
    constructor(platform) {
        this.platform = platform;
        this.graphics = new GraphicsDeviceManager(platform);
    }
    async loadContent() { }
    configureLoadingSequence(_loadingSequence) { }
    unloadContent() { }
    async initializeContentManagerGraphicsDevice() {
        this.content.setGraphicsDevice(this.graphicsDevice);
    }
    get graphicsDevice() { return this.graphicsDeviceValue; }
    get window() { return this.windowValue; }
    get activeFrameSleepMilliseconds() {
        return this.activeFrameSleepMillisecondsValue;
    }
    set activeFrameSleepMilliseconds(value) {
        requireInt32(value, "activeFrameSleepMilliseconds");
        if (value < 0) {
            throw new RangeError("activeFrameSleepMilliseconds cannot be negative.");
        }
        this.activeFrameSleepMillisecondsValue = value;
    }
    async runAsync() {
        this.windowValue = this.platform.createWindow(1280, 720, this.windowTitle ?? this.constructor.name, this.windowIconPath);
        let contentLoadingStarted = false;
        try {
            this.inputBackend = this.platform.createInputBackend(this.window);
            InputContext.attach(this.inputBackend);
            this.platform.configureContent(this.content);
            this.graphicsDeviceValue = await this.graphics.createAsync(this.window);
            await this.initializeContentManagerGraphicsDevice();
            this.window.addResizedHandler((width, height) => {
                this.graphicsDevice.resize(width, height);
            });
            this.previousTimestampMs = undefined;
            let loadingScreen;
            const loadingStartedMs = Date.now();
            try {
                if (this.loadingScreenEnabled) {
                    loadingScreen = await LoadingScreenRenderer.createAsync(this.content, this.loadingScreenAssetName);
                }
                if (!this.presentLoadingFrame(loadingScreen, loadingStartedMs))
                    return;
                await this.initialize();
                if (!this.presentLoadingFrame(loadingScreen, loadingStartedMs))
                    return;
                contentLoadingStarted = true;
                const loadingSequence = new LoadingSequence();
                this.configureLoadingSequence(loadingSequence);
                if (loadingSequence.count === 0) {
                    await this.loadContent();
                    if (!this.presentLoadingFrame(loadingScreen, loadingStartedMs))
                        return;
                }
                else {
                    for (let stepIndex = 0; stepIndex < loadingSequence.count; stepIndex += 1) {
                        await this.window.executeLoadingStep(loadingSequence.getStep(stepIndex), () => this.presentLoadingFrame(loadingScreen, loadingStartedMs));
                        if (!this.presentLoadingFrame(loadingScreen, loadingStartedMs))
                            return;
                    }
                }
                const componentCount = this.components.count;
                for (let index = 0; index < componentCount; index += 1) {
                    const component = this.components.get(index);
                    if (component instanceof DrawableGameComponent) {
                        component.loadContent();
                        if (!this.presentLoadingFrame(loadingScreen, loadingStartedMs))
                            return;
                    }
                }
            }
            finally {
                loadingScreen?.dispose();
            }
            this.running = true;
            await this.platform.runGameLoop(this.window, (timestampMs) => this.tick(timestampMs), this.activeFrameSleepMilliseconds);
        }
        finally {
            this.running = false;
            try {
                if (contentLoadingStarted) {
                    this.unloadContent();
                }
            }
            finally {
                try {
                    this.content.dispose();
                }
                finally {
                    try {
                        this.graphicsDeviceValue?.dispose();
                    }
                    finally {
                        try {
                            if (this.inputBackend !== undefined) {
                                const inputBackend = this.inputBackend;
                                InputContext.detach(inputBackend);
                                this.inputBackend = undefined;
                                this.platform.disposeInputBackend(inputBackend);
                            }
                        }
                        finally {
                            this.windowValue?.dispose();
                        }
                    }
                }
            }
        }
    }
    stop() {
        this.running = false;
    }
    exit() {
        this.stop();
    }
    presentLoadingFrame(loadingScreen, loadingStartedMs) {
        if (loadingScreen === undefined)
            return true;
        if (!this.window.isOpen)
            return false;
        if (!this.window.isActive)
            return true;
        this.graphicsDevice.beginFrame();
        try {
            loadingScreen.draw((Date.now() - loadingStartedMs) / 1000);
        }
        finally {
            this.graphicsDevice.endFrame();
        }
        return this.window.isOpen;
    }
    tick(timestampMs) {
        if (!this.running || !this.window.isOpen) {
            return false;
        }
        if (!this.window.isActive) {
            this.previousTimestampMs = timestampMs;
            return true;
        }
        const previousTimestampMs = this.previousTimestampMs ?? timestampMs;
        const elapsedMs = timestampMs - previousTimestampMs;
        this.previousTimestampMs = timestampMs;
        if (this.isFixedTimeStep) {
            this.runFixedUpdates(elapsedMs);
        }
        else {
            this.runVariableUpdate(elapsedMs);
        }
        this.graphicsDevice.beginFrame();
        try {
            this.drawGameTime.totalGameTimeMs = this.totalMs;
            this.drawGameTime.elapsedGameTimeMs = this.isFixedTimeStep
                ? this.targetElapsedTimeMs
                : elapsedMs;
            this.draw(this.drawGameTime);
            this.components.draw(this.drawGameTime);
        }
        finally {
            this.graphicsDevice.endFrame();
        }
        return this.running && this.window.isOpen;
    }
    runFixedUpdates(elapsedMs) {
        this.accumulatorMs += elapsedMs;
        let ranSlowly = false;
        let updateCount = 0;
        while (this.accumulatorMs >= this.targetElapsedTimeMs) {
            this.updateGameTime.totalGameTimeMs = this.totalMs;
            this.updateGameTime.elapsedGameTimeMs = this.targetElapsedTimeMs;
            this.updateGameTime.isRunningSlowly = ranSlowly;
            this.update(this.updateGameTime);
            this.components.update(this.updateGameTime);
            this.totalMs += this.targetElapsedTimeMs;
            this.accumulatorMs -= this.targetElapsedTimeMs;
            updateCount += 1;
            if (updateCount > 1) {
                ranSlowly = true;
            }
            if (updateCount >= GAME_LOOP_CONFIG.maximumUpdatesPerFrame) {
                this.accumulatorMs = 0;
                break;
            }
        }
        this.drawGameTime.isRunningSlowly = ranSlowly;
    }
    runVariableUpdate(elapsedMs) {
        this.updateGameTime.totalGameTimeMs = this.totalMs;
        this.updateGameTime.elapsedGameTimeMs = elapsedMs;
        this.updateGameTime.isRunningSlowly = false;
        this.update(this.updateGameTime);
        this.components.update(this.updateGameTime);
        this.totalMs += elapsedMs;
        this.drawGameTime.isRunningSlowly = false;
    }
}
