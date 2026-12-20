import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsCollisionShapeKind } from "./physics-collision-geometry.js";
import { PhysicsCollisionMath } from "./physics-collision-math.js";
/** Read-only discrete contact query. Normal points from second toward first.
 * World registration, masks, joints, sleeping and kinematic flags are not consulted.
 */
export class PhysicsCollisionQueries {
    constructor() { }
    static tryGetContact(first, second, tolerance) {
        if (first == null || second == null)
            throw new TypeError("Two bodies are required.");
        if (first === second || first.id === second.id)
            throw new Error("Contact queries require distinct body IDs.");
        PhysicsValidation.requireNonNegative(tolerance, "tolerance");
        const floatTolerance = Math.fround(tolerance);
        PhysicsValidation.requireNonNegative(floatTolerance, "tolerance");
        validateGeometry(first);
        validateGeometry(second);
        return PhysicsCollisionMath.tryBodies(first, second, floatTolerance)?.contact ?? null;
    }
}
function validateGeometry(body) {
    const config = body.config;
    if (config.shapeKind === PhysicsCollisionShapeKind.triangleMesh) {
        throw new Error("Dynamic triangle-mesh queries are unsupported; use StaticTriangleCollisionWorld.");
    }
    if (config.shapeKind !== PhysicsCollisionShapeKind.box && config.shapeKind !== PhysicsCollisionShapeKind.sphere &&
        config.shapeKind !== PhysicsCollisionShapeKind.ellipsoid)
        throw new RangeError("Invalid collision shape kind.");
    body.state.validate();
    if (!config.colliderCenter.isFinite)
        throw new RangeError("Collider center must be finite.");
    if (!Number.isInteger(config.surfaceId) || config.surfaceId < 0 || config.surfaceId > 2147483647) {
        throw new RangeError("Surface ID must be a nonnegative Int32.");
    }
    if (config.shapeKind === PhysicsCollisionShapeKind.sphere) {
        PhysicsValidation.requirePositive(config.colliderRadius, "colliderRadius");
    }
    else {
        const size = config.shapeKind === PhysicsCollisionShapeKind.box ? config.colliderHalfExtents : config.colliderRadii;
        if (!size.isFinite || size.x <= 0 || size.y <= 0 || size.z <= 0) {
            throw new RangeError("Collision dimensions must be finite and positive.");
        }
    }
}
