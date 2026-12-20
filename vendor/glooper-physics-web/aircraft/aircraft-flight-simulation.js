import { AircraftFlightModel, AircraftRequiredFeatures, AircraftPhysicsConfig } from "./aircraft-physics-config.js";
import { AircraftGroundSimulation } from "./aircraft-ground-simulation.js";
import { AircraftAerodynamicsSolver } from "./aircraft-aerodynamics-solver.js";
export class AircraftFlightSimulation {
    ground;
    aerodynamics;
    constructor(bodyId, physics, geometry, spawn) {
        if (!AircraftFlightSimulation.supports(physics))
            throw new Error("This aircraft requires a special flight model; ground preview remains available.");
        this.ground = new AircraftGroundSimulation(bodyId, physics, geometry, spawn);
        this.aerodynamics = new AircraftAerodynamicsSolver(physics, geometry);
    }
    static supports(physics) {
        return physics !== null && physics.aerodynamics.model === AircraftFlightModel.fixedWing &&
            (physics.requiredFeatures & (AircraftRequiredFeatures.waterContact | AircraftRequiredFeatures.thrustVectoring | AircraftRequiredFeatures.remoteControl)) === 0;
    }
    get undercarriage() { return this.ground; }
    get body() { return this.ground.body; }
    get geometry() { return this.ground.geometry; }
    get wheelSpinRadians() { return this.ground.wheelSpinRadians; }
    get wheelVerticalOffsets() { return this.ground.wheelVerticalOffsets; }
    get steeringAngle() { return this.ground.steeringAngle; }
    get supportedWheels() { return this.ground.supportedWheels; }
    get isAirborne() { return this.ground.supportedWheels === 0 && this.ground.staticContacts === 0; }
    get liftAcceleration() { return this.aerodynamics.liftAcceleration; }
    reset() { this.ground.reset(); this.aerodynamics.reset(); }
    step(world, staticWorld, input, deltaSeconds) {
        this.ground.step(world, staticWorld, input, deltaSeconds, this.aerodynamics);
    }
}
