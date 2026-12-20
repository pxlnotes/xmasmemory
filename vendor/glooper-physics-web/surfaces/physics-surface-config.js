import { PhysicsValidation } from "../core/physics-validation.js";
export var PhysicsSurfaceCategory;
(function (PhysicsSurfaceCategory) {
    PhysicsSurfaceCategory[PhysicsSurfaceCategory["default"] = 0] = "default";
    PhysicsSurfaceCategory[PhysicsSurfaceCategory["road"] = 1] = "road";
    PhysicsSurfaceCategory[PhysicsSurfaceCategory["loose"] = 2] = "loose";
    PhysicsSurfaceCategory[PhysicsSurfaceCategory["sand"] = 3] = "sand";
    PhysicsSurfaceCategory[PhysicsSurfaceCategory["wet"] = 4] = "wet";
    PhysicsSurfaceCategory[PhysicsSurfaceCategory["grass"] = 5] = "grass";
    PhysicsSurfaceCategory[PhysicsSurfaceCategory["mud"] = 6] = "mud";
    PhysicsSurfaceCategory[PhysicsSurfaceCategory["ice"] = 7] = "ice";
})(PhysicsSurfaceCategory || (PhysicsSurfaceCategory = {}));
export class PhysicsSurfaceConfig {
    id = 0;
    name = "";
    category = PhysicsSurfaceCategory.default;
    adhesionGroup = 0;
    tyreGrip = 1;
    wetGripMultiplier = 1;
    adhesiveLimit = 1;
    rollingResistance = 0;
    softness = 0;
    roughness = 0;
    restitution = Math.fround(0.05);
    staticFriction = Math.fround(0.8);
    dynamicFriction = Math.fround(0.6);
    validate() {
        if (!Number.isInteger(this.id) || this.id < 0)
            throw new RangeError("id is invalid.");
        if (!Number.isInteger(this.category) ||
            this.category < PhysicsSurfaceCategory.default ||
            this.category > PhysicsSurfaceCategory.ice) {
            throw new RangeError("category is invalid.");
        }
        if (!Number.isInteger(this.adhesionGroup) || this.adhesionGroup < 0) {
            throw new RangeError("adhesionGroup is invalid.");
        }
        PhysicsValidation.requireNonNegative(this.tyreGrip, "tyreGrip");
        PhysicsValidation.requireNonNegative(this.wetGripMultiplier, "wetGripMultiplier");
        PhysicsValidation.requireNonNegative(this.adhesiveLimit, "adhesiveLimit");
        PhysicsValidation.requireNonNegative(this.rollingResistance, "rollingResistance");
        PhysicsValidation.requireUnit(this.softness, "softness");
        PhysicsValidation.requireUnit(this.roughness, "roughness");
        PhysicsValidation.requireNonNegative(this.restitution, "restitution");
        PhysicsValidation.requireNonNegative(this.staticFriction, "staticFriction");
        PhysicsValidation.requireNonNegative(this.dynamicFriction, "dynamicFriction");
    }
}
