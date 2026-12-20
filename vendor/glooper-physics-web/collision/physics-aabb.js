import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
export class PhysicsAabb {
    minimum;
    maximum;
    constructor(minimum, maximum) {
        this.minimum = minimum;
        this.maximum = maximum;
        if (!minimum.isFinite || !maximum.isFinite ||
            minimum.x > maximum.x || minimum.y > maximum.y || minimum.z > maximum.z) {
            throw new RangeError("Physics AABB is invalid.");
        }
    }
    intersects(other, tolerance = 0) {
        PhysicsValidation.requireNonNegative(tolerance, "tolerance");
        return this.maximum.x + tolerance >= other.minimum.x &&
            this.minimum.x - tolerance <= other.maximum.x &&
            this.maximum.y + tolerance >= other.minimum.y &&
            this.minimum.y - tolerance <= other.maximum.y &&
            this.maximum.z + tolerance >= other.minimum.z &&
            this.minimum.z - tolerance <= other.maximum.z;
    }
    expanded(amount) {
        PhysicsValidation.requireNonNegative(amount, "amount");
        const expansion = new PhysicsVector3(amount, amount, amount);
        return new PhysicsAabb(PhysicsVector3.subtract(this.minimum, expansion), PhysicsVector3.add(this.maximum, expansion));
    }
    static fromPoints(first, second) {
        return new PhysicsAabb(new PhysicsVector3(Math.min(first.x, second.x), Math.min(first.y, second.y), Math.min(first.z, second.z)), new PhysicsVector3(Math.max(first.x, second.x), Math.max(first.y, second.y), Math.max(first.z, second.z)));
    }
    static fromTriangle(triangle) {
        return new PhysicsAabb(new PhysicsVector3(Math.min(triangle.a.x, triangle.b.x, triangle.c.x), Math.min(triangle.a.y, triangle.b.y, triangle.c.y), Math.min(triangle.a.z, triangle.b.z, triangle.c.z)), new PhysicsVector3(Math.max(triangle.a.x, triangle.b.x, triangle.c.x), Math.max(triangle.a.y, triangle.b.y, triangle.c.y), Math.max(triangle.a.z, triangle.b.z, triangle.c.z)));
    }
    static fromSphere(sphere) {
        const radius = new PhysicsVector3(sphere.radius, sphere.radius, sphere.radius);
        return new PhysicsAabb(PhysicsVector3.subtract(sphere.center, radius), PhysicsVector3.add(sphere.center, radius));
    }
}
