import { PhysicsValidation } from "../core/physics-validation.js";
import { VehicleDriveLayout } from "./vehicle-physics-config.js";
export var VehicleTransmissionFeatures;
(function (VehicleTransmissionFeatures) {
    VehicleTransmissionFeatures[VehicleTransmissionFeatures["none"] = 0] = "none";
    VehicleTransmissionFeatures[VehicleTransmissionFeatures["strongLowGearBoost"] = 1] = "strongLowGearBoost";
    VehicleTransmissionFeatures[VehicleTransmissionFeatures["moderateLowGearBoost"] = 2] = "moderateLowGearBoost";
})(VehicleTransmissionFeatures || (VehicleTransmissionFeatures = {}));
export var VehicleAccelerationMode;
(function (VehicleAccelerationMode) {
    VehicleAccelerationMode[VehicleAccelerationMode["standard"] = 0] = "standard";
    VehicleAccelerationMode[VehicleAccelerationMode["performance"] = 1] = "performance";
    VehicleAccelerationMode[VehicleAccelerationMode["nitrous"] = 2] = "nitrous";
})(VehicleAccelerationMode || (VehicleAccelerationMode = {}));
export class VehicleTransmissionGearConfig {
    maximumSpeed = 0;
    shiftUpSpeed = 0;
    shiftDownSpeed = 0;
    validate(gearIndex) {
        PhysicsValidation.requireFinite(this.maximumSpeed, "maximumSpeed");
        PhysicsValidation.requireFinite(this.shiftUpSpeed, "shiftUpSpeed");
        PhysicsValidation.requireFinite(this.shiftDownSpeed, "shiftDownSpeed");
        if ((gearIndex === 0 && this.maximumSpeed >= 0) ||
            (gearIndex > 0 && this.maximumSpeed <= 0)) {
            throw new RangeError("Transmission gear direction is invalid.");
        }
    }
}
export class VehicleTransmissionConfig {
    forwardGearCount = 1;
    driveLayout = VehicleDriveLayout.rearWheelDrive;
    features = VehicleTransmissionFeatures.none;
    gearTable = [];
    engineAcceleration = 8;
    engineInertia = 10;
    maximumForwardSpeed = 40;
    maximumReverseSpeed = 10;
    standardLowGearMultiplier = 3;
    strongLowGearMultiplier = 5;
    moderateLowGearMultiplier = 4;
    reverseGearMultiplier = Math.fround(4.5);
    driveScale = Math.fround(0.4);
    performanceAccelerationMultiplier = Math.fround(1.2);
    nitrousAccelerationMultiplier = 2;
    performanceInertiaMultiplier = Math.fround(0.75);
    nitrousInertiaMultiplier = Math.fround(0.5);
    freeEngineAccelerationPerSecond = 5;
    inertiaHistoryFraction = Math.fround(0.85);
    speedFadeRange = Math.fround(2.5);
    validate() {
        if (!Number.isInteger(this.forwardGearCount) || this.forwardGearCount < 1) {
            throw new RangeError("forwardGearCount is invalid.");
        }
        if (!Number.isInteger(this.driveLayout) || this.driveLayout < 0 || this.driveLayout > 2) {
            throw new RangeError("driveLayout is invalid.");
        }
        if (!Array.isArray(this.gearTable) || this.gearTable.length < this.forwardGearCount + 1) {
            throw new RangeError("Transmission gear table is incomplete.");
        }
        for (let index = 0; index <= this.forwardGearCount; index += 1) {
            const gear = this.gearTable[index];
            if (gear === undefined)
                throw new RangeError("Transmission gear entry is missing.");
            gear.validate(index);
        }
        PhysicsValidation.requireNonNegative(this.engineAcceleration, "engineAcceleration");
        PhysicsValidation.requirePositive(this.engineInertia, "engineInertia");
        PhysicsValidation.requirePositive(this.maximumForwardSpeed, "maximumForwardSpeed");
        PhysicsValidation.requirePositive(this.maximumReverseSpeed, "maximumReverseSpeed");
        PhysicsValidation.requireNonNegative(this.standardLowGearMultiplier, "standardLowGearMultiplier");
        PhysicsValidation.requireNonNegative(this.strongLowGearMultiplier, "strongLowGearMultiplier");
        PhysicsValidation.requireNonNegative(this.moderateLowGearMultiplier, "moderateLowGearMultiplier");
        PhysicsValidation.requireNonNegative(this.reverseGearMultiplier, "reverseGearMultiplier");
        PhysicsValidation.requireNonNegative(this.driveScale, "driveScale");
        PhysicsValidation.requireNonNegative(this.performanceAccelerationMultiplier, "performanceAccelerationMultiplier");
        PhysicsValidation.requireNonNegative(this.nitrousAccelerationMultiplier, "nitrousAccelerationMultiplier");
        PhysicsValidation.requireNonNegative(this.performanceInertiaMultiplier, "performanceInertiaMultiplier");
        PhysicsValidation.requireNonNegative(this.nitrousInertiaMultiplier, "nitrousInertiaMultiplier");
        PhysicsValidation.requireNonNegative(this.freeEngineAccelerationPerSecond, "freeEngineAccelerationPerSecond");
        PhysicsValidation.requireUnit(this.inertiaHistoryFraction, "inertiaHistoryFraction");
        PhysicsValidation.requirePositive(this.speedFadeRange, "speedFadeRange");
    }
}
export class VehicleTransmissionState {
    static initialGear = 1;
    currentGear = VehicleTransmissionState.initialGear;
    gearChangeCount = 0;
    inertiaVelocityRatio = 0;
    inertiaSmoothing = 0;
    forwardSpeed = 0;
    driveVelocityChange = 0;
    drivenWheelsOnGround = 0;
    effectiveAccelerationMode = VehicleAccelerationMode.standard;
    copyFrom(source) {
        if (source === null || source === undefined)
            throw new TypeError("source is required.");
        this.currentGear = source.currentGear;
        this.gearChangeCount = source.gearChangeCount;
        this.inertiaVelocityRatio = source.inertiaVelocityRatio;
        this.inertiaSmoothing = source.inertiaSmoothing;
        this.forwardSpeed = source.forwardSpeed;
        this.driveVelocityChange = source.driveVelocityChange;
        this.drivenWheelsOnGround = source.drivenWheelsOnGround;
        this.effectiveAccelerationMode = source.effectiveAccelerationMode;
    }
    reset() {
        this.currentGear = VehicleTransmissionState.initialGear;
        this.gearChangeCount = 0;
        this.inertiaVelocityRatio = 0;
        this.inertiaSmoothing = 0;
        this.forwardSpeed = 0;
        this.driveVelocityChange = 0;
        this.drivenWheelsOnGround = 0;
        this.effectiveAccelerationMode = VehicleAccelerationMode.standard;
    }
    validate(config) {
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        if (!Number.isInteger(this.currentGear) || this.currentGear < 0 || this.currentGear > config.forwardGearCount)
            throw new RangeError("currentGear is invalid.");
        PhysicsValidation.requireFinite(this.gearChangeCount, "gearChangeCount");
        PhysicsValidation.requireFinite(this.inertiaVelocityRatio, "inertiaVelocityRatio");
        PhysicsValidation.requireFinite(this.inertiaSmoothing, "inertiaSmoothing");
    }
}
export class VehicleTransmissionInput {
    throttle;
    forwardSpeed;
    deltaSeconds;
    drivenWheelsOnGround;
    accelerationMode;
    useEngineInertia;
    constructor(throttle, forwardSpeed, deltaSeconds, drivenWheelsOnGround, accelerationMode = VehicleAccelerationMode.standard, useEngineInertia = true) {
        this.throttle = throttle;
        this.forwardSpeed = forwardSpeed;
        this.deltaSeconds = deltaSeconds;
        this.drivenWheelsOnGround = drivenWheelsOnGround;
        this.accelerationMode = accelerationMode;
        this.useEngineInertia = useEngineInertia;
    }
}
export class VehicleTransmissionOutput {
    currentGear;
    forwardSpeed;
    driveVelocityChange;
    inertiaVelocityRatio;
    inertiaSmoothing;
    drivenWheelCount;
    drivenWheelsOnGround;
    effectiveAccelerationMode;
    constructor(currentGear, forwardSpeed, driveVelocityChange, inertiaVelocityRatio, inertiaSmoothing, drivenWheelCount, drivenWheelsOnGround, effectiveAccelerationMode) {
        this.currentGear = currentGear;
        this.forwardSpeed = forwardSpeed;
        this.driveVelocityChange = driveVelocityChange;
        this.inertiaVelocityRatio = inertiaVelocityRatio;
        this.inertiaSmoothing = inertiaSmoothing;
        this.drivenWheelCount = drivenWheelCount;
        this.drivenWheelsOnGround = drivenWheelsOnGround;
        this.effectiveAccelerationMode = effectiveAccelerationMode;
    }
}
export class VehicleTransmissionSolver {
    constructor() { }
    static calculateGearForSimpleVehicle(config, forwardSpeed, state) {
        VehicleTransmissionSolver.validateInputs(config, forwardSpeed, 0, state);
        state.forwardSpeed = forwardSpeed;
        const gear = config.gearTable[state.currentGear];
        if (gear === undefined)
            throw new RangeError("Current gear is invalid.");
        if (forwardSpeed > gear.shiftUpSpeed && state.currentGear < config.forwardGearCount) {
            state.currentGear += 1;
        }
        else if (forwardSpeed < gear.shiftDownSpeed && state.currentGear > 0) {
            state.currentGear -= 1;
        }
    }
    static calculateDriveVelocityChange(config, input, state) {
        VehicleTransmissionSolver.validateInputs(config, input.forwardSpeed, input.deltaSeconds, state);
        PhysicsValidation.requireSignedUnit(input.throttle, "throttle");
        if (!Number.isInteger(input.accelerationMode) ||
            input.accelerationMode < VehicleAccelerationMode.standard ||
            input.accelerationMode > VehicleAccelerationMode.nitrous) {
            throw new RangeError("accelerationMode is invalid.");
        }
        const drivenWheelCount = VehicleTransmissionSolver.getDrivenWheelCount(config.driveLayout);
        if (!Number.isInteger(input.drivenWheelsOnGround) ||
            input.drivenWheelsOnGround < 0 ||
            input.drivenWheelsOnGround > drivenWheelCount) {
            throw new RangeError("drivenWheelsOnGround is invalid.");
        }
        state.forwardSpeed = input.forwardSpeed;
        state.driveVelocityChange = 0;
        state.drivenWheelsOnGround = input.drivenWheelsOnGround;
        state.effectiveAccelerationMode = input.accelerationMode;
        if (input.forwardSpeed < -config.maximumReverseSpeed) {
            return createTransmissionOutput(config, state);
        }
        let inertiaStateAvailable = input.useEngineInertia;
        let effectiveDrivenWheelsOnGround = input.drivenWheelsOnGround;
        let effectiveMode = input.accelerationMode;
        while (input.forwardSpeed <= config.maximumForwardSpeed) {
            const gear = config.gearTable[state.currentGear];
            if (gear === undefined)
                throw new RangeError("Current gear is invalid.");
            let accelerate = false;
            let shiftToLowerGear = false;
            if (input.forwardSpeed > gear.shiftUpSpeed) {
                if (state.currentGear === 0 && input.throttle <= 0)
                    accelerate = true;
                else
                    state.currentGear += 1;
            }
            else {
                if (input.forwardSpeed >= gear.shiftDownSpeed || state.currentGear === 0 ||
                    (state.currentGear === 1 && input.throttle >= 0)) {
                    accelerate = true;
                }
                shiftToLowerGear = true;
            }
            if (accelerate) {
                let speedMultiplier;
                let nitrousMultiplier = 1;
                if (config.forwardGearCount === 1) {
                    speedMultiplier = 1;
                }
                else if (state.currentGear >= 1) {
                    let gearNumber = 1 - (state.currentGear - 1) /
                        (config.forwardGearCount - 1);
                    gearNumber *= gearNumber;
                    speedMultiplier = gearNumber * selectLowGearMultiplier(config) + 1;
                }
                else {
                    speedMultiplier = config.reverseGearMultiplier;
                }
                let accelerationMultiplier = 1;
                if (effectiveMode === VehicleAccelerationMode.performance) {
                    accelerationMultiplier = config.performanceAccelerationMultiplier;
                }
                else if (effectiveMode === VehicleAccelerationMode.nitrous) {
                    nitrousMultiplier = config.nitrousAccelerationMultiplier;
                }
                let driveVelocityChange = speedMultiplier *
                    (accelerationMultiplier * config.engineAcceleration) *
                    nitrousMultiplier * config.driveScale * input.throttle *
                    input.deltaSeconds;
                if (inertiaStateAvailable) {
                    if (effectiveDrivenWheelsOnGround > 0) {
                        const maximumSpeedChange = config.maximumForwardSpeed /
                            config.forwardGearCount / 3;
                        let currentDownSpeedDifference;
                        let upDownSpeedDifference;
                        if (state.currentGear !== 0) {
                            if (state.currentGear === 1) {
                                currentDownSpeedDifference = maximumSpeedChange + input.forwardSpeed;
                                const firstGear = config.gearTable[1];
                                if (firstGear === undefined)
                                    throw new RangeError("First gear is missing.");
                                upDownSpeedDifference = maximumSpeedChange + firstGear.shiftUpSpeed;
                            }
                            else {
                                currentDownSpeedDifference = input.forwardSpeed - gear.shiftDownSpeed;
                                upDownSpeedDifference = gear.shiftUpSpeed - gear.shiftDownSpeed;
                            }
                        }
                        else {
                            const reverseGear = config.gearTable[0];
                            if (reverseGear === undefined)
                                throw new RangeError("Reverse gear is missing.");
                            currentDownSpeedDifference = maximumSpeedChange - input.forwardSpeed;
                            upDownSpeedDifference = maximumSpeedChange - reverseGear.shiftDownSpeed;
                        }
                        const speedDifferenceRatio = currentDownSpeedDifference /
                            upDownSpeedDifference;
                        let inertiaMultiplier = speedDifferenceRatio - state.inertiaVelocityRatio;
                        if (effectiveMode === VehicleAccelerationMode.performance) {
                            inertiaMultiplier *= config.performanceInertiaMultiplier;
                        }
                        else if (effectiveMode === VehicleAccelerationMode.nitrous) {
                            inertiaMultiplier *= config.nitrousInertiaMultiplier;
                        }
                        const acceleration = Math.max(0.1, Math.min(1, 1 - inertiaMultiplier * config.engineInertia));
                        state.inertiaVelocityRatio = speedDifferenceRatio;
                        state.inertiaSmoothing = acceleration *
                            (1 - config.inertiaHistoryFraction) +
                            config.inertiaHistoryFraction * state.inertiaSmoothing;
                        driveVelocityChange *= state.inertiaSmoothing;
                    }
                    else {
                        state.inertiaVelocityRatio += Math.abs(input.throttle) /
                            config.engineInertia * input.deltaSeconds *
                            config.freeEngineAccelerationPerSecond;
                        state.inertiaVelocityRatio = Math.min(state.inertiaVelocityRatio, 1);
                        state.inertiaSmoothing = 0.1;
                    }
                }
                const boostedGearMaximumSpeed = accelerationMultiplier * gear.maximumSpeed;
                let speedDifference;
                if (gear.maximumSpeed >= 0 || input.forwardSpeed >= boostedGearMaximumSpeed) {
                    if (gear.maximumSpeed <= 0 || input.forwardSpeed <= boostedGearMaximumSpeed) {
                        state.driveVelocityChange = driveVelocityChange;
                        state.effectiveAccelerationMode = effectiveMode;
                        return createTransmissionOutput(config, state);
                    }
                    speedDifference = input.forwardSpeed - boostedGearMaximumSpeed;
                }
                else {
                    speedDifference = boostedGearMaximumSpeed - input.forwardSpeed;
                }
                driveVelocityChange *= 1 - Math.min(speedDifference / config.speedFadeRange, 1);
                state.driveVelocityChange = driveVelocityChange;
                state.effectiveAccelerationMode = effectiveMode;
                return createTransmissionOutput(config, state);
            }
            if (shiftToLowerGear)
                state.currentGear -= 1;
            inertiaStateAvailable = false;
            effectiveDrivenWheelsOnGround = 0;
            effectiveMode = VehicleAccelerationMode.standard;
            if (input.forwardSpeed < -config.maximumReverseSpeed) {
                return createTransmissionOutput(config, state);
            }
        }
        return createTransmissionOutput(config, state);
    }
    static getDrivenWheelCount(layout) {
        if (layout === VehicleDriveLayout.frontWheelDrive || layout === VehicleDriveLayout.rearWheelDrive)
            return 2;
        if (layout === VehicleDriveLayout.allWheelDrive)
            return 4;
        throw new RangeError("driveLayout is invalid.");
    }
    static validateInputs(config, forwardSpeed, deltaSeconds, state) {
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        if (state === null || state === undefined)
            throw new TypeError("state is required.");
        config.validate();
        PhysicsValidation.requireFinite(forwardSpeed, "forwardSpeed");
        PhysicsValidation.requireNonNegative(deltaSeconds, "deltaSeconds");
        state.validate(config);
    }
}
function selectLowGearMultiplier(config) {
    if ((config.features & VehicleTransmissionFeatures.strongLowGearBoost) !== 0) {
        return config.strongLowGearMultiplier;
    }
    if ((config.features & VehicleTransmissionFeatures.moderateLowGearBoost) !== 0) {
        return config.moderateLowGearMultiplier;
    }
    return config.standardLowGearMultiplier;
}
function createTransmissionOutput(config, state) {
    return new VehicleTransmissionOutput(state.currentGear, state.forwardSpeed, state.driveVelocityChange, state.inertiaVelocityRatio, state.inertiaSmoothing, VehicleTransmissionSolver.getDrivenWheelCount(config.driveLayout), state.drivenWheelsOnGround, state.effectiveAccelerationMode);
}
