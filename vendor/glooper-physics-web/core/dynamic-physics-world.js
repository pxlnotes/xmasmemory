import { PhysicsDynamicContactDetection, PhysicsDynamicContactReport, PhysicsSimulationStepResult, PhysicsStaticContactReport, } from "../collision/physics-contact.js";
import { PhysicsCollisionMath } from "../collision/physics-collision-math.js";
import { PhysicsAabb } from "../collision/physics-aabb.js";
import { PhysicsBasis, PhysicsTransform } from "./physics-transform.js";
import { PhysicsContactSolver, PhysicsSurfaceMaterial } from "../collision/physics-contact-solver.js";
import { PhysicsCollisionShapeKind } from "../collision/physics-collision-geometry.js";
import { PhysicsStaticPrimitiveKind, } from "../collision/static-triangle-collision-world.js";
import { PhysicsWorldRaycastHit, PhysicsWorldRaycastTargetKind, } from "../collision/physics-world-raycast-hit.js";
import { RigidBodyJointMotorSolver } from "../joints/rigid-body-joint-motor-solver.js";
import { RigidBodyJointSolver } from "../joints/rigid-body-joint-solver.js";
import { RigidBodyIntegrator } from "../rigid-bodies/rigid-body-integrator.js";
import { PhysicsFixedStepClock } from "./physics-fixed-step-clock.js";
import { physicsId } from "./physics-id.js";
import { PhysicsValidation } from "./physics-validation.js";
import { PhysicsVector3 } from "./physics-vector3.js";
export class DynamicPhysicsWorld {
    config;
    currentStaticWorld;
    surfacesById;
    bodies;
    externallySimulated;
    previousBodyTransforms;
    bodyPairFilter = null;
    joints;
    bodyIndices = new Map();
    jointIndices = new Map();
    fixedStepClock;
    registeredBodyCount = 0;
    registeredJointCount = 0;
    externalBodyCount = 0;
    staticRevision = 0;
    lastResult = new PhysicsSimulationStepResult(0, 0, 0, 0, 0);
    dynamicReportListeners = [];
    dynamicDetectionListeners = [];
    staticReportListeners = [];
    constructor(config, staticWorld, surfaces) {
        if (config === null || config === undefined)
            throw new TypeError("config is required.");
        if (staticWorld === null || staticWorld === undefined) {
            throw new TypeError("staticWorld is required.");
        }
        if (surfaces === null || surfaces === undefined)
            throw new TypeError("surfaces is required.");
        config.validate();
        this.config = config;
        this.currentStaticWorld = staticWorld;
        this.surfacesById = createSurfaceTable(surfaces);
        this.bodies = new Array(config.maximumBodies).fill(null);
        this.externallySimulated = new Array(config.maximumBodies).fill(false);
        this.previousBodyTransforms = new Array(config.maximumBodies).fill(PhysicsTransform.identity);
        this.joints = new Array(config.maximumJoints).fill(null);
        this.fixedStepClock = new PhysicsFixedStepClock(config);
    }
    get staticWorld() { return this.currentStaticWorld; }
    get staticWorldRevision() { return this.staticRevision; }
    get bodyCount() { return this.registeredBodyCount; }
    get jointCount() { return this.registeredJointCount; }
    get externallySimulatedBodyCount() { return this.externalBodyCount; }
    get lastStepResult() { return this.lastResult; }
    onDynamicContactReported(listener) {
        return addListener(this.dynamicReportListeners, listener);
    }
    onDynamicContactDetected(listener) {
        return addListener(this.dynamicDetectionListeners, listener);
    }
    onStaticContactReported(listener) {
        return addListener(this.staticReportListeners, listener);
    }
    setStaticWorld(replacement) {
        if (replacement === null || replacement === undefined) {
            throw new TypeError("replacement is required.");
        }
        if (replacement === this.currentStaticWorld)
            return;
        this.currentStaticWorld = replacement;
        this.staticRevision += 1;
    }
    raycast(origin, direction, maximumDistance, collisionMask = 0xffffffff, ignoredBodyId = 0n) {
        if (!origin.isFinite || !direction.isFinite || direction.lengthSquared() <= 0.0000001) {
            throw new RangeError("Ray is invalid.");
        }
        PhysicsValidation.requirePositive(maximumDistance, "maximumDistance");
        if (!Number.isInteger(collisionMask) || collisionMask <= 0) {
            throw new RangeError("collisionMask is invalid.");
        }
        const ignoredId = physicsId(ignoredBodyId);
        const ray = PhysicsVector3.normalize(direction);
        const staticHit = this.currentStaticWorld.raycast(origin, ray, maximumDistance);
        let nearest = null;
        let nearestDistance = maximumDistance + 0.00001;
        if (staticHit !== null) {
            nearestDistance = staticHit.distance;
            nearest = new PhysicsWorldRaycastHit(staticHit.primitiveKind === PhysicsStaticPrimitiveKind.triangle
                ? PhysicsWorldRaycastTargetKind.staticTriangle
                : PhysicsWorldRaycastTargetKind.staticSphere, 0n, staticHit.primitiveIndex, staticHit.surfaceId, staticHit.point, staticHit.normal, staticHit.distance, PhysicsVector3.zero);
        }
        for (let index = 0; index < this.registeredBodyCount; index += 1) {
            const body = this.getBodyUnchecked(index);
            if (!body.config.enableCollision || body.id === ignoredId ||
                (body.config.collisionLayer & collisionMask) === 0)
                continue;
            const hit = PhysicsCollisionMath.tryRayBody(body, origin, ray, maximumDistance);
            if (hit === null || hit.distance >= nearestDistance)
                continue;
            nearestDistance = hit.distance;
            nearest = new PhysicsWorldRaycastHit(PhysicsWorldRaycastTargetKind.dynamicBody, body.id, -1, body.config.surfaceId, hit.point, hit.normal, hit.distance, body.getVelocityAtWorldPoint(hit.point));
        }
        return nearest;
    }
    advance(elapsedSeconds) {
        const frame = this.fixedStepClock.advance(elapsedSeconds);
        for (let tick = 0; tick < frame.tickCount; tick += 1) {
            this.step(frame.fixedDeltaSeconds);
        }
        return frame;
    }
    step(deltaSeconds) {
        if (!PhysicsValidation.isFinite(deltaSeconds) || deltaSeconds < 0) {
            throw new RangeError("deltaSeconds must be finite and non-negative.");
        }
        if (deltaSeconds === 0) {
            this.lastResult = new PhysicsSimulationStepResult(0, 0, 0, 0, 0);
            return this.lastResult;
        }
        for (let index = 0; index < this.registeredJointCount; index += 1) {
            RigidBodyJointMotorSolver.apply(this.getJointUnchecked(index));
        }
        for (let index = 0; index < this.registeredBodyCount; index += 1) {
            if (this.externallySimulated[index] === true)
                continue;
            const body = this.getBodyUnchecked(index);
            this.previousBodyTransforms[index] = body.state.transform;
            body.state.hasContact = false;
            body.state.hasHitWall = false;
            RigidBodyIntegrator.integrate(body, this.config, deltaSeconds);
        }
        let staticContactCount = 0;
        let dynamicContactCount = 0;
        let resolvedContactCount = 0;
        let maximumAppliedImpulse = 0;
        for (let iteration = 0; iteration < this.config.solverIterations; iteration += 1) {
            const countContacts = iteration === 0;
            const staticResult = this.resolveStaticContacts(countContacts, deltaSeconds);
            const dynamicResult = this.resolveDynamicContacts(countContacts);
            staticContactCount += staticResult.contactCount;
            dynamicContactCount += dynamicResult.contactCount;
            resolvedContactCount += staticResult.resolvedCount + dynamicResult.resolvedCount;
            maximumAppliedImpulse = Math.max(maximumAppliedImpulse, staticResult.maximumImpulse, dynamicResult.maximumImpulse);
            for (let index = 0; index < this.registeredJointCount; index += 1) {
                RigidBodyJointSolver.solve(this.getJointUnchecked(index));
            }
        }
        let sleepingBodyCount = 0;
        for (let index = 0; index < this.registeredBodyCount; index += 1) {
            if (this.externallySimulated[index] === true)
                continue;
            const body = this.getBodyUnchecked(index);
            RigidBodyIntegrator.finalizeStep(body, this.config, deltaSeconds);
            if (body.state.isSleeping)
                sleepingBodyCount += 1;
        }
        this.lastResult = new PhysicsSimulationStepResult(staticContactCount, dynamicContactCount, resolvedContactCount, sleepingBodyCount, maximumAppliedImpulse);
        return this.lastResult;
    }
    addBody(body) { this.addBodyInternal(body, false); }
    addExternallySimulatedBody(body) {
        this.addBodyInternal(body, true);
    }
    isExternallySimulatedBody(bodyId) {
        const index = this.bodyIndices.get(physicsId(bodyId));
        return index !== undefined && this.externallySimulated[index] === true;
    }
    removeBody(bodyId) {
        const id = physicsId(bodyId);
        const index = this.bodyIndices.get(id);
        if (index === undefined)
            return false;
        for (let jointIndex = this.registeredJointCount - 1; jointIndex >= 0; jointIndex -= 1) {
            const joint = this.getJointUnchecked(jointIndex);
            if (joint.firstBody.id === id || joint.secondBody.id === id)
                this.removeJointAt(jointIndex);
        }
        const lastIndex = this.registeredBodyCount - 1;
        const lastBody = this.bodies[lastIndex];
        const removedExternal = this.externallySimulated[index] === true;
        this.bodies[index] = lastBody ?? null;
        this.externallySimulated[index] = this.externallySimulated[lastIndex] ?? false;
        this.bodies[lastIndex] = null;
        this.externallySimulated[lastIndex] = false;
        this.bodyIndices.delete(id);
        this.registeredBodyCount -= 1;
        if (removedExternal)
            this.externalBodyCount -= 1;
        if (index !== lastIndex && lastBody !== null && lastBody !== undefined) {
            this.bodyIndices.set(lastBody.id, index);
        }
        return true;
    }
    addJoint(joint) {
        if (joint === null || joint === undefined)
            throw new TypeError("joint is required.");
        if (this.registeredJointCount >= this.joints.length)
            throw new Error("Joint capacity reached.");
        if (this.jointIndices.has(joint.id))
            throw new Error(`Joint ID ${joint.id} is already registered.`);
        if (this.tryGetBody(joint.firstBody.id) !== joint.firstBody ||
            this.tryGetBody(joint.secondBody.id) !== joint.secondBody) {
            throw new Error("Both joint bodies must be registered first.");
        }
        this.joints[this.registeredJointCount] = joint;
        this.jointIndices.set(joint.id, this.registeredJointCount);
        this.registeredJointCount += 1;
    }
    removeJoint(jointId) {
        const index = this.jointIndices.get(physicsId(jointId));
        if (index === undefined)
            return false;
        this.removeJointAt(index);
        return true;
    }
    getJointAt(index) { return this.getJointUnchecked(index); }
    tryGetBody(bodyId) {
        const index = this.bodyIndices.get(physicsId(bodyId));
        return index === undefined ? null : this.bodies[index] ?? null;
    }
    getBodyAt(index) { return this.getBodyUnchecked(index); }
    reset() {
        this.fixedStepClock.reset();
        this.lastResult = new PhysicsSimulationStepResult(0, 0, 0, 0, 0);
        for (let index = 0; index < this.registeredBodyCount; index += 1) {
            this.getBodyUnchecked(index).reset();
        }
    }
    addBodyInternal(body, externallySimulated) {
        if (body === null || body === undefined)
            throw new TypeError("body is required.");
        if (body.config.shapeKind === PhysicsCollisionShapeKind.triangleMesh) {
            throw new Error("Dynamic triangle meshes are not supported.");
        }
        if (this.registeredBodyCount >= this.bodies.length)
            throw new Error("Body capacity reached.");
        if (this.bodyIndices.has(body.id))
            throw new Error(`Body ID ${body.id} is already registered.`);
        this.bodies[this.registeredBodyCount] = body;
        this.externallySimulated[this.registeredBodyCount] = externallySimulated;
        this.bodyIndices.set(body.id, this.registeredBodyCount);
        this.registeredBodyCount += 1;
        if (externallySimulated)
            this.externalBodyCount += 1;
    }
    resolveStaticContacts(countContacts, deltaSeconds) {
        let contactCount = 0;
        let resolvedCount = 0;
        let maximumImpulse = 0;
        for (let bodyIndex = 0; bodyIndex < this.registeredBodyCount; bodyIndex += 1) {
            if (this.externallySimulated[bodyIndex] === true)
                continue;
            const body = this.getBodyUnchecked(bodyIndex);
            if (!body.config.enableCollision || !body.isDynamic)
                continue;
            const useContinuousSweep = countContacts && this.config.enableContinuousStaticTriangleCollision;
            let bounds = PhysicsCollisionMath.getBodyBounds(body);
            let queryBounds = bounds;
            if (useContinuousSweep) {
                queryBounds = unionBounds(PhysicsCollisionMath.getBodyBoundsAtTransform(body, this.previousBodyTransforms[bodyIndex]), bounds);
            }
            queryBounds = queryBounds.expanded(this.config.contactTolerance);
            const triangleCount = this.currentStaticWorld.collectTriangles(queryBounds.minimum, queryBounds.maximum);
            for (let index = 0; index < triangleCount; index += 1) {
                const triangle = this.currentStaticWorld.getCollectedTriangle(index);
                let result = PhysicsCollisionMath.tryBodyTriangle(body, triangle, this.config.contactTolerance, bounds);
                let impactTime = 1;
                let continuousContact = false;
                if (result === null && useContinuousSweep) {
                    const swept = this.tryContinuousTriangleContact(body, this.previousBodyTransforms[bodyIndex], body.state.transform, triangle);
                    if (swept !== null) {
                        result = swept.result;
                        impactTime = swept.impactTime;
                        continuousContact = true;
                    }
                }
                if (result === null)
                    continue;
                const resolution = PhysicsContactSolver.resolveStatic(body, result.contact, this.getSurface(result.contact.counterpartSurfaceId), this.config);
                if (countContacts) {
                    contactCount += 1;
                    if (resolution.resolved)
                        resolvedCount += 1;
                    this.emitStatic(new PhysicsStaticContactReport(result.contact, resolution.appliedImpulse));
                }
                maximumImpulse = Math.max(maximumImpulse, resolution.appliedImpulse);
                if (continuousContact) {
                    RigidBodyIntegrator.advanceTransform(body, Math.fround(deltaSeconds * Math.max(0, Math.fround(1 - impactTime))));
                    bounds = PhysicsCollisionMath.getBodyBounds(body);
                    break;
                }
            }
            const sphereBounds = bounds.expanded(this.config.contactTolerance);
            const sphereCount = this.currentStaticWorld.collectSpheres(sphereBounds.minimum, sphereBounds.maximum);
            for (let index = 0; index < sphereCount; index += 1) {
                const result = PhysicsCollisionMath.tryBodySphere(body, this.currentStaticWorld.getCollectedSphere(index), this.config.contactTolerance, bounds);
                if (result === null)
                    continue;
                const resolution = PhysicsContactSolver.resolveStatic(body, result.contact, this.getSurface(result.contact.counterpartSurfaceId), this.config);
                if (countContacts) {
                    contactCount += 1;
                    if (resolution.resolved)
                        resolvedCount += 1;
                    this.emitStatic(new PhysicsStaticContactReport(result.contact, resolution.appliedImpulse));
                }
                maximumImpulse = Math.max(maximumImpulse, resolution.appliedImpulse);
            }
        }
        return { contactCount, resolvedCount, maximumImpulse };
    }
    resolveDynamicContacts(countContacts) {
        let contactCount = 0;
        let resolvedCount = 0;
        let maximumImpulse = 0;
        for (let firstIndex = 0; firstIndex < this.registeredBodyCount - 1; firstIndex += 1) {
            const first = this.getBodyUnchecked(firstIndex);
            if (!first.config.enableCollision)
                continue;
            for (let secondIndex = firstIndex + 1; secondIndex < this.registeredBodyCount; secondIndex += 1) {
                const second = this.getBodyUnchecked(secondIndex);
                if (!second.config.enableCollision || (!first.isDynamic && !second.isDynamic) ||
                    !this.shouldCollide(first, second))
                    continue;
                const result = PhysicsCollisionMath.tryBodies(first, second, this.config.contactTolerance);
                if (result === null)
                    continue;
                const relative = PhysicsVector3.subtract(first.getVelocityAtWorldPoint(result.contact.point), second.getVelocityAtWorldPoint(result.contact.point));
                const approachSpeed = Math.max(0, -PhysicsVector3.dot(relative, result.contact.normal));
                if (countContacts)
                    this.emitDetection(new PhysicsDynamicContactDetection(result.contact, approachSpeed));
                const resolution = PhysicsContactSolver.resolveDynamic(first, second, result.contact, this.config);
                if (countContacts) {
                    contactCount += 1;
                    if (resolution.resolved)
                        resolvedCount += 1;
                    this.emitDynamic(new PhysicsDynamicContactReport(result.contact, approachSpeed, resolution.appliedImpulse));
                }
                maximumImpulse = Math.max(maximumImpulse, resolution.appliedImpulse);
            }
        }
        return { contactCount, resolvedCount, maximumImpulse };
    }
    shouldCollide(first, second) {
        const layersAllow = this.bodyPairFilter !== null
            ? this.bodyPairFilter(first, second)
            : (first.config.collisionLayer & second.config.collisionMask) !== 0 &&
                (second.config.collisionLayer & first.config.collisionMask) !== 0;
        if (!layersAllow)
            return false;
        for (let index = 0; index < this.registeredJointCount; index += 1) {
            const joint = this.getJointUnchecked(index);
            if (!joint.config.collideConnected && joint.connects(first.id, second.id))
                return false;
        }
        return true;
    }
    tryContinuousTriangleContact(body, start, end, triangle) {
        let lower = 0, upper = 0, found = false;
        for (let sample = 1; sample <= this.config.continuousCollisionSamples; sample += 1) {
            upper = Math.fround(sample / this.config.continuousCollisionSamples);
            const candidate = interpolateTransform(start, end, upper);
            if (PhysicsCollisionMath.tryBodyTriangleAtTransform(body, candidate, triangle, this.config.contactTolerance) !== null) {
                found = true;
                break;
            }
            lower = upper;
        }
        if (!found)
            return null;
        for (let iteration = 0; iteration < this.config.continuousCollisionRefinementIterations; iteration += 1) {
            const middle = Math.fround(Math.fround(lower + upper) * 0.5);
            const candidate = interpolateTransform(start, end, middle);
            if (PhysicsCollisionMath.tryBodyTriangleAtTransform(body, candidate, triangle, this.config.contactTolerance) !== null)
                upper = middle;
            else
                lower = middle;
        }
        const impactTransform = interpolateTransform(start, end, upper);
        const result = PhysicsCollisionMath.tryBodyTriangleAtTransform(body, impactTransform, triangle, this.config.contactTolerance);
        if (result === null)
            return null;
        body.state.transform = impactTransform;
        return { result, impactTime: upper };
    }
    getSurface(surfaceId) {
        return this.surfacesById[surfaceId] ?? this.surfacesById[0] ?? DEFAULT_SURFACE;
    }
    getBodyUnchecked(index) {
        const body = this.bodies[index];
        if (index < 0 || index >= this.registeredBodyCount || body === null || body === undefined) {
            throw new RangeError("Body index is invalid.");
        }
        return body;
    }
    getJointUnchecked(index) {
        const joint = this.joints[index];
        if (index < 0 || index >= this.registeredJointCount || joint === null || joint === undefined) {
            throw new RangeError("Joint index is invalid.");
        }
        return joint;
    }
    removeJointAt(index) {
        const removed = this.getJointUnchecked(index);
        const lastIndex = this.registeredJointCount - 1;
        const last = this.joints[lastIndex];
        this.joints[index] = last ?? null;
        this.joints[lastIndex] = null;
        this.jointIndices.delete(removed.id);
        this.registeredJointCount -= 1;
        if (index !== lastIndex && last !== null && last !== undefined) {
            this.jointIndices.set(last.id, index);
        }
    }
    emitDynamic(report) {
        for (let index = 0; index < this.dynamicReportListeners.length; index += 1) {
            this.dynamicReportListeners[index]?.(report);
        }
    }
    emitDetection(report) {
        for (let index = 0; index < this.dynamicDetectionListeners.length; index += 1) {
            this.dynamicDetectionListeners[index]?.(report);
        }
    }
    emitStatic(report) {
        for (let index = 0; index < this.staticReportListeners.length; index += 1) {
            this.staticReportListeners[index]?.(report);
        }
    }
}
function interpolateTransform(start, end, amount) {
    const basis = new PhysicsBasis(PhysicsVector3.lerp(start.basis.right, end.basis.right, amount), PhysicsVector3.lerp(start.basis.forward, end.basis.forward, amount), PhysicsVector3.lerp(start.basis.up, end.basis.up, amount)).reorthogonalize();
    return new PhysicsTransform(PhysicsVector3.lerp(start.position, end.position, amount), basis);
}
function unionBounds(first, second) {
    return new PhysicsAabb(new PhysicsVector3(Math.min(first.minimum.x, second.minimum.x), Math.min(first.minimum.y, second.minimum.y), Math.min(first.minimum.z, second.minimum.z)), new PhysicsVector3(Math.max(first.maximum.x, second.maximum.x), Math.max(first.maximum.y, second.maximum.y), Math.max(first.maximum.z, second.maximum.z)));
}
const DEFAULT_SURFACE = new PhysicsSurfaceMaterial(0.05, 0.8, 0.6);
function createSurfaceTable(surfaces) {
    let maximumId = 0;
    for (let index = 0; index < surfaces.length; index += 1) {
        const surface = surfaces[index];
        if (surface === undefined || surface === null) {
            throw new TypeError("Surface entries cannot be null.");
        }
        surface.validate();
        maximumId = Math.max(maximumId, surface.id);
    }
    const table = new Array(maximumId + 1).fill(DEFAULT_SURFACE);
    const assigned = new Array(maximumId + 1).fill(false);
    for (let index = 0; index < surfaces.length; index += 1) {
        const surface = surfaces[index];
        if (surface === undefined || surface === null) {
            throw new TypeError("Surface entries cannot be null.");
        }
        if (assigned[surface.id] === true)
            throw new Error(`Surface ID ${surface.id} is duplicated.`);
        table[surface.id] = new PhysicsSurfaceMaterial(surface.restitution, surface.staticFriction, surface.dynamicFriction);
        assigned[surface.id] = true;
    }
    return table;
}
function addListener(listeners, listener) {
    listeners.push(listener);
    return () => {
        const index = listeners.indexOf(listener);
        if (index >= 0)
            listeners.splice(index, 1);
    };
}
