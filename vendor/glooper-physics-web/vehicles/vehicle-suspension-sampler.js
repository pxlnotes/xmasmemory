import { StaticTriangleCollisionWorld } from "../collision/static-triangle-collision-world.js";
import { PhysicsTransform } from "../core/physics-transform.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { VehicleGeometryConfig } from "./vehicle-geometry-config.js";
export class VehicleSuspensionSample {
    lineStart;
    lineEnd;
    hasContact;
    contactPoint;
    contactNormal;
    surfaceId;
    rawLineFraction;
    compression;
    constructor(lineStart, lineEnd, hasContact, contactPoint, contactNormal, surfaceId, rawLineFraction, compression) {
        this.lineStart = lineStart;
        this.lineEnd = lineEnd;
        this.hasContact = hasContact;
        this.contactPoint = contactPoint;
        this.contactNormal = contactNormal;
        this.surfaceId = surfaceId;
        this.rawLineFraction = rawLineFraction;
        this.compression = compression;
    }
    get hasCurrentSupport() { return this.hasContact && this.compression < 1; }
}
export class VehicleSuspensionSampler {
    static lengthEpsilon = 0.000001;
    constructor() { }
    static sample(world, transform, geometry, wheelIndex) {
        if (world === null || world === undefined)
            throw new TypeError("world is required.");
        if (geometry === null || geometry === undefined)
            throw new TypeError("geometry is required.");
        if (!Number.isInteger(wheelIndex) || wheelIndex < 0 || wheelIndex >= geometry.wheels.length) {
            throw new RangeError("wheelIndex is invalid.");
        }
        const wheel = geometry.wheels[wheelIndex];
        if (wheel === undefined || wheel === null)
            throw new TypeError("wheel is required.");
        const start = transform.transformPoint(wheel.suspensionStart);
        const end = transform.transformPoint(wheel.suspensionEnd);
        const line = PhysicsVector3.subtract(end, start);
        const lineLength = line.length();
        if (!PhysicsValidation.isFinite(lineLength) || lineLength <= VehicleSuspensionSampler.lengthEpsilon) {
            throw new Error(`Suspension line ${wheel.index} has an invalid world-space length.`);
        }
        const fallbackNormal = VehicleSuspensionSampler.normalizeOrFallback(transform.basis.transformDirection(geometry.localUpAxis), PhysicsVector3.unitZ);
        const hit = world.raycast(start, PhysicsVector3.divide(line, lineLength), lineLength);
        if (hit === null)
            return new VehicleSuspensionSample(start, end, false, end, fallbackNormal, 0, 1, 1);
        const rawLineFraction = hit.distance / lineLength;
        const springFraction = wheel.suspensionSpringLength / wheel.suspensionLineLength;
        if (!PhysicsValidation.isFinite(springFraction) || springFraction <= VehicleSuspensionSampler.lengthEpsilon) {
            throw new Error(`Suspension line ${wheel.index} has an invalid spring fraction.`);
        }
        const springTension = 1 - springFraction;
        const compression = (rawLineFraction - springTension) / springFraction;
        return new VehicleSuspensionSample(start, end, true, hit.point, VehicleSuspensionSampler.normalizeOrFallback(hit.normal, fallbackNormal), hit.surfaceId, rawLineFraction, compression);
    }
    static normalizeOrFallback(value, fallback) {
        return value.lengthSquared() > VehicleSuspensionSampler.lengthEpsilon * VehicleSuspensionSampler.lengthEpsilon
            ? PhysicsVector3.normalize(value) : fallback;
    }
}
