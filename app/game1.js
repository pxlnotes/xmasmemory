import { BoundingBox, BoundingFrustum, Color, Game, Keyboard, Matrix, Vector3 } from "@glooper/framework";
import { GAME_CONFIG } from "./game-config.js";
import { CAMERA_CONFIG } from "./camera-config.js";
import { COLLISION_CONFIG } from "./collision/interior-collision-config.js";
import { InteriorContent } from "./scene/interior/interior-content.js";
import { CameraRig } from "./camera-rig.js";
import { InteriorSimulation } from "./scene/interior/interior-simulation.js";
import { InteriorConnectedWorld } from "./scene/interior/interior-connected-world.js";
import { INTERIOR_PORTAL_CONFIG as P, toNeighbour } from "./scene/interior/interior-portal-config.js";
import { ShaderContent } from "./rendering/shader-content.js";
import { InteriorOrmBake } from "./rendering/interior-orm-bake.js";
import { InteriorRenderer } from "./rendering/interior-renderer.js";
import { InteriorPuddleAssets } from "./rendering/interior-puddle-assets.js";
import { FLASHLIGHT_CONFIG } from "./rendering/lighting-config.js";
import { RenderHud } from "./ui/render-hud.js";
import { MainMenu } from "./ui/main-menu.js";
import { XmasMemoryGameState, XmasMemoryPhase } from "./gameplay/xmas-memory-game-state.js";
/** Native Interior composition: one content owner, at most two independently mutable live blocks. */
export class Game1 extends Game {
    music;
    menu;
    memory = new XmasMemoryGameState();
    celebrating = false;
    assets = new InteriorContent();
    camera = new CameraRig();
    flashlightDown = false;
    world;
    sources;
    orm;
    puddle;
    hud;
    renderers = [];
    historyRenderer;
    disposed = false;
    pendingPreparation;
    frustum = new BoundingFrustum(Matrix.identity);
    opening = new BoundingBox(Vector3.zero, Vector3.zero);
    loadingScreen = document.getElementById(GAME_CONFIG.loadingElementId);
    constructor(platform, music) {
        super(platform);
        this.music = music;
        this.windowTitle = GAME_CONFIG.windowTitle;
        this.windowIconPath = GAME_CONFIG.windowIconPath;
        // The page covers WebGPU startup as well as the six content steps.
        this.loadingScreenEnabled = false;
    }
    async initialize() {
        const c = GAME_CONFIG.clearColor;
        this.graphicsDevice.clearColor = new Color(c.r, c.g, c.b, c.a);
        this.loadingScreen?.style.setProperty("--pixel-ratio", String(this.window.width / window.innerWidth));
        this.camera.refreshViewport(this.window);
    }
    configureLoadingSequence(sequence) {
        sequence.add(() => this.assets.loadGeometry(this.content));
        sequence.add(() => this.assets.loadMaterials(this.content));
        sequence.add(async () => {
            this.sources = new ShaderContent(this.content);
            await this.sources.preloadSources();
            this.orm = await InteriorOrmBake.create(this.graphicsDevice, this.sources);
            this.graphicsDevice.beginFrame();
            try {
                this.orm.bake(this.assets.materialAssets);
            }
            finally {
                this.graphicsDevice.endFrame();
            }
        });
        sequence.add(async () => { this.puddle = await InteriorPuddleAssets.create(this.content, this.assets.materialAssets.black, this.assets.scene); });
        sequence.add(async () => { this.world = new InteriorConnectedWorld(this.assets, this.camera, this.window, this.warm, this.releaseRendering, this.memory); await this.warm(this.world.current, this.camera.view, this.camera.projection); });
        sequence.add(async () => {
            this.hud = await RenderHud.create(this.content);
            this.menu = new MainMenu(this.music);
            this.getRenderer(this.world.current).christmas.previewAll(0);
            const canvas = document.getElementById(GAME_CONFIG.canvasId);
            canvas?.addEventListener("pointerdown", this.menu.captureBackPress);
            canvas?.focus({ preventScroll: true });
        });
    }
    getRenderer(block) {
        for (let i = 0; i < this.renderers.length; i += 1)
            if (this.renderers[i].block === block)
                return this.renderers[i];
        throw new Error("The requested live block has not finished render preparation.");
    }
    warm = async (block, view, projection) => {
        if (this.disposed)
            throw new Error("The game has been unloaded.");
        const renderer = await InteriorRenderer.create(this.content, this.sources, block, this.puddle);
        if (this.disposed) {
            renderer.dispose();
            return;
        }
        try {
            if (this.world !== undefined && block !== this.world.current)
                renderer.copyViewSettings(this.getRenderer(this.world.current));
            // EPIC75: During gameplay, prewarm inside the next normal frame so its canvas clear
            // is followed by the visible scene. A standalone offscreen-only frame flashed black.
            // Previous: beginFrame(); renderer.prewarm(...); endFrame(); for every block.
            if (this.hud === undefined) {
                this.graphicsDevice.beginFrame();
                try {
                    renderer.prewarm(view, projection, this.window.width, this.window.height);
                }
                finally {
                    this.graphicsDevice.endFrame();
                }
            }
            else {
                if (this.pendingPreparation !== undefined)
                    throw new Error("A block render preparation is already pending.");
                await new Promise((resolve, reject) => { this.pendingPreparation = { renderer, view, projection, resolve, reject }; });
            }
            if (this.disposed) {
                renderer.dispose();
                return;
            }
            this.renderers.push(renderer);
        }
        catch (error) {
            renderer.dispose();
            throw error;
        }
    };
    releaseRendering = (block) => {
        for (let i = 0; i < this.renderers.length; i += 1) {
            const renderer = this.renderers[i];
            if (renderer.block !== block)
                continue;
            if (this.historyRenderer === renderer)
                this.historyRenderer = undefined;
            this.renderers.splice(i, 1);
            renderer.dispose();
            return;
        }
    };
    releaseMenu() {
        if (!this.menu)
            return;
        document.getElementById(GAME_CONFIG.canvasId)?.removeEventListener("pointerdown", this.menu.captureBackPress);
        this.menu = undefined;
    }
    update(time) {
        const world = this.world;
        if (world === undefined || this.disposed)
            return;
        const previous = this.getRenderer(world.current);
        if (this.menu?.visible) {
            this.menu.handleInput(this.window.isActive);
            if (!this.menu.visible) {
                // Drop the preview, not the preloaded room. Restore the real mask before Draw.
                this.releaseMenu();
                this.flashlightDown = Keyboard.isKeyDown(FLASHLIGHT_CONFIG.key);
                this.music.restartForGame();
                previous.lights.flashlightEnabled = true;
                previous.christmas.time = 0;
                previous.update(0, false);
                previous.resetHistory();
                // The FPS camera's first update captures/centres the mouse without applying a delta.
                // Do not feed the menu confirmation into interaction or movement.
                this.camera.update(this.window, time);
                return;
            }
            const dt = this.window.isActive ? time.elapsedGameTimeMs / CAMERA_CONFIG.millisecondsPerSecond : 0;
            this.menu.animate(dt);
            previous.christmas.previewAll(dt);
            return;
        }
        const flashlight = this.window.isActive && Keyboard.isKeyDown(FLASHLIGHT_CONFIG.key);
        if (flashlight && !this.flashlightDown)
            previous.toggleFlashlight();
        this.flashlightDown = flashlight;
        const cameraChanged = world.update(time);
        const celebrating = this.memory.phase === XmasMemoryPhase.Celebrating;
        if (celebrating && !this.celebrating)
            void this.music.playEnding();
        this.celebrating = celebrating;
        const current = this.getRenderer(world.current);
        if (current !== previous)
            current.copyViewSettings(previous);
        if (cameraChanged)
            current.resetHistory();
        const simulate = this.window.isActive && !world.preparing, seconds = time.elapsedGameTimeMs / CAMERA_CONFIG.millisecondsPerSecond;
        const animateLights = this.window.isActive && !world.preparing;
        current.update(seconds, simulate, animateLights);
        if (world.neighbour !== undefined && !world.preparing) {
            const neighbour = this.getRenderer(world.neighbour);
            neighbour.copyViewSettings(current);
            neighbour.update(seconds, simulate, false);
        }
    }
    draw(time) {
        const world = this.world;
        if (world === undefined || this.disposed)
            return;
        const current = this.getRenderer(world.current);
        if (!this.camera.refreshViewport(this.window)) {
            current.resetHistory();
            return;
        }
        if (this.menu?.visible) {
            const preview = this.menu.camera;
            preview.frame(this.window.width, this.window.height);
            this.setClip(current, 0, 0, preview.eye);
            const flashlight = current.lights.flashlightEnabled;
            current.lights.flashlightEnabled = true;
            current.lighting.menuPreview = true;
            try {
                current.draw(preview.view, preview.projection, this.window.width, this.window.height);
            }
            finally {
                current.lighting.menuPreview = false;
                current.lights.flashlightEnabled = flashlight;
            }
            this.hud?.drawMenu(this.menu);
            this.dismissLoadingScreen();
            return;
        }
        const preparation = this.pendingPreparation;
        if (preparation !== undefined) {
            this.pendingPreparation = undefined;
            try {
                preparation.renderer.prewarm(preparation.view, preparation.projection, this.window.width, this.window.height);
                preparation.resolve();
            }
            catch (error) {
                preparation.reject(error);
                throw error;
            }
        }
        let render = current, other = world.preparing ? undefined : world.neighbour === undefined ? undefined : this.getRenderer(world.neighbour), door = world.connectionDoor, view = this.camera.view, eye = this.camera.position.clone();
        // Interpolated eye determines the picture owner; fixed-step simulation can already be on the other side.
        if (other !== undefined && door >= 0 && Vector3.dot(Vector3.subtract(eye, P.centers[door]), P.outward[door]) > 0) {
            const shift = toNeighbour(door);
            render = other;
            other = current;
            door = 1 - door;
            view = Matrix.multiply(Matrix.createTranslation(Vector3.multiply(shift, -1)), view);
            eye = Vector3.add(eye, shift);
            render.copyViewSettings(current);
        }
        if (this.historyRenderer !== undefined && this.historyRenderer !== render && door >= 0)
            render.takeCameraHistory(this.historyRenderer, Vector3.multiply(toNeighbour(door), -1));
        this.historyRenderer = render;
        const width = this.window.width, height = this.window.height, projection = this.camera.projection;
        if (other !== undefined && door >= 0 && render.block.doors.hasOpening(door) && this.portalVisible(door, eye, view, projection)) {
            const offset = toNeighbour(door);
            this.setClip(render, 1, door, eye);
            render.draw(view, projection, width, height, true, true);
            other.copyViewSettings(render);
            this.setClip(other, 2, 1 - door, Vector3.add(eye, offset));
            other.draw(Matrix.multiply(Matrix.createTranslation(Vector3.multiply(offset, -1)), view), projection, width, height, true, false, render.lastProjection);
            render.presentPortal(other, door, view);
        }
        else {
            this.setClip(render, 0, 0, eye);
            render.draw(view, projection, width, height);
        }
        this.hud?.draw(time.elapsedGameTimeMs / CAMERA_CONFIG.millisecondsPerSecond, current);
        this.dismissLoadingScreen();
    }
    dismissLoadingScreen() {
        if (this.loadingScreen) {
            this.loadingScreen.remove();
            this.loadingScreen = null;
        }
    }
    setClip(renderer, mode, door, eye) { const clip = renderer.portalClip; clip.mode = mode; clip.door = door; clip.eye.x = eye.x; clip.eye.y = eye.y; clip.eye.z = eye.z; }
    portalVisible(door, eye, view, projection) {
        const center = P.centers[door];
        if (Math.abs(eye.z - center.z) <= CAMERA_CONFIG.nearPlane + COLLISION_CONFIG.radius)
            return true;
        this.opening.min.x = center.x - P.openingHalfWidth;
        this.opening.min.y = 0;
        this.opening.min.z = center.z - P.planeTolerance;
        this.opening.max.x = center.x + P.openingHalfWidth;
        this.opening.max.y = P.openingHeight;
        this.opening.max.z = center.z + P.planeTolerance;
        this.frustum.matrix = Matrix.multiply(view, projection);
        return this.frustum.intersects(this.opening);
    }
    unloadContent() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.releaseMenu();
        this.camera.releaseMouse();
        const preparation = this.pendingPreparation;
        this.pendingPreparation = undefined;
        preparation?.reject(new Error("The game was unloaded during block render preparation."));
        try {
            this.hud?.dispose();
        }
        finally {
            this.hud = undefined;
            try {
                this.world?.dispose();
            }
            finally {
                this.world = undefined;
                try {
                    for (let i = this.renderers.length - 1; i >= 0; i -= 1)
                        this.renderers[i].dispose();
                }
                finally {
                    this.renderers.length = 0;
                    this.historyRenderer = undefined;
                    try {
                        this.puddle?.dispose();
                    }
                    finally {
                        this.puddle = undefined;
                        try {
                            this.orm?.dispose();
                        }
                        finally {
                            this.orm = undefined;
                            this.sources = undefined;
                            this.assets.dispose();
                        }
                    }
                }
            }
        }
    }
}
