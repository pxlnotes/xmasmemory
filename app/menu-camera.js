import { Matrix, Vector3 } from "@glooper/framework";
import { CAMERA_CONFIG } from "./camera-config.js";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "./scene/interior/interior-christmas-config.js";
import { MENU_CONFIG as C } from "./ui/main-menu-config.js";
/** View only. The player's pose and collision state stay at the real spawn. */
export class MenuCamera {
    eye = new Vector3(0, 0, 0);
    view = Matrix.identity;
    projection = Matrix.identity;
    aspect = 0;
    offsetAngle = 0;
    seconds = 0;
    advance(seconds) {
        if (Number.isFinite(seconds))
            this.seconds += Math.max(0, Math.min(seconds, CAMERA_CONFIG.maximumDeltaSeconds));
    }
    frame(width, height) {
        const aspect = width / height;
        if (this.aspect !== aspect) {
            this.aspect = aspect;
            // Leave space beside the tree on narrow canvases, and above its star on wide ones.
            const halfWidth = Math.max(C.minHalfWidth, aspect * C.minHalfHeight);
            this.offsetAngle = Math.atan((2 * C.treeScreenX - 1) * halfWidth);
            this.projection = Matrix.createPerspectiveFieldOfView(2 * Math.atan(halfWidth / aspect), aspect, CAMERA_CONFIG.nearPlane, CAMERA_CONFIG.farPlane);
        }
        const phase = this.seconds * 2 * Math.PI;
        this.eye.x = C.eye.x + C.sway * Math.sin(phase / C.swayPeriod);
        this.eye.y = C.eye.y + C.breath * Math.sin(phase / C.breathPeriod);
        this.eye.z = C.eye.z;
        const dx = TREE.position.x - this.eye.x, dz = this.eye.z - TREE.position.z;
        const yaw = Math.atan2(dx, dz) - this.offsetAngle + C.turn * Math.sin(phase / C.turnPeriod);
        const distance = Math.hypot(dx, dz) * Math.cos(this.offsetAngle);
        const aim = new Vector3(this.eye.x + Math.sin(yaw) * distance, TREE.position.y + TREE.height * .5, this.eye.z - Math.cos(yaw) * distance);
        const up = new Vector3(Math.cos(yaw) * Math.sin(C.roll), Math.cos(C.roll), Math.sin(yaw) * Math.sin(C.roll));
        this.view = Matrix.createLookAt(this.eye, aim, up);
    }
}
