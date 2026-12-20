import { ButtonState, Key, Keyboard, Mouse, Vector2 } from "@glooper/framework";
import { MENU_CONFIG as C } from "./main-menu-config.js";
import { HUD_CONFIG } from "./render-hud-config.js";
import { MenuCamera } from "../menu-camera.js";
/** Created after loading. Playing is terminal: this is not a pause menu. */
export class MainMenu {
    music;
    camera = new MenuCamera();
    page = "main";
    selection = 0;
    weights = new Float32Array(C.items.length);
    origins = new Map();
    position = new Vector2(0, 0);
    size = new Vector2(0, 0);
    zero = Vector2.zero;
    scale = 1;
    x = 0;
    y = 0;
    phase = 0;
    halfWidths = new Float32Array(C.items.length);
    backWidth = 0;
    backFocused = false;
    backWeight = 0;
    backPressed = false;
    ready = false;
    drawn = false;
    up = false;
    down = false;
    enter = false;
    left = false;
    mouseX = 0;
    mouseY = 0;
    mouseValid = false;
    constructor(music) {
        this.music = music;
    }
    // The canvas backend has already mapped the pointer to framebuffer coordinates.
    // Latch short presses which may be released before the next game update.
    captureBackPress = (event) => {
        if (event.button !== 0 || !this.ready || this.page !== "controls" || this.backWidth === 0)
            return;
        const pointer = Mouse.getState();
        if (pointer.isPositionValid && this.hitTest(pointer.x, pointer.y) === 0)
            this.backPressed = true;
    };
    hitTest(px, py) {
        const dx = Math.abs(px - this.x) / this.scale;
        const dy = (py - this.y) / this.scale;
        if (this.page === "controls")
            return Math.abs(dy - C.backY) <= C.hitHalfHeight && dx <= this.backWidth ? 0 : -1;
        const index = Math.round((dy - C.firstRow) / C.rowGap);
        if (index < 0 || index >= C.items.length || dx > this.halfWidths[index])
            return -1;
        return Math.abs(dy - C.firstRow - index * C.rowGap) <= C.hitHalfHeight ? index : -1;
    }
    handleInput(active) {
        if (!active || !this.drawn) {
            this.ready = false;
            this.backPressed = false;
            this.backFocused = false;
            return;
        }
        const mouse = Mouse.getState(), left = mouse.leftButton === ButtonState.pressed;
        const up = Keyboard.isKeyDown(Key.up), down = Keyboard.isKeyDown(Key.down);
        const enter = Keyboard.isKeyDown(Key.enter);
        const moved = mouse.x !== this.mouseX || mouse.y !== this.mouseY || mouse.isPositionValid !== this.mouseValid;
        this.mouseValid = mouse.isPositionValid;
        this.mouseX = mouse.x;
        this.mouseY = mouse.y;
        if (!this.ready) {
            this.ready = !up && !down && !enter && !left;
            this.enter = this.left = this.up = this.down = false;
            return;
        }
        const step = Number(down && !this.down) - Number(up && !this.up);
        const hit = mouse.isPositionValid ? this.hitTest(mouse.x, mouse.y) : -1;
        const click = hit >= 0 && left && !this.left;
        const confirm = click || (enter && !this.enter);
        this.up = up;
        this.down = down;
        this.enter = enter;
        this.left = left;
        if (this.page === "controls") {
            if (up || down)
                this.backFocused = true;
            else if (moved)
                this.backFocused = hit === 0;
            if (confirm || this.backPressed)
                this.back();
            return;
        }
        if (click || (moved && hit >= 0 && !step))
            this.selection = hit;
        else if (step)
            this.selection = (this.selection + step + C.items.length) % C.items.length;
        if (!confirm)
            return;
        if (this.selection === 0)
            this.startGame();
        else if (this.selection === 1)
            this.showControls(!click);
        else
            this.music.toggle();
    }
    animate(seconds) {
        this.camera.advance(seconds);
        const blend = 1 - Math.exp(-C.response * seconds);
        this.backWeight += ((this.backFocused ? 1 : 0) - this.backWeight) * blend;
        this.phase = (this.phase + seconds / C.shimmerPeriod) % 1;
        for (let i = 0; i < this.weights.length; i++) {
            const current = this.weights[i];
            this.weights[i] = current + ((this.selection === i ? 1 : 0) - current) * blend;
        }
    }
    center(font, label) {
        let origin = this.origins.get(label);
        if (!origin) {
            origin = font.measureString(label);
            const halfScale = .5 * HUD_CONFIG.line / font.lineSpacing;
            origin.x *= halfScale;
            origin.y *= halfScale;
            this.origins.set(label, origin);
        }
        return origin;
    }
    text(batch, font, label, x, y, size, color) {
        const origin = this.center(font, label);
        const scale = size * this.scale;
        const shadow = Math.max(1, Math.round(scale * .7));
        const fontScale = scale * HUD_CONFIG.line / font.lineSpacing;
        this.position.x = Math.round(x - origin.x * scale) + shadow;
        this.position.y = Math.round(y - origin.y * scale) + shadow;
        batch.drawString(font, label, this.position, C.shadow, 0, this.zero, fontScale);
        this.position.x -= shadow;
        this.position.y -= shadow;
        batch.drawString(font, label, this.position, color, 0, this.zero, fontScale);
    }
    rule(batch, font, x, y, w, h) {
        this.position.x = Math.round(x - w * .5);
        this.position.y = Math.round(y - h * .5);
        this.size.x = Math.max(1, Math.round(w));
        this.size.y = Math.max(1, Math.round(h));
        batch.draw(font.texture, this.position, HUD_CONFIG.white, C.red, 0, this.zero, this.size);
    }
    drawLayout(batch, font, width, height) {
        const s = this.scale = Math.min(width / C.designWidth, height / C.designHeight);
        this.x = width * C.centerX;
        this.y = height * .5;
        const x = this.x, y = this.y;
        this.drawn = true;
        if (this.page === "controls") {
            this.text(batch, font, C.items[1], x, y - 262 * s, 3.2, C.snow);
            this.rule(batch, font, x, y - 222 * s, 294 * s, s);
            const split = x - 40 * s, gap = C.columnGap * .5 * s;
            for (let i = 0; i < C.controls.length; i++) {
                const [key, action] = C.controls[i];
                const row = y + (C.listTop + i * C.listStep) * s;
                this.text(batch, font, key, split - gap - this.center(font, key).x * C.listSize * s, row, C.listSize, C.red);
                this.text(batch, font, action, split + gap + this.center(font, action).x * C.listSize * s, row, C.listSize, C.snow);
            }
            return;
        }
        this.text(batch, font, C.title[0], x, y + C.titleY * s, C.titleScale, C.red);
        this.text(batch, font, C.title[1], x, y + (C.titleY + C.titleGap) * s, C.titleScale, C.snow);
        this.rule(batch, font, x, y - 28 * s, 314 * s, s);
    }
    drawButtons(batch, font) {
        if (this.page === "controls") {
            this.backWidth = this.drawButton(batch, font, C.back, C.backY, this.backFocused, this.backWeight);
            return;
        }
        for (let i = 0; i < C.items.length; i++) {
            const label = i === 2 && !this.music.enabled ? C.musicOff : C.items[i];
            this.halfWidths[i] = this.drawButton(batch, font, label, C.firstRow + i * C.rowGap, i === this.selection, this.weights[i]);
        }
    }
    drawButton(batch, font, label, row, focused, weight) {
        const s = this.scale, y = this.y + row * s;
        const zoom = C.itemScale * (1 + C.zoom * weight);
        const halfWidth = this.center(font, label).x;
        this.text(batch, font, label, this.x, y, zoom, focused ? C.red : C.snow);
        if (focused) {
            const pulse = .5 + .5 * Math.sin(this.phase * 2 * Math.PI);
            const distance = (halfWidth * zoom + 23 + 4 * pulse) * s;
            this.rule(batch, font, this.x - distance, y, 12 * s, 3 * s);
            this.rule(batch, font, this.x + distance, y, 12 * s, 3 * s);
        }
        return halfWidth * C.itemScale * (1 + C.zoom) + C.hitPadding;
    }
    get visible() { return this.page !== "playing"; }
    showControls(keyboard) {
        this.page = "controls";
        this.backFocused = keyboard;
        this.backWeight = this.backWidth = 0;
    }
    back() {
        this.backPressed = this.backFocused = false;
        this.page = "main";
    }
    startGame() {
        if (this.page === "main")
            this.page = "playing";
    }
}
