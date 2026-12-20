import { PhysicsValidation } from "../../core/physics-validation.js";
import { ClothPlaneCollider } from "./cloth-plane-collider.js";
import { ClothSphereCollider } from "./cloth-sphere-collider.js";
export class ClothCollisionWorld {
    planes;
    spheres;
    registeredPlaneCount = 0;
    registeredSphereCount = 0;
    constructor(maximumPlanes = 8, maximumSpheres = 16) {
        if (!Number.isInteger(maximumPlanes) || maximumPlanes < 0) {
            throw new RangeError("maximumPlanes is invalid.");
        }
        if (!Number.isInteger(maximumSpheres) || maximumSpheres < 0) {
            throw new RangeError("maximumSpheres is invalid.");
        }
        this.planes = new Array(maximumPlanes);
        this.spheres = new Array(maximumSpheres);
    }
    get planeCount() { return this.registeredPlaneCount; }
    get sphereCount() { return this.registeredSphereCount; }
    addPlane(collider) {
        validatePlane(collider);
        if (this.registeredPlaneCount >= this.planes.length) {
            throw new Error("Cloth plane collider capacity was reached.");
        }
        const index = this.registeredPlaneCount;
        this.registeredPlaneCount += 1;
        this.planes[index] = collider;
        return index;
    }
    addSphere(collider) {
        validateSphere(collider);
        if (this.registeredSphereCount >= this.spheres.length) {
            throw new Error("Cloth sphere collider capacity was reached.");
        }
        const index = this.registeredSphereCount;
        this.registeredSphereCount += 1;
        this.spheres[index] = collider;
        return index;
    }
    getPlaneAt(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.registeredPlaneCount) {
            throw new RangeError("index is invalid.");
        }
        const collider = this.planes[index];
        if (collider === undefined)
            throw new Error("Plane storage is inconsistent.");
        return collider;
    }
    getSphereAt(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.registeredSphereCount) {
            throw new RangeError("index is invalid.");
        }
        const collider = this.spheres[index];
        if (collider === undefined)
            throw new Error("Sphere storage is inconsistent.");
        return collider;
    }
    setPlane(index, collider) {
        this.getPlaneAt(index);
        validatePlane(collider);
        this.planes[index] = collider;
    }
    setSphere(index, collider) {
        this.getSphereAt(index);
        validateSphere(collider);
        this.spheres[index] = collider;
    }
    clear() {
        this.registeredPlaneCount = 0;
        this.registeredSphereCount = 0;
    }
}
function validatePlane(collider) {
    if (!collider.normal.isFinite || collider.normal.lengthSquared() <= 0.0000001 ||
        !PhysicsValidation.isFinite(collider.distanceFromOrigin)) {
        throw new RangeError("collider is invalid.");
    }
}
function validateSphere(collider) {
    if (!collider.center.isFinite || !PhysicsValidation.isFinite(collider.radius) ||
        collider.radius <= 0) {
        throw new RangeError("collider is invalid.");
    }
}
