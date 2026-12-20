import { GameWindow } from "@glooper/framework";
import { BROWSER_WINDOW_CONFIG } from "./browser-window-config.js";
export class BrowserWindow extends GameWindow {
    canvas;
    open = true;
    contentLifetime = new AbortController();
    get contentAbortSignal() { return this.contentLifetime.signal; }
    active = false;
    listenersAttached = false;
    iconElement;
    resizeObserver;
    iconPathValue;
    requestedWidth;
    requestedHeight;
    constructor(canvas, width, height, title, iconPath) {
        super();
        this.canvas = canvas;
        if (canvas === undefined || canvas === null) {
            throw new TypeError("canvas cannot be null.");
        }
        if (title === undefined || title === null) {
            throw new TypeError("title cannot be null.");
        }
        this.requestedWidth = width;
        this.requestedHeight = height;
        this.iconPathValue = iconPath;
        this.canvas.tabIndex = BROWSER_WINDOW_CONFIG.focusTabIndex;
        this.title = title;
        this.installIcon(iconPath);
        this.active = document.visibilityState === "visible" && document.hasFocus();
        document.addEventListener("visibilitychange", this.handleVisibilityChange);
        globalThis.addEventListener("focus", this.handleFocus);
        globalThis.addEventListener("blur", this.handleBlur);
        globalThis.addEventListener("resize", this.handleResize);
        globalThis.addEventListener("pagehide", this.handlePageHide);
        document.addEventListener("fullscreenchange", this.handleResize);
        this.listenersAttached = true;
        this.resizeObserver = new ResizeObserver(this.handleResize);
        this.resizeObserver.observe(this.canvas);
        this.synchronizeCanvasSize();
    }
    get isOpen() {
        return this.open;
    }
    get isActive() {
        return this.active && document.visibilityState === "visible";
    }
    get title() {
        return document.title;
    }
    set title(value) {
        if (value === undefined || value === null) {
            throw new TypeError("title cannot be null.");
        }
        document.title = value;
        if (document.title !== value) {
            throw new Error(`Browser retained an unexpected title. Expected '${value}', actual '${document.title}'.`);
        }
    }
    get width() {
        return this.canvas.width;
    }
    get height() {
        return this.canvas.height;
    }
    get iconPath() {
        return this.iconPathValue;
    }
    get isFullscreen() {
        return document.fullscreenElement === this.canvas;
    }
    async setFullscreenAsync(enabled) {
        if (!this.open)
            throw new Error("The browser window is closed.");
        if (enabled === this.isFullscreen)
            return;
        if (enabled) {
            await this.canvas.requestFullscreen({
                navigationUI: BROWSER_WINDOW_CONFIG.fullscreenNavigationUi,
            });
        }
        else if (document.fullscreenElement !== null) {
            await document.exitFullscreen();
        }
        this.synchronizeCanvasSize();
    }
    async executeLoadingStep(step, presentFrame) {
        if (!this.open)
            return;
        await BrowserWindow.nextAnimationFrame();
        let completed = false;
        let failure;
        const pendingStep = Promise.resolve()
            .then(step)
            .catch((error) => {
            failure = error;
        })
            .finally(() => {
            completed = true;
        });
        while (!completed && this.open) {
            await BrowserWindow.nextAnimationFrame();
            if (presentFrame !== undefined && !presentFrame()) {
                break;
            }
        }
        await pendingStep;
        if (failure !== undefined) {
            throw failure;
        }
        await BrowserWindow.nextAnimationFrame();
    }
    close() {
        if (!this.open && !this.listenersAttached) {
            return;
        }
        this.open = false;
        this.contentLifetime.abort();
        this.active = false;
        if (!this.listenersAttached)
            return;
        document.removeEventListener("visibilitychange", this.handleVisibilityChange);
        globalThis.removeEventListener("focus", this.handleFocus);
        globalThis.removeEventListener("blur", this.handleBlur);
        globalThis.removeEventListener("resize", this.handleResize);
        globalThis.removeEventListener("pagehide", this.handlePageHide);
        document.removeEventListener("fullscreenchange", this.handleResize);
        this.resizeObserver.disconnect();
        this.iconElement?.remove();
        this.iconElement = undefined;
        this.listenersAttached = false;
    }
    handleVisibilityChange = () => {
        this.active = document.visibilityState === "visible" && document.hasFocus();
    };
    handleFocus = () => {
        this.active = document.visibilityState === "visible";
    };
    handleBlur = () => {
        this.active = false;
    };
    handlePageHide = () => {
        this.open = false;
        this.contentLifetime.abort();
        this.active = false;
    };
    handleResize = () => {
        this.synchronizeCanvasSize();
    };
    synchronizeCanvasSize() {
        const bounds = this.canvas.getBoundingClientRect();
        const cssWidth = bounds.width > 0 ? bounds.width : this.requestedWidth;
        const cssHeight = bounds.height > 0 ? bounds.height : this.requestedHeight;
        const pixelRatio = Math.min(Math.max(globalThis.devicePixelRatio, BROWSER_WINDOW_CONFIG.minimumPixelRatio), BROWSER_WINDOW_CONFIG.maximumPixelRatio);
        const width = Math.max(BROWSER_WINDOW_CONFIG.minimumCanvasSize, Math.round(cssWidth * pixelRatio));
        const height = Math.max(BROWSER_WINDOW_CONFIG.minimumCanvasSize, Math.round(cssHeight * pixelRatio));
        if (this.canvas.width === width && this.canvas.height === height) {
            return;
        }
        this.canvas.width = width;
        this.canvas.height = height;
        this.onResized(width, height);
    }
    installIcon(iconPath) {
        if (iconPath === undefined || iconPath.trim().length === 0) {
            return;
        }
        const icon = document.createElement("link");
        icon.rel = BROWSER_WINDOW_CONFIG.iconRelation;
        icon.href = iconPath;
        document.head.append(icon);
        this.iconElement = icon;
    }
    static nextAnimationFrame() {
        return new Promise((resolve) => {
            requestAnimationFrame(() => resolve());
        });
    }
}
