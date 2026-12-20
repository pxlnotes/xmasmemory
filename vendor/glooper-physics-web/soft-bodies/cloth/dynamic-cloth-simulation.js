import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
import { ClothCollisionWorld } from "./cloth-collision-world.js";
import { ClothSolver } from "./cloth-solver.js";
import { ClothWindConfig } from "./cloth-wind-config.js";
export class DynamicClothSimulation {
    cloths;
    wind;
    collisionWorld;
    registeredClothCount = 0;
    simulationSeconds = 0;
    worldGravity;
    constructor(gravity, wind = new ClothWindConfig(), collisionWorld = new ClothCollisionWorld(), maximumCloths = 16) {
        if (!gravity.isFinite || !Number.isInteger(maximumCloths) || maximumCloths <= 0) {
            throw new RangeError("Dynamic cloth simulation config is invalid.");
        }
        wind.validate();
        this.worldGravity = gravity;
        this.wind = wind.clone();
        this.collisionWorld = collisionWorld;
        this.cloths = new Array(maximumCloths).fill(null);
    }
    get clothCount() { return this.registeredClothCount; }
    get capacity() { return this.cloths.length; }
    get elapsedSimulationSeconds() { return this.simulationSeconds; }
    get gravity() { return this.worldGravity; }
    set gravity(value) {
        if (!value.isFinite)
            throw new RangeError("gravity must be finite.");
        this.worldGravity = value;
    }
    addCloth(cloth) {
        if (this.registeredClothCount >= this.cloths.length)
            throw new Error("Cloth capacity reached.");
        for (let index = 0; index < this.registeredClothCount; index += 1) {
            if (this.cloths[index] === cloth)
                throw new Error("Cloth is already registered.");
        }
        this.cloths[this.registeredClothCount] = cloth;
        this.registeredClothCount += 1;
    }
    removeCloth(cloth) {
        for (let index = 0; index < this.registeredClothCount; index += 1) {
            if (this.cloths[index] !== cloth)
                continue;
            const lastIndex = this.registeredClothCount - 1;
            this.cloths[index] = this.cloths[lastIndex] ?? null;
            this.cloths[lastIndex] = null;
            this.registeredClothCount -= 1;
            return true;
        }
        return false;
    }
    getClothAt(index) {
        const cloth = this.cloths[index];
        if (index < 0 || index >= this.registeredClothCount || cloth === null || cloth === undefined) {
            throw new RangeError("Cloth index is invalid.");
        }
        return cloth;
    }
    step(deltaSeconds) {
        PhysicsValidation.requirePositive(deltaSeconds, "deltaSeconds");
        this.wind.validate();
        const solverTime = this.simulationSeconds % 4096;
        for (let index = 0; index < this.registeredClothCount; index += 1) {
            ClothSolver.step(this.getClothAt(index), this.worldGravity, this.wind, this.collisionWorld, solverTime, deltaSeconds);
        }
        this.simulationSeconds += deltaSeconds;
    }
    reset() {
        for (let index = 0; index < this.registeredClothCount; index += 1) {
            this.getClothAt(index).reset();
        }
        this.simulationSeconds = 0;
    }
}
