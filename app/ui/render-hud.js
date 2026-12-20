import { Rectangle, SpriteBatch, SpriteBatchMode, SpriteFont, Texture2D, TextureLoadOptions, TextureColorSpace, Vector2 } from "@glooper/framework";
import { XmasTodoList } from "./xmas-todo-list.js";
import { XmasMemoryPhase } from "../gameplay/xmas-memory-game-state.js";
import { HUD_CONFIG as C } from "./render-hud-config.js";
/** Native HUD layout. All text/background sprites share the retained batched submission. */
export class RenderHud {
    device;
    font;
    sprites;
    reticle;
    todo;
    position = new Vector2(0, 0);
    stretch = new Vector2(1, 1);
    origin = Vector2.zero;
    dot = new Rectangle(0, 0, C.cell, C.cell);
    ring = new Rectangle(C.cell, 0, C.cell, C.cell);
    reticleOrigin = new Vector2(C.cell * .5, C.cell * .5);
    prompt = "";
    promptSize = Vector2.zero;
    disposed = false;
    fontScale;
    constructor(device, font, sprites, reticle, todo) {
        this.device = device;
        this.font = font;
        this.sprites = sprites;
        this.reticle = reticle;
        this.todo = todo;
        this.fontScale = C.line / font.lineSpacing;
    }
    static async create(content) {
        const sheet = await content.loadTexture2D("Textures/xmas_todo_list.usetexture", new TextureLoadOptions(2048, TextureColorSpace.linear, true));
        const font = await content.load(SpriteFont, C.font), sprites = await SpriteBatch.createAsync(content.graphicsDevice, content, SpriteBatchMode.batched, C.capacity);
        try {
            const size = C.cell, width = size * C.cells, pixels = new Uint8Array(width * size * C.channels);
            for (let y = 0; y < size; y += 1)
                for (let x = 0; x < width; x += 1) {
                    const dx = x % size + .5 - size * .5, dy = y + .5 - size * .5, r = Math.sqrt(dx * dx + dy * dy), edge = x < size ? r - C.dotRadius : Math.abs(r - C.ringRadius) - C.ringThickness * .5, alpha = Math.trunc(Math.max(0, Math.min(1, .5 - edge / C.feather)) * 255), offset = (y * width + x) * C.channels;
                    for (let c = 0; c < C.channels; c += 1)
                        pixels[offset + c] = alpha;
                }
            return new RenderHud(content.graphicsDevice, font, sprites, new Texture2D(content.graphicsDevice, width, size, pixels), new XmasTodoList(sheet, font));
        }
        catch (error) {
            sprites.dispose();
            throw error;
        }
    }
    drawMenu(menu) {
        const viewport = this.device.viewport;
        this.sprites.begin();
        try {
            menu.drawLayout(this.sprites, this.font, viewport.width, viewport.height);
            menu.drawButtons(this.sprites, this.font);
        }
        finally {
            this.sprites.end();
        }
    }
    draw(seconds, r) {
        if (this.disposed)
            return;
        const viewport = this.device.viewport;
        this.sprites.begin();
        try {
            const interaction = r.block.interaction;
            this.todo.draw(this.sprites, viewport, r.block.memory, interaction.todoOpen, seconds);
            if (interaction.reticleVisible) {
                const focus = interaction.focusedAction >= 0;
                this.position.x = viewport.x + viewport.width * .5;
                this.position.y = viewport.y + viewport.height * .5;
                if (!interaction.todoOpen && r.block.memory.phase !== XmasMemoryPhase.Celebrating)
                    this.sprites.draw(this.reticle, this.position, focus ? this.ring : this.dot, focus ? C.focus : C.idle, 0, this.reticleOrigin, 1);
                if (focus)
                    this.drawPrompt(interaction.prompt);
            }
        }
        finally {
            this.sprites.end();
        }
    }
    drawPrompt(label) {
        if (!label)
            return;
        if (this.prompt !== label) {
            this.prompt = label;
            this.promptSize = this.font.measureString(label);
        }
        const v = this.device.viewport;
        const scale = Math.min(this.fontScale, Math.max(1, v.width - 2 * C.promptPaddingX) / this.promptSize.x);
        const width = Math.ceil(this.promptSize.x * scale), height = Math.ceil(this.promptSize.y * scale);
        this.stretch.x = width + 2 * C.promptPaddingX;
        this.stretch.y = height + 2 * C.promptPaddingY;
        this.position.x = v.x + Math.round((v.width - this.stretch.x) * .5);
        this.position.y = v.y + v.height - C.bottomMargin - height - C.promptPaddingY;
        this.sprites.draw(this.font.texture, this.position, C.white, C.promptBackground, 0, this.origin, this.stretch);
        this.position.x += C.promptPaddingX;
        this.position.y += C.promptPaddingY;
        this.sprites.drawString(this.font, label, this.position, C.focus, 0, this.origin, scale);
    }
    dispose() { if (this.disposed)
        return; this.disposed = true; try {
        this.reticle.dispose();
    }
    finally {
        this.sprites.dispose();
    } }
}
