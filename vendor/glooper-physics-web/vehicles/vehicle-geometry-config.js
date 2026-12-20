import { PhysicsBoxConfig, PhysicsSphereConfig, PhysicsTriangleConfig, } from "../collision/physics-collision-geometry.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
export var VehicleWheelPosition;
(function (VehicleWheelPosition) {
    VehicleWheelPosition[VehicleWheelPosition["frontLeft"] = 0] = "frontLeft";
    VehicleWheelPosition[VehicleWheelPosition["rearLeft"] = 1] = "rearLeft";
    VehicleWheelPosition[VehicleWheelPosition["frontRight"] = 2] = "frontRight";
    VehicleWheelPosition[VehicleWheelPosition["rearRight"] = 3] = "rearRight";
    VehicleWheelPosition[VehicleWheelPosition["auxiliary"] = 4] = "auxiliary";
})(VehicleWheelPosition || (VehicleWheelPosition = {}));
export class VehicleWheelConfig {
    index = 0;
    name = "";
    position = VehicleWheelPosition.frontLeft;
    localCenter = PhysicsVector3.zero;
    suspensionStart = PhysicsVector3.zero;
    suspensionEnd = PhysicsVector3.zero;
    suspensionLineLength = 1;
    suspensionSpringLength = 1;
    radius = Math.fround(0.35);
    restPosition = 1;
    isDriven = false;
    isSteered = false;
    usesHandbrake = false;
    validate() {
        if (!Number.isInteger(this.index) || this.index < 0) {
            throw new RangeError("index is invalid.");
        }
        if (!Number.isInteger(this.position) || this.position < 0 || this.position > 4) {
            throw new RangeError("position is invalid.");
        }
        if (!this.localCenter.isFinite)
            throw new RangeError("localCenter is invalid.");
        if (!this.suspensionStart.isFinite)
            throw new RangeError("suspensionStart is invalid.");
        if (!this.suspensionEnd.isFinite)
            throw new RangeError("suspensionEnd is invalid.");
        PhysicsValidation.requirePositive(this.radius, "radius");
        PhysicsValidation.requireUnit(this.restPosition, "restPosition");
        if (PhysicsVector3.subtract(this.suspensionEnd, this.suspensionStart).lengthSquared() <= 0.0000001) {
            throw new RangeError("Suspension line must have a non-zero length.");
        }
        PhysicsValidation.requirePositive(this.suspensionLineLength, "suspensionLineLength");
        PhysicsValidation.requirePositive(this.suspensionSpringLength, "suspensionSpringLength");
        if (this.suspensionSpringLength > this.suspensionLineLength + 0.0001) {
            throw new RangeError("Suspension spring length cannot exceed the full probe length.");
        }
    }
}
export class VehicleGeometryConfig {
    name = "";
    boundsCenter = PhysicsVector3.zero;
    boundsHalfExtents = PhysicsVector3.one;
    boundsRadius = 1;
    centerOfMass = PhysicsVector3.zero;
    localRightAxis = PhysicsVector3.unitX;
    localForwardAxis = PhysicsVector3.unitY;
    localUpAxis = PhysicsVector3.unitZ;
    wheels = [];
    collisionSpheres = [];
    collisionBoxes = [];
    collisionTriangles = [];
    useBodyBoxForStaticTriangleCollision = false;
    validate() {
        if (!this.boundsCenter.isFinite)
            throw new RangeError("boundsCenter is invalid.");
        if (!this.boundsHalfExtents.isFinite || this.boundsHalfExtents.x <= 0 ||
            this.boundsHalfExtents.y <= 0 || this.boundsHalfExtents.z <= 0) {
            throw new RangeError("boundsHalfExtents is invalid.");
        }
        PhysicsValidation.requirePositive(this.boundsRadius, "boundsRadius");
        if (!this.centerOfMass.isFinite)
            throw new RangeError("centerOfMass is invalid.");
        this.validateAxes();
        if (!Array.isArray(this.wheels))
            throw new TypeError("wheels is required.");
        if (!Array.isArray(this.collisionSpheres))
            throw new TypeError("collisionSpheres is required.");
        if (!Array.isArray(this.collisionBoxes))
            throw new TypeError("collisionBoxes is required.");
        if (!Array.isArray(this.collisionTriangles))
            throw new TypeError("collisionTriangles is required.");
        for (let index = 0; index < this.wheels.length; index += 1) {
            const wheel = this.wheels[index];
            if (wheel === undefined || wheel === null)
                throw new TypeError("Wheel entries cannot be null.");
            wheel.validate();
            for (let previous = 0; previous < index; previous += 1) {
                if (this.wheels[previous]?.index === wheel.index) {
                    throw new RangeError("Wheel indices must be unique.");
                }
            }
        }
        for (let index = 0; index < this.collisionSpheres.length; index += 1) {
            const sphere = this.collisionSpheres[index];
            if (sphere === undefined || sphere === null)
                throw new TypeError("Collision sphere entries cannot be null.");
            sphere.validate();
        }
        for (let index = 0; index < this.collisionBoxes.length; index += 1) {
            const box = this.collisionBoxes[index];
            if (box === undefined || box === null)
                throw new TypeError("Collision box entries cannot be null.");
            box.validate();
        }
        for (let index = 0; index < this.collisionTriangles.length; index += 1) {
            const triangle = this.collisionTriangles[index];
            if (triangle === undefined || triangle === null)
                throw new TypeError("Collision triangle entries cannot be null.");
            triangle.validate();
        }
    }
    validateAxes() {
        VehicleGeometryConfig.validateAxis(this.localRightAxis, "localRightAxis");
        VehicleGeometryConfig.validateAxis(this.localForwardAxis, "localForwardAxis");
        VehicleGeometryConfig.validateAxis(this.localUpAxis, "localUpAxis");
        const right = PhysicsVector3.normalize(this.localRightAxis);
        const forward = PhysicsVector3.normalize(this.localForwardAxis);
        const up = PhysicsVector3.normalize(this.localUpAxis);
        const orthogonalTolerance = 0.01;
        if (Math.abs(PhysicsVector3.dot(right, forward)) > orthogonalTolerance ||
            Math.abs(PhysicsVector3.dot(right, up)) > orthogonalTolerance ||
            Math.abs(PhysicsVector3.dot(forward, up)) > orthogonalTolerance) {
            throw new RangeError("Vehicle local axes must be orthogonal.");
        }
    }
    static validateAxis(axis, name) {
        if (!axis.isFinite || axis.lengthSquared() <= 0.0000001)
            throw new RangeError(`${name} is invalid.`);
    }
}
