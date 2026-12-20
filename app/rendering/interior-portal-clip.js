import { Vector3, Vector4 } from "@glooper/framework";
import { INTERIOR_PORTAL_CONFIG } from "../scene/interior/interior-portal-config.js";
import { SHADER_CONFIG as CONFIG } from "./shader-config.js";
/** Canonical opening clipping, shared by geometry, forward and capture passes. */
export class InteriorPortalClip {
    mode = 0;
    door = 0;
    eye = Vector3.zero;
    plane = new Vector4(0);
    opening = new Vector4(0);
    apply(shader) {
        shader.setInt(CONFIG.portalClipMode, this.mode);
        if (this.mode === 0)
            return;
        const center = INTERIOR_PORTAL_CONFIG.centers[this.door], normal = INTERIOR_PORTAL_CONFIG.outward[this.door];
        if (center === undefined || normal === undefined)
            throw new RangeError("Unknown portal door.");
        this.plane.x = normal.x;
        this.plane.y = normal.y;
        this.plane.z = normal.z;
        this.plane.w = -Vector3.dot(center, normal);
        this.opening.x = center.x;
        this.opening.y = 0;
        this.opening.z = INTERIOR_PORTAL_CONFIG.openingHalfWidth;
        this.opening.w = INTERIOR_PORTAL_CONFIG.openingHeight;
        shader.setVector4(CONFIG.portalPlane, this.plane);
        shader.setVector4(CONFIG.portalOpening, this.opening);
        shader.setVector3(CONFIG.portalEye, this.eye);
    }
}
