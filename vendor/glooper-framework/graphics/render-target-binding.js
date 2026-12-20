import { RenderTarget2D } from "./render-target2d.js";
import { RenderTargetCube } from "./render-target-cube.js";
import { CubeMapFace } from "./cube-map-face.js";
import { validateCubeFace, validateMipLevel } from "./texture-data-validation.js";
/** Immutable borrowed target reference, never an owner of its attachment. */
export class RenderTargetBinding {
    renderTarget;
    cubeTarget;
    cubeMapFace;
    mipLevel;
    constructor(target, face, mipLevel = 0) {
        if (target instanceof RenderTarget2D) {
            if (face !== undefined || mipLevel !== 0)
                throw new Error("2D targets cannot select cube faces or mips.");
            this.renderTarget = target;
            this.cubeTarget = undefined;
            this.cubeMapFace = CubeMapFace.positiveX;
            this.mipLevel = 0;
        }
        else if (target instanceof RenderTargetCube) {
            if (face === undefined)
                throw new TypeError("Cube face is required.");
            validateCubeFace(face);
            validateMipLevel(mipLevel, target.levelCount);
            this.renderTarget = undefined;
            this.cubeTarget = target;
            this.cubeMapFace = face;
            this.mipLevel = mipLevel;
        }
        else
            throw new TypeError("A render target is required.");
        Object.freeze(this);
    }
}
