import { SurfaceFormat, Vector4 } from "@glooper/framework";
export const G_BUFFER_CONFIG = Object.freeze({
    count: 6, clearDepth: 1,
    formats: Object.freeze([SurfaceFormat.color, SurfaceFormat.color, SurfaceFormat.vector4, SurfaceFormat.halfVector4, SurfaceFormat.single, SurfaceFormat.halfVector4]),
    clearColors: Object.freeze([new Vector4(0), new Vector4(.5, .5, 1, 1), new Vector4(0, 0, 0, -2), new Vector4(0, 0, 0, 1), new Vector4(1, 0, 0, 0), new Vector4(0)]),
});
