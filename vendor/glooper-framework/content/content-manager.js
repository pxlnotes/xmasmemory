import { Texture2D } from "../graphics/texture2d.js";
import { TextureDimensions } from "../graphics/texture-dimensions.js";
import { CONTENT_MANAGER_CONFIG } from "./content-manager-config.js";
import { ModelLoader } from "./model-loader.js";
import { SkinnedModelLoader } from "./skinned-model-loader.js";
import { Model } from "../graphics/model.js";
import { SkinnedModel } from "../graphics/skinned-model.js";
import { ModelLoadOptions } from "./model-load-options.js";
import { TextureColorSpace } from "../graphics/texture-color-space.js";
import { SpriteFont } from "../graphics/sprite-font.js";
import { SpriteFontLoader } from "./sprite-font-loader.js";
export class ContentManager {
    loaders = new Map();
    loaderObjects = new Map();
    loadedAssets = new Map();
    loadOrder = [];
    disposed = false;
    generation = 0;
    textureDimensions = new Map();
    graphicsDeviceValue;
    contentReaderValue;
    rootDirectory = CONTENT_MANAGER_CONFIG.defaultRootDirectory;
    constructor() {
        this.registerLoader(Model, new ModelLoader());
        this.registerLoader(SkinnedModel, new SkinnedModelLoader());
        this.registerLoader(SpriteFont, new SpriteFontLoader());
    }
    get graphicsDevice() {
        this.throwIfDisposed();
        if (this.graphicsDeviceValue === undefined) {
            throw new Error("ContentManager has no GraphicsDevice.");
        }
        return this.graphicsDeviceValue;
    }
    setGraphicsDevice(graphicsDevice) {
        this.throwIfDisposed();
        if (graphicsDevice === undefined || graphicsDevice === null)
            throw new TypeError("graphicsDevice cannot be null.");
        this.graphicsDeviceValue = graphicsDevice;
    }
    /** @internal Browser platform injection corresponding to native platform loader registration. */
    setContentReader(contentReader) {
        this.throwIfDisposed();
        if (contentReader === undefined || contentReader === null)
            throw new TypeError("contentReader cannot be null.");
        this.contentReaderValue = contentReader;
    }
    readText(assetUrl) {
        this.throwIfDisposed();
        if (this.contentReaderValue === undefined) {
            throw new Error("The active platform did not configure a ContentReader.");
        }
        return this.contentReaderValue.readText(assetUrl);
    }
    readBinary(assetUrl) {
        this.throwIfDisposed();
        if (this.contentReaderValue === undefined) {
            throw new Error("The active platform did not configure a ContentReader.");
        }
        return this.contentReaderValue.readBinary(assetUrl);
    }
    /** Browser equivalent of the native File.Exists content probe. */
    assetExists(assetName) {
        this.throwIfDisposed();
        if (this.contentReaderValue === undefined) {
            throw new Error("The active platform did not configure a ContentReader.");
        }
        return this.contentReaderValue.exists(this.resolveAssetUrl(assetName));
    }
    listFiles(rootUrl) {
        this.throwIfDisposed();
        if (this.contentReaderValue?.listFiles === undefined) {
            throw new Error("The active platform cannot enumerate Content files.");
        }
        return this.contentReaderValue.listFiles(rootUrl);
    }
    registerLoader(contentType, loader) {
        this.throwIfDisposed();
        if (contentType === undefined || contentType === null)
            throw new TypeError("contentType cannot be null.");
        if (loader === undefined || loader === null)
            throw new TypeError("loader cannot be null.");
        if (this.loaders.has(contentType)) {
            throw new Error("A content loader is already registered for this type.");
        }
        this.loaders.set(contentType, (content, assetName) => loader.load(content, assetName));
        this.loaderObjects.set(contentType, loader);
    }
    async load(contentType, assetName) {
        return this.loadCached(contentType, assetName, CONTENT_MANAGER_CONFIG.originalTextureMaximumDimension, async () => {
            const loader = this.loaders.get(contentType);
            if (loader === undefined) {
                throw new Error("No content loader is registered for this type.");
            }
            const result = await loader(this, assetName);
            if ((typeof result !== "object" && typeof result !== "function") || result === null ||
                !Object.prototype.isPrototypeOf.call(contentType.prototype, result)) {
                throw new Error("The content loader returned an invalid content type.");
            }
            return result;
        });
    }
    async getTextureDimensions(assetName) {
        this.throwIfDisposed();
        const key = this.normalizeAssetName(assetName);
        const cached = this.textureDimensions.get(key);
        if (cached !== undefined)
            return cached;
        const loader = this.loaderObjects.get(Texture2D);
        const textureLoader = (loader ?? {});
        if (typeof textureLoader.getDimensions !== "function") {
            throw new Error("The active texture loader cannot query dimensions.");
        }
        const generation = this.generation;
        const getDimensions = textureLoader.getDimensions.bind(textureLoader);
        const pending = Promise.resolve().then(() => getDimensions(this, assetName)).then(dimensions => {
            if (this.disposed || generation !== this.generation)
                throw new Error("Content was unloaded during the dimension query.");
            if (!(dimensions instanceof TextureDimensions))
                throw new Error("The texture loader returned invalid texture dimensions.");
            return dimensions;
        }).catch(error => {
            if (this.textureDimensions.get(key) === pending)
                this.textureDimensions.delete(key);
            throw error;
        });
        this.textureDimensions.set(key, pending);
        return pending;
    }
    loadModel(assetName, options = new ModelLoadOptions()) {
        this.throwIfDisposed();
        const flags = `model:${options.generateTangents}:${options.loadMaterialTextures}`;
        const key = options.layout === undefined ? flags : flags + ":" + JSON.stringify(options.layout);
        return this.loadCached(Model, assetName, key, async () => {
            const loader = (this.loaderObjects.get(Model) ?? {});
            if (typeof loader.loadWithOptions !== "function")
                throw new Error("The model loader does not support load options.");
            const model = await loader.loadWithOptions(this, assetName, options);
            if (!(model instanceof Model))
                throw new Error("The model loader returned an invalid content type.");
            return model;
        });
    }
    async loadTexture2D(assetName, options) {
        this.throwIfDisposed();
        this.normalizeAssetName(assetName);
        if (options === undefined || options === null)
            throw new TypeError("options cannot be null.");
        if (!Number.isInteger(options.maximumDimension) || options.maximumDimension <= 0) {
            throw new RangeError("Texture load options must specify a positive maximum dimension.");
        }
        return this.loadCached(Texture2D, assetName, options.colorSpace === TextureColorSpace.legacy ? options.maximumDimension :
            `texture:${options.maximumDimension}:${options.colorSpace}:${options.generateMipmaps}`, async () => {
            const loader = this.loaderObjects.get(Texture2D);
            const textureLoader = (loader ?? {});
            const load = options.colorSpace === TextureColorSpace.legacy ?
                textureLoader.loadWithOptions : textureLoader.loadWithColorSpaceOptions;
            if (typeof load !== "function") {
                throw new Error("The active texture loader cannot resize textures.");
            }
            const texture = await load.call(textureLoader, this, assetName, options);
            if (!(texture instanceof Texture2D))
                throw new Error("The texture loader returned an invalid content type.");
            return texture;
        });
    }
    resolveAssetUrl(assetName, extension = "") {
        this.throwIfDisposed();
        const normalizedAssetName = this.normalizeAssetName(assetName);
        const normalizedRoot = this.rootDirectory.replace(/^\/+|\/+$/g, "");
        return `./${normalizedRoot}/${normalizedAssetName}${extension}`;
    }
    resolveAssetUrlCandidates(assetName, extensions) {
        const direct = this.resolveAssetUrl(assetName);
        if (/\.[^/]+$/.test(assetName)) {
            return [direct];
        }
        const result = new Array(extensions.length);
        for (let index = 0; index < extensions.length; index += 1) {
            result[index] = this.resolveAssetUrl(assetName, extensions[index] ?? "");
        }
        return result;
    }
    unload() {
        if (this.disposed)
            return;
        this.generation += 1;
        this.loadedAssets.clear();
        this.textureDimensions.clear();
        const disposedAssets = new Set();
        const errors = [];
        for (let index = this.loadOrder.length - 1; index >= 0; index -= 1) {
            const asset = this.loadOrder[index]?.asset;
            if (this.isDisposable(asset) && !disposedAssets.has(asset)) {
                disposedAssets.add(asset);
                try {
                    asset.dispose();
                }
                catch (error) {
                    errors.push(error);
                }
            }
        }
        this.loadOrder.length = 0;
        this.loadedAssets.clear();
        if (errors.length > 0)
            throw new AggregateError(errors, "Content unload failed.");
    }
    dispose() {
        if (this.disposed)
            return;
        try {
            this.unload();
        }
        finally {
            this.disposed = true;
        }
    }
    async loadCached(contentType, assetName, optionsKey, factory) {
        this.throwIfDisposed();
        const normalized = this.normalizeAssetName(assetName);
        const key = `${normalized}\u0000${optionsKey}`;
        let typeCache = this.loadedAssets.get(contentType);
        const cached = typeCache?.get(key);
        if (cached !== undefined) {
            return cached;
        }
        typeCache ??= new Map();
        const generation = this.generation;
        const pending = Promise.resolve().then(factory).then(asset => {
            if (this.disposed || generation !== this.generation) {
                if (this.isDisposable(asset))
                    asset.dispose();
                throw new Error("Content was unloaded during loading.");
            }
            this.loadOrder.push({ asset });
            return asset;
        }).catch(error => {
            if (typeCache.get(key) === pending)
                typeCache.delete(key);
            throw error;
        });
        typeCache.set(key, pending);
        this.loadedAssets.set(contentType, typeCache);
        return pending;
    }
    normalizeAssetName(assetName) {
        if (typeof assetName !== "string")
            throw new TypeError("assetName cannot be null.");
        const normalized = assetName.trim().replaceAll("\\", "/");
        if (normalized.length === 0) {
            throw new Error("Asset name cannot be empty.");
        }
        const segments = normalized.split("/");
        for (let index = 0; index < segments.length; index += 1) {
            if (segments[index] === "..") {
                throw new Error("Asset name must remain inside the Content root.");
            }
        }
        if (normalized.startsWith("/")) {
            throw new Error("Asset name must remain inside the Content root.");
        }
        return normalized;
    }
    isDisposable(value) {
        if (typeof value !== "object" || value === null)
            return false;
        return typeof value.dispose === "function";
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("ContentManager has been disposed.");
    }
}
