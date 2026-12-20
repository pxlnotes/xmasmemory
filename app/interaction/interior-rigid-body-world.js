import { Matrix, Vector3 } from "@glooper/framework";
import { DynamicPhysicsWorld, DynamicRigidBody, PhysicsWorldConfig, PhysicsVector3, PhysicsBasis, PhysicsTransform, RigidBodyConfig, RigidBodyState, PhysicsTriangleConfig, PhysicsSurfaceConfig, StaticCollisionWorld, PhysicsCollisionQueries } from "@glooper/physics-web";
import { InteriorBounds, InteriorCollisionBox, InteriorCollisionWorld } from "../collision/interior-collision-world.js";
import { COLLISION_CONFIG as B } from "../collision/interior-collision-config.js";
import { FPS_CONFIG as F } from "../fps-camera-config.js";
import { RIGID_CONFIG as C } from "./interior-rigid-body-config.js";
import { InteriorRigidBodyRegistry } from "./interior-rigid-body-registry.js";
import { InteriorBlockState, InteriorObjectState, objectKey } from "../scene/interior/interior-block-state.js";
export function physicsVector(v) { return new PhysicsVector3(v.x, v.y, v.z); }
export function sceneVector(v) { return new Vector3(v.x, v.y, v.z); }
export function bodyPose(p) { const b = p.basis; return new Matrix(b.right.x, b.right.y, b.right.z, 0, b.forward.x, b.forward.y, b.forward.z, 0, b.up.x, b.up.y, b.up.z, 0, p.position.x, p.position.y, p.position.z, 1); }
export function sameMatrix(a, b) { return a.m11 === b.m11 && a.m12 === b.m12 && a.m13 === b.m13 && a.m14 === b.m14 && a.m21 === b.m21 && a.m22 === b.m22 && a.m23 === b.m23 && a.m24 === b.m24 && a.m31 === b.m31 && a.m32 === b.m32 && a.m33 === b.m33 && a.m34 === b.m34 && a.m41 === b.m41 && a.m42 === b.m42 && a.m43 === b.m43 && a.m44 === b.m44; }
export function transform(box) { return new PhysicsTransform(physicsVector(box.center), new PhysicsBasis(physicsVector(box.x), physicsVector(box.y), physicsVector(Vector3.cross(box.x, box.y))).reorthogonalize()); }
export function setBodyBox(body, box) { body.config.colliderHalfExtents = physicsVector(box.half); body.state.transform = transform(box); }
function createBody(id, box, anchored) {
    const config = new RigidBodyConfig();
    config.name = box.name;
    config.isKinematic = anchored;
    config.colliderHalfExtents = physicsVector(box.half);
    config.collisionLayer = C.propLayer;
    const state = new RigidBodyState();
    state.transform = transform(box);
    return new DynamicRigidBody(id, config, state);
}
function proxy(id, name, layer = C.propLayer) { const config = new RigidBodyConfig(); config.name = name; config.isKinematic = true; config.collisionLayer = layer; return new DynamicRigidBody(id, config, new RigidBodyState()); }
function clampVelocity(v, length) { return v.lengthSquared() > length * length ? PhysicsVector3.multiply(v, length / v.length()) : v; }
function distanceSquared(a, b) { const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return x * x + y * y + z * z; }
export function copyPose(p) { return new PhysicsTransform(new PhysicsVector3(p.position.x, p.position.y, p.position.z), new PhysicsBasis(new PhysicsVector3(p.basis.right.x, p.basis.right.y, p.basis.right.z), new PhysicsVector3(p.basis.forward.x, p.basis.forward.y, p.basis.forward.z), new PhysicsVector3(p.basis.up.x, p.basis.up.y, p.basis.up.z))); }
function copyVector(v) { return new PhysicsVector3(v.x, v.y, v.z); }
/** Demo composition only: integration/contact solving is owned by the existing Physics.Web package. */
export class InteriorRigidBodyWorld {
    collision;
    registry;
    bodies = [];
    inverseInitial = [];
    registered = [];
    needed = [];
    lost = [];
    sleepProxy = [];
    restTime = [];
    restPose = [];
    supportPose = [];
    boundsPose = [];
    cachedBounds = [];
    obstacles = [];
    obstacleIds = [];
    obstacleRegistered = [];
    world;
    player;
    pickupProbe;
    doorProbe;
    held = -1;
    poseVersion = 0;
    remoteOnly = false;
    playerContactEnabled = true;
    collisionEnabled = () => true;
    canDiscard = () => true;
    applyHoldingForces;
    applyQueuedImpulse;
    gravity = new Vector3(0, C.gravity, 0);
    constructor(collision, registry) {
        this.collision = collision;
        this.registry = registry;
        for (let i = 0; i < registry.objects.length; i += 1)
            this.initializeBody(i, true);
        const triangles = [];
        for (let i = 0; i < collision.count; i += 1) {
            if (registry.colliderOwners[i] >= 0)
                continue;
            const box = collision.getBox(i), h = box.half;
            const area = 4 * Math.min(h.x * h.y, h.x * h.z, h.y * h.z);
            if (collision.movingIds.includes(i) || area * area <= C.minimumTriangleAreaSquared) {
                this.obstacleIds.push(i);
                this.obstacles.push(createBody(2n * (C.playerId + BigInt(i) + 1n), box, true));
                this.obstacleRegistered.push(false);
            }
            else
                this.appendTriangles(box, triangles, i);
        }
        const config = new PhysicsWorldConfig();
        config.fixedTimeStepSeconds = F.stepSeconds;
        config.maximumBodies = this.bodies.length + this.obstacles.length + 1;
        config.solverIterations = C.solverIterations;
        config.linearSleepThreshold = C.linearSleepSpeed;
        config.angularSleepThreshold = C.angularSleepSpeed;
        config.sleepDelaySeconds = C.sleepSeconds;
        config.gravity = physicsVector(this.gravity);
        config.enableContinuousStaticTriangleCollision = true;
        this.world = new DynamicPhysicsWorld(config, new StaticCollisionWorld(triangles, [], C.staticCellSize), [new PhysicsSurfaceConfig()]);
        this.world.bodyPairFilter = (a, b) => this.allowPair(a, b);
        this.player = proxy(C.playerId, C.playerName, C.playerLayer);
        this.doorProbe = proxy(C.queryId, C.queryName);
        this.pickupProbe = proxy(C.pickupQueryId, C.queryName);
        this.world.addBody(this.player);
        collision.characterFilter = id => { const owner = registry.colliderOwners[id] ?? -1; return owner < 0 || (owner !== this.held && !this.lost[owner] && this.collisionEnabled(owner)); };
        collision.releasedBody = id => { const owner = registry.colliderOwners[id] ?? -1; return owner >= 0 && registry.objects[owner].released; };
    }
    initializeBody(index, anchored) {
        const entry = this.registry.objects[index], body = createBody(2n * BigInt(index) + 1n, entry.shape, anchored), half = entry.shape.half;
        const mass = entry.isLamp ? C.lampMass : Math.max(C.minimumMass, Math.min(C.maximumMass, half.x * half.y * half.z * 8 * C.density));
        body.config.mass = mass;
        body.config.angularMass = Math.max(C.minimumInertia, mass * half.lengthSquared() / 3);
        body.config.linearDamping = C.linearDamping;
        body.config.angularDamping = C.angularDamping;
        this.bodies.push(body);
        this.inverseInitial.push(Matrix.invert(bodyPose(body.state.transform)));
        this.registered.push(false);
        this.needed.push(false);
        this.lost.push(false);
        this.sleepProxy.push(false);
        this.restTime.push(0);
        this.restPose.push(copyPose(body.state.transform));
        this.supportPose.push(copyPose(body.state.transform));
        this.boundsPose.push(entry.delta);
        this.cachedBounds.push(InteriorCollisionWorld.transformBox(entry.shape, entry.delta).bounds);
    }
    allowPair(a, b) {
        if (!this.playerContactEnabled && (a.id === C.playerId || b.id === C.playerId))
            return false;
        const movingA = a.isDynamic ? !a.state.isSleeping : a.state.linearVelocity.lengthSquared() > C.wakeSpeed * C.wakeSpeed;
        const movingB = b.isDynamic ? !b.state.isSleeping : b.state.linearVelocity.lengthSquared() > C.wakeSpeed * C.wakeSpeed;
        if (!movingA && !movingB)
            return false;
        if ((a.config.collisionLayer & b.config.collisionMask) === 0 || (b.config.collisionLayer & a.config.collisionMask) === 0)
            return false;
        if (this.held >= 0 && ((a.config.collisionLayer === C.playerLayer && b.id === this.bodies[this.held].id) || (b.config.collisionLayer === C.playerLayer && a.id === this.bodies[this.held].id)))
            return false;
        return true;
    }
    /** Rotate the original anchor around its centre; publish moves every associated collider. */
    orientAnchor(index, basis) {
        const body = this.bodies[index];
        body.state.transform = new PhysicsTransform(body.state.transform.position, basis);
        this.restPose[index] = copyPose(body.state.transform);
        this.supportPose[index] = copyPose(body.state.transform);
        this.publish(index);
    }
    releaseAnchor(index) {
        if (this.lost[index] || !this.collisionEnabled(index))
            return false;
        if (!this.registry.objects[index].released && !this.prepareInitialContact(index))
            return false;
        this.registry.objects[index].released = true;
        this.bodies[index].config.isKinematic = false;
        this.bodies[index].wake();
        this.restTime[index] = 0;
        this.wakeNeighbours(index, this.bounds(index));
        this.register(index, true);
        return true;
    }
    prepareInitialContact(index) {
        const body = this.bodies[index];
        this.pickupProbe.config.colliderHalfExtents = body.config.colliderHalfExtents;
        this.pickupProbe.state.transform = copyPose(body.state.transform);
        const original = sceneVector(body.state.transform.position);
        for (let pass = 0; pass < C.pickupAlignmentIterations; pass += 1) {
            let deepest = C.pickupContactTolerance, correction = Vector3.zero;
            for (let id = 0; id < this.collision.count; id += 1) {
                if (this.registry.colliderOwners[id] === index || !this.collision.blocksCharacter(id))
                    continue;
                setBodyBox(this.doorProbe, this.collision.getBox(id));
                const hit = PhysicsCollisionQueries.tryGetContact(this.pickupProbe, this.doorProbe, 0);
                if (hit !== null && hit.penetrationDepth > deepest) {
                    deepest = hit.penetrationDepth;
                    correction = Vector3.multiply(sceneVector(hit.normal), deepest + C.margin);
                }
            }
            if (correction.lengthSquared() === 0) {
                body.state.transform = copyPose(this.pickupProbe.state.transform);
                this.publish(index);
                return true;
            }
            const position = Vector3.add(sceneVector(this.pickupProbe.state.transform.position), correction);
            if (Vector3.subtract(position, original).lengthSquared() > C.pickupAlignmentLimit * C.pickupAlignmentLimit)
                return false;
            this.pickupProbe.state.transform = new PhysicsTransform(physicsVector(position), this.pickupProbe.state.transform.basis);
        }
        return false;
    }
    prepare(feet, dt) {
        this.needed.fill(false);
        for (let i = 0; i < this.bodies.length; i += 1) {
            if (this.lost[i] || !this.collisionEnabled(i))
                continue;
            const bounds = this.bounds(i), nearest = Vector3.min(Vector3.max(feet, bounds.min), bounds.max), radius = this.registered[i] ? C.farDistance : C.nearDistance;
            this.needed[i] = (!this.remoteOnly && Vector3.subtract(feet, nearest).lengthSquared() <= radius * radius) || i === this.held ||
                ((!this.remoteOnly || this.registry.objects[i].transferredWhileLive) && this.registry.objects[i].released && !this.bodies[i].state.isSleeping);
        }
        for (let pass = 0; pass < this.bodies.length; pass += 1) {
            let added = false;
            for (let i = 0; i < this.bodies.length; i += 1) {
                if (!this.needed[i] || !this.registry.objects[i].released || this.bodies[i].state.isSleeping)
                    continue;
                const swept = this.bounds(i).expand(C.maximumSpeed * dt + C.margin);
                for (let j = 0; j < this.bodies.length; j += 1)
                    if (!this.needed[j] && !this.lost[j] && this.collisionEnabled(j) && swept.intersects(this.bounds(j))) {
                        this.needed[j] = true;
                        added = true;
                    }
            }
            if (!added)
                break;
        }
        for (let i = 0; i < this.bodies.length; i += 1)
            this.register(i, this.needed[i]);
        for (let o = 0; o < this.obstacles.length; o += 1) {
            const box = this.collision.getBox(this.obstacleIds[o]), body = this.obstacles[o], before = body.state.transform;
            setBodyBox(body, box);
            if (!sameMatrix(bodyPose(before), bodyPose(body.state.transform)))
                this.wakeNeighbours(-1, box.bounds.expand(C.wakeMargin));
            let near = false;
            for (let i = 0; i < this.bodies.length; i += 1)
                if (this.needed[i] && this.registry.objects[i].released && box.bounds.intersects(this.bounds(i).expand(C.maximumSpeed * dt + C.margin))) {
                    near = true;
                    break;
                }
            if (near && !this.obstacleRegistered[o])
                this.world.addBody(body);
            if (!near && this.obstacleRegistered[o])
                this.world.removeBody(body.id);
            this.obstacleRegistered[o] = near;
        }
    }
    step(dt, feet) {
        for (let i = 0; i < this.bodies.length; i += 1)
            this.registry.objects[i].previousBounds = this.bounds(i);
        this.applyQueuedImpulse?.();
        this.prepare(feet, dt);
        let awake = false;
        for (let i = 0; i < this.bodies.length; i += 1)
            if (this.registered[i] && this.registry.objects[i].released && !this.bodies[i].state.isSleeping) {
                awake = true;
                break;
            }
        if (!awake)
            return;
        let required = 1;
        for (let i = 0; i < this.bodies.length; i += 1) {
            if (!this.registered[i] || !this.registry.objects[i].released || this.bodies[i].state.isSleeping)
                continue;
            const state = this.bodies[i].state, half = this.registry.objects[i].shape.half, travel = Math.min(half.x, half.y, half.z) * C.contactTravelFraction, maximum = travel * C.maximumSubsteps / dt, radius = half.length();
            state.linearVelocity = clampVelocity(state.linearVelocity, Math.min(C.maximumSpeed, maximum * .5));
            state.angularVelocity = clampVelocity(state.angularVelocity, Math.min(C.maximumAngularSpeed, maximum * .5 / radius));
            const acceleration = Math.abs(C.gravity) + (i === this.held ? C.holdAcceleration + C.holdAngularAcceleration * radius : 0), peak = state.linearVelocity.length() + state.angularVelocity.length() * radius + acceleration * dt;
            required = Math.max(required, peak * dt / travel);
        }
        const steps = Math.max(1, Math.min(C.maximumSubsteps, Math.ceil(required))), sub = dt / steps;
        for (let s = 0; s < steps; s += 1) {
            for (let i = 0; i < this.bodies.length; i += 1)
                this.register(i, this.registered[i]);
            this.applyHoldingForces?.(sub);
            this.world.step(sub);
        }
        for (let i = 0; i < this.bodies.length; i += 1) {
            if (!this.registry.objects[i].released || !this.registered[i])
                continue;
            this.settle(i, dt);
            if (this.bodies[i].state.transform.position.y < this.collision.minimumY - B.fallMargin) {
                this.lost[i] = true;
                this.register(i, false);
                if (this.held === i)
                    this.held = -1;
            }
            this.publish(i);
        }
    }
    setPlayer(feet, height, velocity) {
        const r = B.radius + B.skin;
        this.player.config.colliderHalfExtents = new PhysicsVector3(r, height * .5, r);
        this.player.state.transform = new PhysicsTransform(physicsVector(Vector3.add(feet, new Vector3(0, height * .5, 0))), PhysicsBasis.identity);
        this.player.state.linearVelocity = new PhysicsVector3(velocity.x, 0, velocity.z);
        if (!this.playerContactEnabled || this.player.state.linearVelocity.lengthSquared() <= C.wakeSpeed * C.wakeSpeed)
            return;
        const center = sceneVector(this.player.state.transform.position), extent = new Vector3(r, height * .5, r), bounds = new InteriorBounds(Vector3.subtract(center, extent), Vector3.add(center, extent)).expand(C.wakeMargin);
        for (let i = 0; i < this.bodies.length; i += 1)
            if (this.registry.objects[i].released && this.bodies[i].state.isSleeping && !this.lost[i] && this.bounds(i).intersects(bounds) && PhysicsCollisionQueries.tryGetContact(this.bodies[i], this.player, C.wakeMargin) !== null) {
                this.bodies[i].wake();
                this.restTime[i] = 0;
            }
    }
    register(i, needed) {
        needed = needed && !this.lost[i] && this.collisionEnabled(i);
        const body = this.bodies[i], proxy = this.registry.objects[i].released && body.state.isSleeping && i !== this.held;
        if (needed === this.registered[i] && (!needed || proxy === this.sleepProxy[i]))
            return;
        if (this.registered[i])
            this.world.removeBody(body.id);
        if (needed) {
            if (proxy)
                this.world.addExternallySimulatedBody(body);
            else
                this.world.addBody(body);
        }
        this.sleepProxy[i] = proxy;
        this.registered[i] = needed;
    }
    settle(i, dt) {
        const state = this.bodies[i].state;
        if (i === this.held) {
            this.restTime[i] = 0;
            return;
        }
        const pose = state.transform, anchor = this.restPose[i];
        const quiet = state.hasContact && state.linearVelocity.lengthSquared() <= C.linearSleepSpeed * C.linearSleepSpeed && state.angularVelocity.lengthSquared() <= C.angularSleepSpeed * C.angularSleepSpeed &&
            distanceSquared(pose.position, anchor.position) <= C.restPositionTolerance * C.restPositionTolerance && distanceSquared(pose.basis.right, anchor.basis.right) <= C.restAxisTolerance * C.restAxisTolerance && distanceSquared(pose.basis.forward, anchor.basis.forward) <= C.restAxisTolerance * C.restAxisTolerance;
        if (!quiet) {
            this.restTime[i] = 0;
            this.restPose[i] = copyPose(pose);
        }
        else
            this.restTime[i] = this.restTime[i] + dt;
        if (state.isSleeping || this.restTime[i] >= C.sleepSeconds) {
            state.isSleeping = true;
            state.linearVelocity = PhysicsVector3.zero;
            state.angularVelocity = PhysicsVector3.zero;
            state.frictionLinearVelocity = PhysicsVector3.zero;
            state.frictionAngularVelocity = PhysicsVector3.zero;
            state.clearAccumulators();
            this.register(i, true);
        }
    }
    wakeNeighbours(source, changed) {
        for (let i = 0; i < this.bodies.length; i += 1)
            if (i !== source && !this.lost[i] && this.registry.objects[i].released && this.bodies[i].state.isSleeping && this.bounds(i).expand(C.wakeMargin).intersects(changed)) {
                this.bodies[i].wake();
                this.restTime[i] = 0;
            }
    }
    publish(i) {
        const entry = this.registry.objects[i], current = this.bodies[i].state.transform, delta = Matrix.multiply(this.inverseInitial[i], bodyPose(current));
        if (sameMatrix(delta, entry.delta))
            return;
        const previous = this.supportPose[i], moved = C.supportMoveTolerance * C.supportMoveTolerance;
        if (distanceSquared(current.position, previous.position) > moved || distanceSquared(current.basis.right, previous.basis.right) > moved || distanceSquared(current.basis.forward, previous.basis.forward) > moved) {
            this.wakeNeighbours(i, InteriorCollisionWorld.transformBox(entry.shape, Matrix.multiply(this.inverseInitial[i], bodyPose(previous))).bounds);
            this.supportPose[i] = copyPose(current);
        }
        entry.delta = delta;
        this.poseVersion += 1;
        for (let b = 0; b < entry.colliderIds.length; b += 1)
            this.collision.setMovingBox(entry.colliderIds[b], InteriorCollisionWorld.transformBox(entry.originalBoxes[b], delta));
    }
    bounds(i) {
        const entry = this.registry.objects[i];
        // Delta is replaced, never mutated: repeated broad-phase queries reuse the same immutable bounds.
        if (this.boundsPose[i] !== entry.delta) {
            this.cachedBounds[i] = InteriorCollisionWorld.transformBox(entry.shape, entry.delta).bounds;
            this.boundsPose[i] = entry.delta;
        }
        return this.cachedBounds[i];
    }
    isLost(i) { return this.lost[i] === true; }
    remove(index) { this.register(index, false); this.lost[index] = true; if (this.held === index)
        this.held = -1; this.poseVersion += 1; }
    appendBody(index) {
        if (index !== this.bodies.length)
            throw new Error("Bodies must be appended at a safe step boundary.");
        this.initializeBody(index, false);
        const capacity = this.bodies.length + this.obstacles.length + 1;
        if (capacity <= this.world.config.maximumBodies)
            return;
        const config = this.world.config;
        config.maximumBodies = Math.max(capacity, config.maximumBodies * 2);
        const replacement = new DynamicPhysicsWorld(config, this.world.staticWorld, [new PhysicsSurfaceConfig()]);
        replacement.bodyPairFilter = (a, b) => this.allowPair(a, b);
        replacement.addBody(this.player);
        for (let i = 0; i < this.obstacles.length; i += 1)
            if (this.obstacleRegistered[i])
                replacement.addBody(this.obstacles[i]);
        for (let i = 0; i < index; i += 1)
            if (this.registered[i]) {
                if (this.sleepProxy[i])
                    replacement.addExternallySimulatedBody(this.bodies[i]);
                else
                    replacement.addBody(this.bodies[i]);
            }
        for (let i = this.world.bodyCount - 1; i >= 0; i -= 1)
            this.world.removeBody(this.world.getBodyAt(i).id);
        this.world.bodyPairFilter = null;
        this.world = replacement;
    }
    restoreObject(i, saved) {
        const entry = this.registry.objects[i], body = this.bodies[i], state = body.state;
        this.register(i, false);
        entry.released = saved.released;
        entry.owner = saved.owner;
        entry.lampUnplugged = saved.lampUnplugged;
        this.lost[i] = saved.removed;
        body.config.isKinematic = !saved.released;
        state.transform = copyPose(saved.pose);
        state.linearVelocity = copyVector(saved.linearVelocity);
        state.angularVelocity = copyVector(saved.angularVelocity);
        state.frictionLinearVelocity = copyVector(saved.frictionLinearVelocity);
        state.frictionAngularVelocity = copyVector(saved.frictionAngularVelocity);
        state.accumulatedForce = copyVector(saved.force);
        state.accumulatedTorque = copyVector(saved.torque);
        state.isSleeping = saved.sleeping;
        state.sleepTimerSeconds = saved.sleepTime;
        this.restPose[i] = copyPose(saved.pose);
        this.supportPose[i] = copyPose(saved.pose);
        this.restTime[i] = 0;
        this.publish(i);
    }
    saveBlockState(block) {
        for (let i = 0; i < this.bodies.length; i += 1) {
            const entry = this.registry.objects[i];
            if ((!entry.released && !this.lost[i] && sameMatrix(entry.delta, Matrix.identity)) || entry.owner !== block.id)
                continue;
            const state = this.bodies[i].state, saved = new InteriorObjectState({ block: entry.id.block, index: entry.id.index }, entry.name, block.id);
            saved.released = entry.released;
            saved.removed = this.lost[i];
            saved.lampUnplugged = entry.lampUnplugged;
            saved.delta = entry.delta.clone();
            saved.pose = copyPose(state.transform);
            saved.linearVelocity = copyVector(state.linearVelocity);
            saved.angularVelocity = copyVector(state.angularVelocity);
            saved.sleeping = state.isSleeping;
            saved.sleepTime = state.sleepTimerSeconds;
            saved.frictionLinearVelocity = copyVector(state.frictionLinearVelocity);
            saved.frictionAngularVelocity = copyVector(state.frictionAngularVelocity);
            saved.force = copyVector(state.accumulatedForce);
            saved.torque = copyVector(state.accumulatedTorque);
            block.objects.set(objectKey(entry.id), saved);
        }
    }
    restoreBlockState(block) {
        for (let i = 0; i < this.bodies.length; i += 1) {
            const saved = block.objects.get(objectKey(this.registry.objects[i].id));
            if (saved === undefined)
                continue;
            this.restoreObject(i, saved);
            this.lost[i] = this.lost[i] || saved.owner !== block.id;
        }
    }
    appendTriangles(box, out, piece) {
        const vertices = [];
        for (let i = 0; i < 8; i += 1)
            vertices.push(Vector3.add(box.center, box.worldDirection(new Vector3((i & 1) === 0 ? -box.half.x : box.half.x, (i & 2) === 0 ? -box.half.y : box.half.y, (i & 4) === 0 ? -box.half.z : box.half.z))));
        const ids = C.triangleIndices;
        for (let i = 0; i < ids.length; i += 3) {
            const a = vertices[ids[i]];
            let b = vertices[ids[i + 1]], c = vertices[ids[i + 2]];
            if (Vector3.dot(Vector3.cross(Vector3.subtract(b, a), Vector3.subtract(c, a)), Vector3.subtract(Vector3.divide(Vector3.add(Vector3.add(a, b), c), 3), box.center)) < 0) {
                const t = b;
                b = c;
                c = t;
            }
            out.push(new PhysicsTriangleConfig(physicsVector(a), physicsVector(b), physicsVector(c), 0, piece));
        }
    }
    dispose() {
        this.collision.characterFilter = undefined;
        this.collision.releasedBody = undefined;
        this.applyHoldingForces = undefined;
        this.applyQueuedImpulse = undefined;
        this.held = -1;
        this.world.bodyPairFilter = null;
        for (let i = this.world.bodyCount - 1; i >= 0; i -= 1)
            this.world.removeBody(this.world.getBodyAt(i).id);
    }
}
