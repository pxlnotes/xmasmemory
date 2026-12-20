import { ButtonState, Key, MouseState, } from "@glooper/framework";
import { BROWSER_INPUT_CONFIG as CONFIG } from "./browser-input-config.js";
export class BrowserInputBackend {
    window;
    pressedKeys = new Set();
    mouseX = 0;
    mouseY = 0;
    wheelValue = 0;
    buttons = 0;
    positionValid = false;
    pointerInside = false;
    cursorVisible = true;
    disposed = false;
    constructor(window) {
        this.window = window;
        const canvas = window.canvas;
        globalThis.addEventListener("keydown", this.handleKeyDown, { passive: false });
        globalThis.addEventListener("keyup", this.handleKeyUp);
        globalThis.addEventListener("blur", this.handleBlur);
        globalThis.addEventListener("pointerup", this.handlePointerUp);
        canvas.addEventListener("pointerdown", this.handlePointerDown);
        canvas.addEventListener("pointermove", this.handlePointerMove);
        canvas.addEventListener("pointerenter", this.handlePointerEnter);
        canvas.addEventListener("pointerleave", this.handlePointerLeave);
        canvas.addEventListener("wheel", this.handleWheel, { passive: false });
        canvas.addEventListener("contextmenu", this.handleContextMenu);
        document.addEventListener("pointerlockchange", this.handlePointerLockChange);
        document.addEventListener("visibilitychange", this.handleVisibilityChange);
    }
    isKeyDown(key) {
        this.throwIfDisposed();
        if (key === Key.shift)
            return this.isShiftDown();
        if (key === Key.control)
            return this.pressedKeys.has("ControlLeft") ||
                this.pressedKeys.has("ControlRight");
        if (key === Key.alt)
            return this.pressedKeys.has("AltLeft") || this.pressedKeys.has("AltRight");
        return this.pressedKeys.has(key);
    }
    isShiftDown() {
        this.throwIfDisposed();
        return this.pressedKeys.has("ShiftLeft") || this.pressedKeys.has("ShiftRight");
    }
    getMouseState() {
        this.throwIfDisposed();
        return new MouseState(this.mouseX, this.mouseY, this.wheelValue, this.button(CONFIG.leftButtonMask), this.button(CONFIG.middleButtonMask), this.button(CONFIG.rightButtonMask), this.positionValid);
    }
    trySetMousePosition(x, y) {
        this.throwIfDisposed();
        if (!this.window.isOpen || !Number.isInteger(x) || !Number.isInteger(y) ||
            x < CONFIG.minimumInt32 || x > CONFIG.maximumInt32 ||
            y < CONFIG.minimumInt32 || y > CONFIG.maximumInt32)
            return false;
        if (document.pointerLockElement !== this.window.canvas)
            return false;
        this.mouseX = x;
        this.mouseY = y;
        this.positionValid = true;
        return true;
    }
    setCursorVisible(visible) {
        this.throwIfDisposed();
        if (this.cursorVisible === visible)
            return;
        this.cursorVisible = visible;
        this.window.canvas.style.cursor = visible ? CONFIG.visibleCursor : CONFIG.hiddenCursor;
        if (visible && document.pointerLockElement === this.window.canvas) {
            void document.exitPointerLock();
        }
        else if (!visible && navigator.userActivation.isActive) {
            this.requestPointerLock();
        }
    }
    dispose() {
        if (this.disposed)
            return;
        const canvas = this.window.canvas;
        globalThis.removeEventListener("keydown", this.handleKeyDown);
        globalThis.removeEventListener("keyup", this.handleKeyUp);
        globalThis.removeEventListener("blur", this.handleBlur);
        globalThis.removeEventListener("pointerup", this.handlePointerUp);
        canvas.removeEventListener("pointerdown", this.handlePointerDown);
        canvas.removeEventListener("pointermove", this.handlePointerMove);
        canvas.removeEventListener("pointerenter", this.handlePointerEnter);
        canvas.removeEventListener("pointerleave", this.handlePointerLeave);
        canvas.removeEventListener("wheel", this.handleWheel);
        canvas.removeEventListener("contextmenu", this.handleContextMenu);
        document.removeEventListener("pointerlockchange", this.handlePointerLockChange);
        document.removeEventListener("visibilitychange", this.handleVisibilityChange);
        if (document.pointerLockElement === canvas)
            void document.exitPointerLock();
        canvas.style.cursor = CONFIG.visibleCursor;
        this.pressedKeys.clear();
        this.buttons = 0;
        this.positionValid = false;
        this.pointerInside = false;
        this.disposed = true;
    }
    handleKeyDown = (event) => {
        if (!this.isCanvasInputActive() || document.hidden)
            return;
        this.pressedKeys.add(event.code);
        if (this.isReserved(event.code) && this.isCanvasInputActive())
            event.preventDefault();
    };
    handleKeyUp = (event) => { this.pressedKeys.delete(event.code); };
    handleBlur = () => {
        this.pressedKeys.clear();
        this.buttons = 0;
        this.positionValid = false;
    };
    handleVisibilityChange = () => { if (document.hidden)
        this.handleBlur(); };
    handlePointerDown = (event) => {
        this.buttons = event.buttons;
        this.window.canvas.focus();
        if (this.cursorVisible)
            this.updatePosition(event);
        if (!this.cursorVisible && document.pointerLockElement !== this.window.canvas) {
            this.requestPointerLock();
        }
    };
    handlePointerUp = (event) => { this.buttons = this.isCanvasInputActive() ? event.buttons : 0; };
    handlePointerMove = (event) => {
        this.buttons = event.buttons;
        if (!this.cursorVisible) {
            if (document.pointerLockElement !== this.window.canvas) {
                this.positionValid = false;
                return;
            }
            this.mouseX += event.movementX;
            this.mouseY += event.movementY;
            this.positionValid = true;
        }
        else
            this.updatePosition(event);
    };
    handlePointerEnter = (event) => {
        this.pointerInside = true;
        if (this.cursorVisible)
            this.updatePosition(event);
    };
    handlePointerLeave = () => {
        this.pointerInside = false;
        if (document.pointerLockElement !== this.window.canvas)
            this.positionValid = false;
    };
    handleWheel = (event) => {
        if (!this.isCanvasInputActive())
            return;
        event.preventDefault();
        let deltaPerNotch;
        if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
            deltaPerNotch = CONFIG.wheelLineDeltaPerNotch;
        }
        else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
            deltaPerNotch = CONFIG.wheelPageDeltaPerNotch;
        }
        else {
            deltaPerNotch = CONFIG.wheelPixelDeltaPerNotch;
        }
        const delta = Math.round(-event.deltaY * CONFIG.wheelUnit / deltaPerNotch);
        this.wheelValue = (this.wheelValue + delta) | 0;
    };
    handleContextMenu = (event) => { event.preventDefault(); };
    handlePointerLockChange = () => {
        const locked = document.pointerLockElement === this.window.canvas;
        if (!locked)
            this.handleBlur();
        else {
            this.mouseX = Math.round(this.window.canvas.width / 2);
            this.mouseY = Math.round(this.window.canvas.height / 2);
        }
        if (!this.cursorVisible)
            this.positionValid = locked;
        else if (!locked && !this.pointerInside)
            this.positionValid = false;
    };
    requestPointerLock() {
        // Permission belongs to the browser. Refusal leaves input unlocked, never an unhandled promise.
        try {
            void Promise.resolve(this.window.canvas.requestPointerLock()).catch(() => {
                if (!this.disposed && document.pointerLockElement !== this.window.canvas)
                    this.handleBlur();
            });
        }
        catch {
            this.handleBlur();
        }
    }
    updatePosition(event) {
        const bounds = this.window.canvas.getBoundingClientRect();
        if (bounds.width <= 0 || bounds.height <= 0) {
            this.positionValid = false;
            return;
        }
        this.mouseX = Math.round((event.clientX - bounds.left) * this.window.canvas.width / bounds.width);
        this.mouseY = Math.round((event.clientY - bounds.top) * this.window.canvas.height / bounds.height);
        this.positionValid = true;
    }
    button(mask) {
        return (this.buttons & mask) !== 0 ? ButtonState.pressed : ButtonState.released;
    }
    isReserved(code) {
        for (let index = 0; index < CONFIG.reservedCodes.length; index += 1) {
            if (CONFIG.reservedCodes[index] === code)
                return true;
        }
        return false;
    }
    isCanvasInputActive() {
        return document.activeElement === this.window.canvas ||
            document.pointerLockElement === this.window.canvas;
    }
    throwIfDisposed() { if (this.disposed)
        throw new Error("Browser input backend is disposed."); }
}
