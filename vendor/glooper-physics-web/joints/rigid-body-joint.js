import { physicsId } from "../core/physics-id.js";
import { PhysicsBasis } from "../core/physics-transform.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { RigidBodyJointMotorConfig } from "./rigid-body-joint-motor-config.js";
export class RigidBodyJoint {
    id;
    firstBody;
    secondBody;
    config;
    motor = new RigidBodyJointMotorConfig();
    motorEnabled = false;
    motorTarget = PhysicsBasis.identity;
    lastMotorTorque = PhysicsVector3.zero;
    constructor(id, firstBody, secondBody, config) {
        this.id = physicsId(id);
        if (this.id <= 0n)
            throw new RangeError("Joint ID must be positive.");
        if (firstBody === null || firstBody === undefined)
            throw new TypeError("firstBody is required.");
        if (secondBody === null || secondBody === undefined)
            throw new TypeError("secondBody is required.");
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        if (firstBody === secondBody)
            throw new RangeError("A joint requires two different bodies.");
        config.validate();
        this.firstBody = firstBody;
        this.secondBody = secondBody;
        this.config = config;
    }
    get motorConfig() { return this.motor; }
    get isMotorEnabled() { return this.motorEnabled; }
    get motorTargetRelativeFrame() { return this.motorTarget; }
    get lastAppliedMotorTorque() { return this.lastMotorTorque; }
    enableMotor(targetRelativeFrame, config) {
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        config.validate();
        validateFrame(targetRelativeFrame, "targetRelativeFrame");
        this.motor = config;
        this.motorTarget = targetRelativeFrame.reorthogonalize();
        this.motorEnabled = true;
        this.firstBody.wake();
        this.secondBody.wake();
    }
    setMotorTarget(targetRelativeFrame) {
        validateFrame(targetRelativeFrame, "targetRelativeFrame");
        this.motorTarget = targetRelativeFrame.reorthogonalize();
        if (this.motorEnabled) {
            this.firstBody.wake();
            this.secondBody.wake();
        }
    }
    disableMotor() {
        this.motorEnabled = false;
        this.lastMotorTorque = PhysicsVector3.zero;
    }
    connects(firstBodyId, secondBodyId) {
        return (this.firstBody.id === firstBodyId && this.secondBody.id === secondBodyId) ||
            (this.firstBody.id === secondBodyId && this.secondBody.id === firstBodyId);
    }
    getFirstWorldAnchor() {
        return this.firstBody.state.transform.transformPoint(this.config.firstLocalAnchor);
    }
    getSecondWorldAnchor() {
        return this.secondBody.state.transform.transformPoint(this.config.secondLocalAnchor);
    }
    setLastAppliedMotorTorque(torque) {
        this.lastMotorTorque = torque;
    }
}
function validateFrame(frame, parameterName) {
    if (!frame.isFinite || !frame.isOrthonormal(0.002)) {
        throw new RangeError(`${parameterName} must be orthonormal.`);
    }
}
