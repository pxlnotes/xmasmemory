import { HelicopterGroundSimulation } from "./helicopter-ground-simulation.js";
import { HelicopterFlightForceSolver } from "./helicopter-flight-force-solver.js";
export class HelicopterFlightSimulation {
    forces;
    undercarriage;
    constructor(bodyId, physics, geometry, spawn) {
        if (physics == null)
            throw new TypeError("physics is required.");
        this.forces = new HelicopterFlightForceSolver(physics);
        this.undercarriage = new HelicopterGroundSimulation(bodyId, physics, geometry, spawn);
    }
    get body() { return this.undercarriage.body; }
    get rotorFraction() { return this.forces.rotorFraction; }
    get rotorReady() { return this.forces.rotorReady; }
    get liftActive() { return this.forces.liftActive; }
    get isAirborne() { return this.undercarriage.supportedContacts === 0 && this.undercarriage.staticContacts === 0; }
    reset() { this.undercarriage.reset(); this.forces.reset(); }
    step(world, staticWorld, input, dt) {
        this.undercarriage.step(world, staticWorld, dt, input.wheelBrake, this.forces, input);
    }
}
