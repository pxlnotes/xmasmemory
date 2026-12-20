import { PhysicsSimulationStepResult } from "../collision/physics-contact.js";
import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { VehiclePhysicsFeatures } from "./vehicle-physics-config.js";
import { VehicleWheelMotionState } from "./vehicle-physics-state.js";
import { VehicleWheelPosition } from "./vehicle-geometry-config.js";
export class VehicleSimulationStepResult {
    worldStep;
    contactCount;
    supportedWheelCount;
    forwardSpeed;
    constructor(worldStep, contactCount, supportedWheelCount, forwardSpeed) {
        this.worldStep = worldStep;
        this.contactCount = contactCount;
        this.supportedWheelCount = supportedWheelCount;
        this.forwardSpeed = forwardSpeed;
    }
}
export class VehiclePhysicsSolver {
    static axisEpsilon = 0.0000001;
    static minimumSupportDot = 0.1;
    step(vehicle, world, input, deltaSeconds) {
        if (vehicle === null || vehicle === undefined)
            throw new TypeError("vehicle is required.");
        if (world === null || world === undefined)
            throw new TypeError("world is required.");
        PhysicsValidation.requirePositive(deltaSeconds, "deltaSeconds");
        vehicle.setControlInput(input);
        const physics = vehicle.physics;
        const geometry = vehicle.geometry;
        const body = vehicle.body;
        const bodyState = body.state;
        const vehicleRight = VehiclePhysicsSolver.getWorldAxis(bodyState.transform, geometry.localRightAxis, PhysicsVector3.unitX);
        const vehicleForward = VehiclePhysicsSolver.getWorldAxis(bodyState.transform, geometry.localForwardAxis, PhysicsVector3.unitY);
        const vehicleUp = VehiclePhysicsSolver.getWorldAxis(bodyState.transform, geometry.localUpAxis, PhysicsVector3.unitZ);
        VehiclePhysicsSolver.applyBodyDrag(body, physics, vehicleForward);
        let contactCount = 0;
        let supportCount = 0;
        let drivenContactCount = VehiclePhysicsSolver.countDrivenWheels(geometry.wheels);
        if (drivenContactCount <= 0)
            drivenContactCount = 1;
        for (let index = 0; index < geometry.wheels.length; index += 1) {
            const wheel = geometry.wheels[index];
            const wheelState = vehicle.state.wheels[index];
            wheelState.hasContact = false;
            wheelState.hasSupport = false;
            wheelState.surfaceId = 0;
            wheelState.contactPoint = bodyState.transform.transformPoint(wheel.suspensionEnd);
            wheelState.contactNormal = vehicleUp;
            wheelState.suspensionCompression = 0;
            wheelState.motionState = VehicleWheelMotionState.normal;
            const start = bodyState.transform.transformPoint(wheel.suspensionStart);
            const end = bodyState.transform.transformPoint(wheel.suspensionEnd);
            const ray = PhysicsVector3.subtract(end, start);
            const rayLength = ray.length();
            const hit = rayLength > VehiclePhysicsSolver.axisEpsilon
                ? world.staticWorld.raycast(start, PhysicsVector3.divide(ray, rayLength), rayLength)
                : null;
            if (hit === null) {
                VehiclePhysicsSolver.advanceFreeWheel(wheelState, wheel, deltaSeconds);
                continue;
            }
            contactCount += 1;
            wheelState.hasContact = true;
            wheelState.surfaceId = hit.surfaceId;
            wheelState.contactPoint = hit.point;
            wheelState.contactNormal = hit.normal;
            wheelState.suspensionCompression = VehiclePhysicsSolver.clamp01(1 - hit.distance / rayLength);
            const supportDot = PhysicsVector3.dot(hit.normal, vehicleUp);
            if (supportDot >= VehiclePhysicsSolver.minimumSupportDot) {
                wheelState.hasSupport = true;
                supportCount += 1;
                VehiclePhysicsSolver.applyWheelForces(vehicle, wheel, wheelState, hit, vehicleRight, vehicleForward, drivenContactCount, world.config.gravity.length(), deltaSeconds);
            }
            else {
                VehiclePhysicsSolver.advanceFreeWheel(wheelState, wheel, deltaSeconds);
            }
        }
        vehicle.state.supportedWheelCount = supportCount;
        vehicle.state.isAirborne = supportCount === 0;
        const worldStep = world.step(deltaSeconds);
        const forwardSpeed = PhysicsVector3.dot(body.state.linearVelocity, VehiclePhysicsSolver.getWorldAxis(body.state.transform, geometry.localForwardAxis, vehicleForward));
        VehiclePhysicsSolver.updateGear(vehicle, forwardSpeed);
        return new VehicleSimulationStepResult(worldStep, contactCount, supportCount, forwardSpeed);
    }
    static applyBodyDrag(body, physics, forward) {
        const velocity = body.state.linearVelocity;
        const speed = velocity.length();
        if (speed <= VehiclePhysicsSolver.axisEpsilon || physics.dragCoefficient <= 0)
            return;
        const dragAcceleration = Math.min(speed * 0.45, physics.dragCoefficient * speed * speed * 0.0025);
        body.applyForce(PhysicsVector3.multiply(PhysicsVector3.negate(PhysicsVector3.normalize(velocity)), dragAcceleration * body.config.mass));
        const forwardSpeed = PhysicsVector3.dot(velocity, forward);
        if (Math.abs(forwardSpeed) > physics.maximumForwardSpeed * 1.15) {
            body.applyForce(PhysicsVector3.multiply(forward, -Math.sign(forwardSpeed) * body.config.mass * Math.abs(forwardSpeed) * 0.25));
        }
    }
    static applyWheelForces(vehicle, wheel, wheelState, hit, vehicleRight, vehicleForward, drivenWheelCount, gravityMagnitude, deltaSeconds) {
        const body = vehicle.body;
        const physics = vehicle.physics;
        const wheelCount = vehicle.geometry.wheels.length;
        const pointVelocity = body.getVelocityAtWorldPoint(hit.point);
        const gravity = body.config.useGravity ? gravityMagnitude : 0;
        const baseLoad = body.config.mass * gravity / wheelCount;
        const restCompression = 1 - wheel.restPosition;
        const compressionOffset = wheelState.suspensionCompression - restCompression;
        const springLoad = compressionOffset * baseLoad * Math.max(0.25, physics.suspensionForce) * 4;
        const normalVelocity = PhysicsVector3.dot(pointVelocity, hit.normal);
        const damping = -normalVelocity * (body.config.mass / wheelCount) *
            Math.max(0, physics.suspensionDamping) * 4;
        const supportForce = Math.max(0, baseLoad + springLoad + damping);
        body.applyForceAtWorldPoint(PhysicsVector3.multiply(hit.normal, supportForce), hit.point);
        const steeringAngle = wheel.isSteered
            ? vehicle.state.steeringAngle
            : VehiclePhysicsSolver.getSecondarySteeringAngle(vehicle, wheel);
        const sine = Math.sin(steeringAngle);
        const cosine = Math.cos(steeringAngle);
        let wheelForward = VehiclePhysicsSolver.normalizeOrFallback(PhysicsVector3.add(PhysicsVector3.multiply(vehicleForward, cosine), PhysicsVector3.multiply(vehicleRight, sine)), vehicleForward);
        wheelForward = VehiclePhysicsSolver.normalizeOrFallback(PhysicsVector3.subtract(wheelForward, PhysicsVector3.multiply(hit.normal, PhysicsVector3.dot(wheelForward, hit.normal))), vehicleForward);
        const wheelRight = VehiclePhysicsSolver.normalizeOrFallback(PhysicsVector3.cross(hit.normal, wheelForward), vehicleRight);
        const longitudinalSpeed = PhysicsVector3.dot(pointVelocity, wheelForward);
        const lateralSpeed = PhysicsVector3.dot(pointVelocity, wheelRight);
        const grip = Math.max(0.05, physics.tractionMultiplier) * Math.max(0.05, physics.tractionLoss);
        const maximumTyreForce = Math.max(baseLoad, supportForce) * grip;
        const massPerWheel = body.config.mass / wheelCount;
        const lateralForce = VehiclePhysicsSolver.clamp(-lateralSpeed * massPerWheel / deltaSeconds, -maximumTyreForce, maximumTyreForce);
        body.applyForceAtWorldPoint(PhysicsVector3.multiply(wheelRight, lateralForce), hit.point);
        let driveForce = 0;
        if (wheel.isDriven && VehiclePhysicsSolver.canApplyDrive(vehicle, longitudinalSpeed)) {
            driveForce = vehicle.controlInput.throttle * physics.engineAcceleration *
                body.config.mass / drivenWheelCount;
            driveForce = VehiclePhysicsSolver.clamp(driveForce, -maximumTyreForce, maximumTyreForce);
        }
        let brake = vehicle.controlInput.brake;
        if (vehicle.controlInput.handbrake && wheel.usesHandbrake &&
            !VehiclePhysicsSolver.hasFeature(physics.features, VehiclePhysicsFeatures.disableHandbrake)) {
            brake = 1;
        }
        let brakeForce = 0;
        if (brake > 0 && Math.abs(longitudinalSpeed) > 0.001) {
            const desiredStopForce = Math.abs(longitudinalSpeed) * massPerWheel / deltaSeconds;
            brakeForce = -Math.sign(longitudinalSpeed) * Math.min(desiredStopForce, physics.brakeDeceleration * massPerWheel * brake);
            brakeForce = VehiclePhysicsSolver.clamp(brakeForce, -maximumTyreForce, maximumTyreForce);
            wheelState.motionState = brake >= 0.95
                ? VehicleWheelMotionState.locked
                : VehicleWheelMotionState.skidding;
        }
        else if (Math.abs(lateralSpeed) > 0.8) {
            wheelState.motionState = VehicleWheelMotionState.skidding;
        }
        else if (Math.abs(driveForce) >= maximumTyreForce * 0.95) {
            wheelState.motionState = VehicleWheelMotionState.spinning;
        }
        body.applyForceAtWorldPoint(PhysicsVector3.multiply(wheelForward, driveForce + brakeForce), hit.point);
        wheelState.angularSpeed = brake >= 0.95 ? 0 : longitudinalSpeed / wheel.radius;
        wheelState.rotation += wheelState.angularSpeed * deltaSeconds;
    }
    static canApplyDrive(vehicle, longitudinalSpeed) {
        const throttle = vehicle.controlInput.throttle;
        if (throttle > 0)
            return longitudinalSpeed < vehicle.physics.maximumForwardSpeed;
        if (throttle < 0)
            return longitudinalSpeed > -vehicle.physics.maximumReverseSpeed;
        return false;
    }
    static getSecondarySteeringAngle(vehicle, wheel) {
        if (wheel.position !== VehicleWheelPosition.rearLeft && wheel.position !== VehicleWheelPosition.rearRight)
            return 0;
        if (VehiclePhysicsSolver.hasFeature(vehicle.physics.features, VehiclePhysicsFeatures.rearWheelSteering)) {
            return -vehicle.state.steeringAngle;
        }
        if (VehiclePhysicsSolver.hasFeature(vehicle.physics.features, VehiclePhysicsFeatures.handbrakeRearWheelSteering)) {
            return vehicle.controlInput.secondarySteering * vehicle.physics.steeringLockRadians;
        }
        return 0;
    }
    static advanceFreeWheel(state, wheel, deltaSeconds) {
        void wheel;
        state.angularSpeed *= Math.max(0, 1 - deltaSeconds * 0.8);
        state.rotation += state.angularSpeed * deltaSeconds;
    }
    static countDrivenWheels(wheels) {
        let count = 0;
        for (let index = 0; index < wheels.length; index += 1) {
            if (wheels[index].isDriven)
                count += 1;
        }
        return count;
    }
    static updateGear(vehicle, forwardSpeed) {
        if (forwardSpeed < -0.01) {
            vehicle.state.currentGear = 0;
            return;
        }
        let gear = 1;
        const gears = vehicle.physics.gears;
        for (let index = 1; index < gears.length; index += 1) {
            const current = gears[index];
            if (current === undefined || forwardSpeed <= current.shiftUpSpeed)
                break;
            gear = index;
        }
        vehicle.state.currentGear = gear;
        vehicle.state.engineSpeed = Math.abs(forwardSpeed);
    }
    static getWorldAxis(transform, localAxis, fallback) {
        return VehiclePhysicsSolver.normalizeOrFallback(transform.basis.transformDirection(localAxis), fallback);
    }
    static normalizeOrFallback(value, fallback) {
        return value.lengthSquared() > VehiclePhysicsSolver.axisEpsilon
            ? PhysicsVector3.normalize(value)
            : fallback;
    }
    static hasFeature(features, value) {
        return (features & value) !== 0;
    }
    static clamp(value, minimum, maximum) {
        return Math.max(minimum, Math.min(maximum, value));
    }
    static clamp01(value) { return VehiclePhysicsSolver.clamp(value, 0, 1); }
}
