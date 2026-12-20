import { PhysicsVector3 } from "../../core/physics-vector3.js";
const MINIMUM_LENGTH_SQUARED = 0.0000000001;
export class ClothSolver {
    constructor() { }
    static step(cloth, gravity, wind, collisionWorld, simulationTimeSeconds, deltaSeconds) {
        const config = cloth.config;
        const positions = cloth.solverPositions;
        const previous = cloth.solverPreviousStepPositions;
        for (let index = 0; index < positions.length; index += 1) {
            previous[index] = requiredAt(positions, index);
        }
        const substepSeconds = deltaSeconds / config.substepCount;
        for (let substep = 0; substep < config.substepCount; substep += 1) {
            const substepTime = simulationTimeSeconds + substep * substepSeconds;
            accumulateAerodynamicAccelerations(cloth, wind, substepTime);
            integrate(cloth, gravity, substepSeconds);
            clearNumbers(cloth.solverConstraintLambdas);
            clearVectors(cloth.solverCollisionNormals);
            clearBooleans(cloth.solverCollisionContacts);
            applyAttachments(cloth);
            for (let iteration = 0; iteration < config.solverIterations; iteration += 1) {
                solveConstraints(cloth, substepSeconds);
                solveCollisions(cloth, collisionWorld);
                applyAttachments(cloth);
            }
            finalizeSubstep(cloth, substepSeconds);
        }
    }
}
function accumulateAerodynamicAccelerations(cloth, wind, simulationTimeSeconds) {
    const accelerations = cloth.solverExternalAccelerations;
    clearVectors(accelerations);
    const config = cloth.config;
    if (!wind.enabled || config.aerodynamicDrag <= 0 ||
        wind.velocity.lengthSquared() <= MINIMUM_LENGTH_SQUARED)
        return;
    const positions = cloth.solverPositions;
    const velocities = cloth.solverVelocities;
    const inverseMasses = cloth.solverInverseMasses;
    const triangles = cloth.solverTriangles;
    const windSpeed = wind.velocity.length();
    const temporalPhase = simulationTimeSeconds * wind.gustFrequency * 6.2831855;
    for (let index = 0; index < triangles.length; index += 1) {
        const triangle = requiredAt(triangles, index);
        const first = triangle.firstParticleIndex;
        const second = triangle.secondParticleIndex;
        const third = triangle.thirdParticleIndex;
        const firstPosition = requiredAt(positions, first);
        const secondPosition = requiredAt(positions, second);
        const thirdPosition = requiredAt(positions, third);
        const firstEdge = PhysicsVector3.subtract(secondPosition, firstPosition);
        const secondEdge = PhysicsVector3.subtract(thirdPosition, firstPosition);
        const areaVector = PhysicsVector3.cross(firstEdge, secondEdge);
        const doubleAreaSquared = areaVector.lengthSquared();
        if (doubleAreaSquared <= MINIMUM_LENGTH_SQUARED)
            continue;
        const doubleArea = Math.sqrt(doubleAreaSquared);
        const normal = PhysicsVector3.divide(areaVector, doubleArea);
        const center = PhysicsVector3.divide(PhysicsVector3.add(firstPosition, PhysicsVector3.add(secondPosition, thirdPosition)), 3);
        const spatialPhase = temporalPhase + center.x * 0.71 + center.z * 0.53 + index * 0.173;
        const gustScale = 1 + Math.sin(spatialPhase) * wind.gustStrength;
        let localWind = PhysicsVector3.multiply(wind.velocity, gustScale);
        if (wind.turbulenceStrength > 0) {
            const turbulenceMagnitude = windSpeed * wind.turbulenceStrength;
            localWind = PhysicsVector3.add(localWind, PhysicsVector3.multiply(new PhysicsVector3(Math.sin(spatialPhase * 1.31 + 0.7), Math.sin(spatialPhase * 1.73 + 2.1) * 0.65, Math.cos(spatialPhase * 1.11 - 0.4)), turbulenceMagnitude));
        }
        const surfaceVelocity = PhysicsVector3.divide(PhysicsVector3.add(requiredAt(velocities, first), PhysicsVector3.add(requiredAt(velocities, second), requiredAt(velocities, third))), 3);
        const relativeVelocity = PhysicsVector3.subtract(localWind, surfaceVelocity);
        const normalSpeed = PhysicsVector3.dot(relativeVelocity, normal);
        const area = doubleArea * 0.5;
        const forceMagnitude = normalSpeed * Math.abs(normalSpeed) * area * config.aerodynamicDrag;
        const forcePerParticle = PhysicsVector3.multiply(normal, forceMagnitude / 3);
        accelerations[first] = PhysicsVector3.add(requiredAt(accelerations, first), PhysicsVector3.multiply(forcePerParticle, requiredAt(inverseMasses, first)));
        accelerations[second] = PhysicsVector3.add(requiredAt(accelerations, second), PhysicsVector3.multiply(forcePerParticle, requiredAt(inverseMasses, second)));
        accelerations[third] = PhysicsVector3.add(requiredAt(accelerations, third), PhysicsVector3.multiply(forcePerParticle, requiredAt(inverseMasses, third)));
    }
    for (let index = 0; index < accelerations.length; index += 1) {
        accelerations[index] = clampLength(requiredAt(accelerations, index), wind.maximumAcceleration);
    }
}
function integrate(cloth, gravity, deltaSeconds) {
    const config = cloth.config;
    const positions = cloth.solverPositions;
    const predicted = cloth.solverPredictedPositions;
    const velocities = cloth.solverVelocities;
    const attachmentByParticle = cloth.solverAttachmentIndicesByParticle;
    const attachments = cloth.solverAttachments;
    const externalAccelerations = cloth.solverExternalAccelerations;
    const damping = Math.exp(-config.linearDamping * deltaSeconds);
    const gravityAcceleration = PhysicsVector3.multiply(gravity, config.gravityScale);
    for (let index = 0; index < positions.length; index += 1) {
        const attachmentIndex = requiredAt(attachmentByParticle, index);
        if (attachmentIndex >= 0 && requiredAt(attachments, attachmentIndex).enabled) {
            predicted[index] = requiredAt(attachments, attachmentIndex).targetPosition;
            continue;
        }
        let velocity = PhysicsVector3.add(PhysicsVector3.multiply(requiredAt(velocities, index), damping), PhysicsVector3.multiply(PhysicsVector3.add(gravityAcceleration, requiredAt(externalAccelerations, index)), deltaSeconds));
        velocity = clampLength(velocity, config.maximumParticleSpeed);
        velocities[index] = velocity;
        predicted[index] = PhysicsVector3.add(requiredAt(positions, index), PhysicsVector3.multiply(velocity, deltaSeconds));
    }
}
function solveConstraints(cloth, deltaSeconds) {
    const predicted = cloth.solverPredictedPositions;
    const inverseMasses = cloth.solverInverseMasses;
    const constraints = cloth.solverConstraints;
    const lambdas = cloth.solverConstraintLambdas;
    const attachmentByParticle = cloth.solverAttachmentIndicesByParticle;
    const attachments = cloth.solverAttachments;
    const inverseDeltaSquared = 1 / (deltaSeconds * deltaSeconds);
    for (let index = 0; index < constraints.length; index += 1) {
        const constraint = requiredAt(constraints, index);
        const firstIndex = constraint.firstParticleIndex;
        const secondIndex = constraint.secondParticleIndex;
        const firstWeight = isAttached(firstIndex, attachmentByParticle, attachments)
            ? 0
            : requiredAt(inverseMasses, firstIndex);
        const secondWeight = isAttached(secondIndex, attachmentByParticle, attachments)
            ? 0
            : requiredAt(inverseMasses, secondIndex);
        const weightSum = firstWeight + secondWeight;
        if (weightSum <= 0)
            continue;
        const delta = PhysicsVector3.subtract(requiredAt(predicted, secondIndex), requiredAt(predicted, firstIndex));
        const lengthSquared = delta.lengthSquared();
        if (lengthSquared <= MINIMUM_LENGTH_SQUARED)
            continue;
        const length = Math.sqrt(lengthSquared);
        const direction = PhysicsVector3.divide(delta, length);
        const constraintError = length - constraint.restLength;
        const alpha = constraint.compliance * inverseDeltaSquared;
        const deltaLambda = (-constraintError - alpha * requiredAt(lambdas, index)) /
            (weightSum + alpha);
        lambdas[index] = requiredAt(lambdas, index) + deltaLambda;
        const correction = PhysicsVector3.multiply(direction, deltaLambda);
        predicted[firstIndex] = PhysicsVector3.subtract(requiredAt(predicted, firstIndex), PhysicsVector3.multiply(correction, firstWeight));
        predicted[secondIndex] = PhysicsVector3.add(requiredAt(predicted, secondIndex), PhysicsVector3.multiply(correction, secondWeight));
    }
}
function applyAttachments(cloth) {
    const predicted = cloth.solverPredictedPositions;
    const attachments = cloth.solverAttachments;
    for (let index = 0; index < attachments.length; index += 1) {
        const attachment = requiredAt(attachments, index);
        if (attachment.enabled)
            predicted[attachment.particleIndex] = attachment.targetPosition;
    }
}
function solveCollisions(cloth, collisionWorld) {
    const planeCount = collisionWorld.planeCount;
    const sphereCount = collisionWorld.sphereCount;
    if (planeCount === 0 && sphereCount === 0)
        return;
    const config = cloth.config;
    const predicted = cloth.solverPredictedPositions;
    const positions = cloth.solverPositions;
    const contactNormals = cloth.solverCollisionNormals;
    const contacts = cloth.solverCollisionContacts;
    const attachmentByParticle = cloth.solverAttachmentIndicesByParticle;
    const attachments = cloth.solverAttachments;
    const particleRadius = config.collisionRadius;
    for (let particleIndex = 0; particleIndex < predicted.length; particleIndex += 1) {
        if (isAttached(particleIndex, attachmentByParticle, attachments))
            continue;
        let position = requiredAt(predicted, particleIndex);
        for (let planeIndex = 0; planeIndex < planeCount; planeIndex += 1) {
            const plane = collisionWorld.getPlaneAt(planeIndex);
            const signedDistance = PhysicsVector3.dot(position, plane.normal) - plane.distanceFromOrigin;
            if (signedDistance >= particleRadius)
                continue;
            position = PhysicsVector3.add(position, PhysicsVector3.multiply(plane.normal, particleRadius - signedDistance));
            contactNormals[particleIndex] = PhysicsVector3.add(requiredAt(contactNormals, particleIndex), plane.normal);
            contacts[particleIndex] = true;
        }
        for (let sphereIndex = 0; sphereIndex < sphereCount; sphereIndex += 1) {
            const sphere = collisionWorld.getSphereAt(sphereIndex);
            const minimumDistance = sphere.radius + particleRadius;
            const fromCenter = PhysicsVector3.subtract(position, sphere.center);
            const distanceSquared = fromCenter.lengthSquared();
            if (distanceSquared >= minimumDistance * minimumDistance)
                continue;
            let normal;
            if (distanceSquared > MINIMUM_LENGTH_SQUARED) {
                normal = PhysicsVector3.divide(fromCenter, Math.sqrt(distanceSquared));
            }
            else {
                normal = PhysicsVector3.normalize(PhysicsVector3.subtract(requiredAt(positions, particleIndex), sphere.center));
                if (normal.lengthSquared() <= MINIMUM_LENGTH_SQUARED)
                    normal = PhysicsVector3.unitY;
            }
            position = PhysicsVector3.add(sphere.center, PhysicsVector3.multiply(normal, minimumDistance));
            contactNormals[particleIndex] = PhysicsVector3.add(requiredAt(contactNormals, particleIndex), normal);
            contacts[particleIndex] = true;
        }
        predicted[particleIndex] = position;
    }
}
function finalizeSubstep(cloth, deltaSeconds) {
    const positions = cloth.solverPositions;
    const predicted = cloth.solverPredictedPositions;
    const velocities = cloth.solverVelocities;
    const contactNormals = cloth.solverCollisionNormals;
    const contacts = cloth.solverCollisionContacts;
    const config = cloth.config;
    const inverseDelta = 1 / deltaSeconds;
    for (let index = 0; index < positions.length; index += 1) {
        let velocity = PhysicsVector3.multiply(PhysicsVector3.subtract(requiredAt(predicted, index), requiredAt(positions, index)), inverseDelta);
        if (requiredAt(contacts, index)) {
            const normal = PhysicsVector3.normalize(requiredAt(contactNormals, index));
            if (normal.lengthSquared() > MINIMUM_LENGTH_SQUARED) {
                const normalSpeed = PhysicsVector3.dot(velocity, normal);
                if (normalSpeed < 0) {
                    velocity = PhysicsVector3.subtract(velocity, PhysicsVector3.multiply(normal, normalSpeed * (1 + config.collisionRestitution)));
                }
                const tangent = PhysicsVector3.subtract(velocity, PhysicsVector3.multiply(normal, PhysicsVector3.dot(velocity, normal)));
                velocity = PhysicsVector3.subtract(velocity, PhysicsVector3.multiply(tangent, config.collisionFriction));
            }
            velocity = clampLength(velocity, config.maximumParticleSpeed);
        }
        velocities[index] = velocity;
        positions[index] = requiredAt(predicted, index);
    }
}
function isAttached(particleIndex, attachmentByParticle, attachments) {
    const attachmentIndex = requiredAt(attachmentByParticle, particleIndex);
    return attachmentIndex >= 0 && requiredAt(attachments, attachmentIndex).enabled;
}
function clampLength(value, maximumLength) {
    const lengthSquared = value.lengthSquared();
    const maximumSquared = maximumLength * maximumLength;
    if (lengthSquared <= maximumSquared)
        return value;
    return PhysicsVector3.multiply(value, maximumLength / Math.sqrt(lengthSquared));
}
function clearNumbers(values) {
    for (let index = 0; index < values.length; index += 1)
        values[index] = 0;
}
function clearVectors(values) {
    for (let index = 0; index < values.length; index += 1)
        values[index] = PhysicsVector3.zero;
}
function clearBooleans(values) {
    for (let index = 0; index < values.length; index += 1)
        values[index] = false;
}
function requiredAt(values, index) {
    const value = values[index];
    if (value === undefined)
        throw new Error("Cloth solver storage is inconsistent.");
    return value;
}
