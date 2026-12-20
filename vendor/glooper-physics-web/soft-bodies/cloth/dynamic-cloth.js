import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
import { ClothAttachment } from "./cloth-attachment.js";
import { ClothDistanceConstraint } from "./cloth-distance-constraint.js";
import { ClothPhysicsConfig } from "./cloth-physics-config.js";
import { ClothTriangle } from "./cloth-triangle.js";
export class DynamicCloth {
    config;
    initialPositions;
    positions;
    previousStepPositions;
    predictedPositions;
    velocities;
    inverseMasses;
    constraints;
    constraintLambdas;
    triangles;
    attachments;
    attachmentIndicesByParticle;
    externalAccelerations;
    collisionNormals;
    collisionContacts;
    constructor(config, initialPositions, constraints, triangles, attachments) {
        config.validate();
        if (initialPositions.length === 0 || constraints.length === 0 || triangles.length === 0) {
            throw new RangeError("Cloth requires particles, constraints and triangles.");
        }
        this.config = config.clone();
        this.initialPositions = copyVectors(initialPositions);
        this.positions = copyVectors(initialPositions);
        this.previousStepPositions = copyVectors(initialPositions);
        this.predictedPositions = copyVectors(initialPositions);
        this.velocities = filledVectors(initialPositions.length);
        this.inverseMasses = new Array(initialPositions.length).fill(1 / config.particleMass);
        this.constraints = copyConstraints(constraints, initialPositions.length);
        this.constraintLambdas = new Array(constraints.length).fill(0);
        this.triangles = copyTriangles(triangles, initialPositions.length);
        this.attachments = [];
        this.attachmentIndicesByParticle = new Array(initialPositions.length).fill(-1);
        for (let index = 0; index < attachments.length; index += 1) {
            const source = attachments[index];
            if (source === undefined || source.particleIndex >= initialPositions.length ||
                this.attachmentIndicesByParticle[source.particleIndex] !== -1) {
                throw new RangeError("Cloth attachment is invalid or duplicated.");
            }
            const attachment = ClothAttachment.create(source.particleIndex, source.targetPosition);
            attachment.enabled = source.enabled;
            this.attachments.push(attachment);
            this.attachmentIndicesByParticle[source.particleIndex] = index;
        }
        this.externalAccelerations = filledVectors(initialPositions.length);
        this.collisionNormals = filledVectors(initialPositions.length);
        this.collisionContacts = new Array(initialPositions.length).fill(false);
    }
    /** @internal */
    static create(config, initialPositions, constraints, triangles, attachments) {
        return new DynamicCloth(config, initialPositions, constraints, triangles, attachments);
    }
    get particleCount() { return this.positions.length; }
    get constraintCount() { return this.constraints.length; }
    get triangleCount() { return this.triangles.length; }
    get attachmentCount() { return this.attachments.length; }
    /** @internal */ get solverPositions() { return this.positions; }
    /** @internal */ get solverPreviousStepPositions() { return this.previousStepPositions; }
    /** @internal */ get solverPredictedPositions() { return this.predictedPositions; }
    /** @internal */ get solverVelocities() { return this.velocities; }
    /** @internal */ get solverInverseMasses() { return this.inverseMasses; }
    /** @internal */ get solverConstraints() { return this.constraints; }
    /** @internal */ get solverConstraintLambdas() { return this.constraintLambdas; }
    /** @internal */ get solverTriangles() { return this.triangles; }
    /** @internal */ get solverAttachments() { return this.attachments; }
    /** @internal */ get solverAttachmentIndicesByParticle() { return this.attachmentIndicesByParticle; }
    /** @internal */ get solverExternalAccelerations() { return this.externalAccelerations; }
    /** @internal */ get solverCollisionNormals() { return this.collisionNormals; }
    /** @internal */ get solverCollisionContacts() { return this.collisionContacts; }
    getParticlePosition(index) { return getAt(this.positions, index, "particle"); }
    getParticleVelocity(index) { return getAt(this.velocities, index, "particle"); }
    getInterpolatedParticlePosition(index, alpha) {
        PhysicsValidation.requireUnit(alpha, "interpolationAlpha");
        return PhysicsVector3.lerp(getAt(this.previousStepPositions, index, "particle"), getAt(this.positions, index, "particle"), alpha);
    }
    getConstraint(index) {
        return getAt(this.constraints, index, "constraint");
    }
    getAttachment(index) { return getAt(this.attachments, index, "attachment"); }
    getTriangle(index) { return getAt(this.triangles, index, "triangle"); }
    setAttachmentTarget(index, target) {
        if (!target.isFinite)
            throw new RangeError("Attachment target must be finite.");
        this.getAttachment(index).targetPosition = target;
    }
    setAttachmentEnabled(index, enabled) {
        this.getAttachment(index).enabled = enabled;
    }
    isParticleAttached(index) {
        getAt(this.positions, index, "particle");
        const attachmentIndex = this.attachmentIndicesByParticle[index] ?? -1;
        return attachmentIndex >= 0 && this.attachments[attachmentIndex]?.enabled === true;
    }
    reset() {
        for (let index = 0; index < this.positions.length; index += 1) {
            let position = this.initialPositions[index] ?? PhysicsVector3.zero;
            const attachmentIndex = this.attachmentIndicesByParticle[index] ?? -1;
            const attachment = attachmentIndex >= 0 ? this.attachments[attachmentIndex] : undefined;
            if (attachment?.enabled === true)
                position = attachment.targetPosition;
            this.positions[index] = position;
            this.previousStepPositions[index] = position;
            this.predictedPositions[index] = position;
            this.velocities[index] = PhysicsVector3.zero;
            this.externalAccelerations[index] = PhysicsVector3.zero;
            this.collisionNormals[index] = PhysicsVector3.zero;
            this.collisionContacts[index] = false;
        }
        this.constraintLambdas.fill(0);
    }
}
function copyVectors(source) {
    const result = new Array(source.length);
    for (let index = 0; index < source.length; index += 1) {
        const value = source[index];
        if (value === undefined || !value.isFinite)
            throw new RangeError("Cloth particle position is invalid.");
        result[index] = value;
    }
    return result;
}
function filledVectors(count) {
    const result = new Array(count);
    for (let index = 0; index < count; index += 1)
        result[index] = PhysicsVector3.zero;
    return result;
}
function copyConstraints(source, particleCount) {
    const result = new Array(source.length);
    for (let index = 0; index < source.length; index += 1) {
        const value = source[index];
        if (value === undefined || value.firstParticleIndex >= particleCount ||
            value.secondParticleIndex >= particleCount) {
            throw new RangeError("Cloth constraint is invalid.");
        }
        result[index] = value;
    }
    return result;
}
function copyTriangles(source, particleCount) {
    const result = new Array(source.length);
    for (let index = 0; index < source.length; index += 1) {
        const value = source[index];
        if (value === undefined || value.firstParticleIndex >= particleCount ||
            value.secondParticleIndex >= particleCount || value.thirdParticleIndex >= particleCount) {
            throw new RangeError("Cloth triangle is invalid.");
        }
        result[index] = value;
    }
    return result;
}
function getAt(values, index, name) {
    if (!Number.isInteger(index) || index < 0 || index >= values.length) {
        throw new RangeError(`${name} index is invalid.`);
    }
    return values[index];
}
