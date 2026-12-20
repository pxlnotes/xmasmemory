import { BasicEffect } from "../graphics/basic-effect.js";
import { ClearOptions } from "../graphics/clear-options.js";
import { Color } from "../graphics/color.js";
import { Model } from "../graphics/model.js";
import { Texture2D } from "../graphics/texture2d.js";
import { VertexPositionColor } from "../graphics/vertex-position-color.js";
import { VertexPositionNormalTexture } from "../graphics/vertex-position-normal-texture.js";
import { Matrix } from "../math/matrix.js";
import { Vector2 } from "../math/vector2.js";
import { Vector3 } from "../math/vector3.js";
import { LOADING_SCREEN_RENDERER_CONFIG as CONFIG } from "./loading-screen-renderer-config.js";
export class LoadingScreenRenderer {
    graphicsDevice;
    logoTexture;
    logoModel;
    spinnerModel;
    disposed = false;
    constructor(graphicsDevice, logoTexture, logoModel, spinnerModel) {
        this.graphicsDevice = graphicsDevice;
        this.logoTexture = logoTexture;
        this.logoModel = logoModel;
        this.spinnerModel = spinnerModel;
    }
    static async createAsync(content, assetName) {
        if (assetName.trim().length === 0)
            throw new Error("Loading screen asset name cannot be empty.");
        const texture = await content.load(Texture2D, assetName);
        const logoEffect = await BasicEffect.createAsync(content);
        logoEffect.textureEnabled = true;
        logoEffect.texture = texture;
        logoEffect.vertexColorEnabled = false;
        logoEffect.lightingEnabled = false;
        const logo = await Model.createTriangleList(content, LoadingScreenRenderer.createLogoVertices(), new Uint32Array([0, 1, 2, 0, 2, 3]), CONFIG.logoModelName, logoEffect);
        const spinner = await Model.createLineList(content, LoadingScreenRenderer.createSpinnerVertices(), CONFIG.spinnerModelName);
        return new LoadingScreenRenderer(content.graphicsDevice, texture, logo, spinner);
    }
    draw(elapsedSeconds) {
        this.throwIfDisposed();
        if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0)
            throw new RangeError("Loading elapsed time must be finite and non-negative.");
        const viewport = this.graphicsDevice.viewport;
        if (viewport.width <= 0 || viewport.height <= 0)
            return;
        const depth = this.graphicsDevice.depthBufferEnabled, blend = this.graphicsDevice.blendEnabled;
        const clearColor = this.graphicsDevice.clearColor;
        this.graphicsDevice.depthBufferEnabled = false;
        this.graphicsDevice.blendEnabled = true;
        try {
            this.graphicsDevice.clear(ClearOptions.target | ClearOptions.depthBuffer, CONFIG.backgroundColor, 1, 0);
            const projection = Matrix.createOrthographic(viewport.width, viewport.height, CONFIG.nearPlaneDistance, CONFIG.farPlaneDistance);
            const minimum = Math.min(viewport.width, viewport.height);
            let logoHeight = minimum * CONFIG.logoViewportRatio;
            let logoWidth = logoHeight * this.logoTexture.width / this.logoTexture.height;
            const maximumWidth = viewport.width * CONFIG.logoMaximumWidthRatio;
            if (logoWidth > maximumWidth) {
                const scale = maximumWidth / logoWidth;
                logoWidth *= scale;
                logoHeight *= scale;
            }
            const logoWorld = Matrix.multiply(Matrix.createScale(logoWidth, logoHeight, 1), Matrix.createTranslation(0, 0, CONFIG.renderDepth));
            this.logoModel.draw(logoWorld, Matrix.identity, projection);
            const radius = Math.max(CONFIG.spinnerMinimumRadius, Math.min(CONFIG.spinnerMaximumRadius, minimum * CONFIG.spinnerRadiusViewportRatio));
            const margin = Math.max(CONFIG.spinnerMinimumMargin, Math.min(CONFIG.spinnerMaximumMargin, minimum * CONFIG.spinnerMarginViewportRatio));
            const centerX = viewport.width * 0.5 - margin - radius;
            const centerY = -viewport.height * 0.5 + margin + radius;
            const angle = (elapsedSeconds % CONFIG.spinnerRotationPeriodSeconds) /
                CONFIG.spinnerRotationPeriodSeconds * Math.PI * 2;
            const spinnerWorld = Matrix.multiply(Matrix.multiply(Matrix.createScale(radius), Matrix.createRotationZ(-angle)), Matrix.createTranslation(centerX, centerY, CONFIG.renderDepth));
            this.spinnerModel.draw(spinnerWorld, Matrix.identity, projection);
        }
        finally {
            this.graphicsDevice.clearColor = clearColor;
            this.graphicsDevice.blendEnabled = blend;
            this.graphicsDevice.depthBufferEnabled = depth;
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.spinnerModel.dispose();
        this.logoModel.dispose();
        this.disposed = true;
    }
    static createLogoVertices() {
        const normal = new Vector3(0, 0, 1);
        return [
            new VertexPositionNormalTexture(new Vector3(-0.5, 0.5, 0), normal, new Vector2(0, 0)),
            new VertexPositionNormalTexture(new Vector3(-0.5, -0.5, 0), normal, new Vector2(0, 1)),
            new VertexPositionNormalTexture(new Vector3(0.5, -0.5, 0), normal, new Vector2(1, 1)),
            new VertexPositionNormalTexture(new Vector3(0.5, 0.5, 0), normal, new Vector2(1, 0)),
        ];
    }
    static createSpinnerVertices() {
        const vertices = new Array(CONFIG.spinnerSegmentCount * 2);
        const arc = Math.PI * 2 - CONFIG.spinnerGapRadians, start = CONFIG.spinnerGapRadians * 0.5;
        for (let index = 0; index < CONFIG.spinnerSegmentCount; index += 1) {
            const amount = index / CONFIG.spinnerSegmentCount;
            const next = (index + 1) / CONFIG.spinnerSegmentCount;
            const color = LoadingScreenRenderer.color(amount);
            const nextColor = LoadingScreenRenderer.color(next);
            vertices[index * 2] = new VertexPositionColor(new Vector3(Math.cos(start + arc * amount), Math.sin(start + arc * amount), 0), color);
            vertices[index * 2 + 1] = new VertexPositionColor(new Vector3(Math.cos(start + arc * next), Math.sin(start + arc * next), 0), nextColor);
        }
        return vertices;
    }
    static color(amount) {
        const a = CONFIG.spinnerTailColor, b = CONFIG.spinnerHeadColor;
        return new Color(a.r + (b.r - a.r) * amount, a.g + (b.g - a.g) * amount, a.b + (b.b - a.b) * amount, a.a + (b.a - a.a) * amount);
    }
    throwIfDisposed() { if (this.disposed)
        throw new Error("LoadingScreenRenderer is disposed."); }
}
