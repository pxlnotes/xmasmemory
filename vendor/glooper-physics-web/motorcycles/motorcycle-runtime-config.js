export const MotorcycleRuntimeConfig = {
    shiftUpFraction: Math.fround(0.6667), shiftDownFraction: Math.fround(0.42),
    lowSpeedThreshold: Math.fround(0.01), angularRetention: Math.fround(0.99),
    normalLengthSquaredEpsilon: Math.fround(0.0001), tractionScale: Math.fround(0.004),
    wheelSpinReferenceSpeed: Math.fround(1.1), wheelSpinAcceleration: Math.fround(0.2),
    freeWheelRetention: Math.fround(0.95), firstGearMultiplier: Math.fround(1.6),
    secondGearMultiplier: Math.fround(1.3), adhesionScale: Math.fround(0.001),
    wheelLockSpeedThreshold: Math.fround(0.005), coastFrictionScale: Math.fround(0.6),
    velocityChangeEpsilon: Math.fround(0.0000001), airbornePitchRetention: Math.fround(0.98),
    balanceSpeedLimit: Math.fround(0.1), balanceErrorThreshold: Math.fround(0.15),
    balanceErrorLimit: Math.fround(0.3), wheelieErrorThreshold: Math.fround(0.08),
    rearBrakeImpulse: 20000, coastMassOffset: 200, airbornePitchResistance: 100, rollResistance: 1000,
    pedalThreshold: Math.fround(0.01), wheelSpinSpeedThreshold: Math.fround(0.2),
};
