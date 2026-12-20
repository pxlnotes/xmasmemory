/** Backend-reported, immutable capabilities; absent extensions remain unsupported. */
export class GraphicsCapabilities {
    static unsupported = new GraphicsCapabilities();
    supportsRenderStates = false;
    supportsSamplerStates = false;
    supportsTextureData = false;
    supportsTextureCube = false;
    supportsRenderTargetCube = false;
    supportsMultipleRenderTargets = false;
    supportsRenderTargetClear = false;
    supportsDepthCopy = false;
    supportsShaderParameterArrays = false;
    supportsOcclusionQueries = false;
    maximumRenderTargets = 0;
    maximumVertexTextureSlots = 0;
    maximumFragmentTextureSlots = 0;
    maximumCombinedTextureSlots = 0;
    maximumTexture2DSize = 0;
    maximumCubeMapSize = 0;
    maximumVertexUniformComponents = 0;
    maximumFragmentUniformComponents = 0;
    constructor(values = {}) {
        const keys = Object.keys(this);
        for (let i = 0; i < keys.length; i += 1) {
            const key = keys[i];
            const value = values[key];
            if (value === undefined)
                continue;
            if (typeof this[key] === "boolean") {
                if (typeof value !== "boolean")
                    throw new TypeError(`Invalid capability ${key}.`);
            }
            else if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 2147483647) {
                throw new RangeError(`Invalid capability limit ${key}.`);
            }
            Object.defineProperty(this, key, { value, enumerable: true, configurable: true, writable: true });
        }
        Object.freeze(this);
    }
}
