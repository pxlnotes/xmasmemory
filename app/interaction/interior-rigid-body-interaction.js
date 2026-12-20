import { Matrix, Vector3, Mouse, Keyboard, ButtonState } from "@glooper/framework";
import { PhysicsBasis, PhysicsTransform, PhysicsVector3, RigidBodyTargetSpringConfig, RigidBodyTargetSpringSolver, RigidBodyTargetOrientationConfig, RigidBodyTargetOrientationSolver } from "@glooper/physics-web";
import { InteriorBounds, InteriorCollisionBox } from "../collision/interior-collision-world.js";
import { RIGID_CONFIG as C } from "./interior-rigid-body-config.js";
import { INTERACTION_CONFIG as I } from "./interior-interaction-config.js";
import { InteriorRigidBodyWorld, bodyPose, physicsVector, sceneVector, sameMatrix } from "./interior-rigid-body-world.js";
import { interactionHit } from "./interior-interaction-ray.js";
import { interactionReach } from "../scene/interior/interior-portal-config.js";
export class InteriorRigidBodyInteraction {
    physics;
    collision;
    spring = new RigidBodyTargetSpringConfig();
    orientation = new RigidBodyTargetOrientationConfig();
    eye = Vector3.zero;
    forward = Vector3.unitZ;
    targetBasis = PhysicsBasis.identity;
    distance = C.initialHoldDistance;
    errorTime = 0;
    ready = false;
    leftDown = false;
    uprightDown = false;
    active = false;
    wheel = 0;
    pendingBody = -1;
    pendingVelocity = Vector3.zero;
    scene;
    items = [];
    owners = [];
    original = [];
    published = [];
    moving = [];
    lampUnplugged = false;
    aimOffset = Vector3.zero;
    portalDoor = -1;
    canPick = () => true;
    get holding() { return this.physics.held >= 0; }
    constructor(physics, collision) {
        this.physics = physics;
        this.collision = collision;
        this.spring.maximumAcceleration = C.holdAcceleration;
        this.orientation.maximumAngularAcceleration = C.holdAngularAcceleration;
        physics.applyHoldingForces = dt => this.step(dt);
        physics.applyQueuedImpulse = () => this.flushImpulse();
    }
    attachScene(scene, posesApplied = false) {
        this.scene = scene;
        this.items.length = this.owners.length = this.original.length = this.published.length = this.moving.length = 0;
        for (let i = 0; i < scene.items.length; i += 1) {
            const item = scene.items[i], part = scene.interior.parts[item.interiorIndex];
            for (let o = 0; o < this.physics.registry.objects.length; o += 1) {
                const entry = this.physics.registry.objects[o];
                for (let p = 0; p < entry.originalBoxes.length; p += 1)
                    if (entry.originalBoxes[p].name === part.name) {
                        this.items.push(i);
                        this.owners.push(o);
                        const world = posesApplied ? Matrix.multiply(item.world, Matrix.invert(entry.delta)) : item.world.clone();
                        this.original.push(world);
                        this.published.push(world.clone());
                        this.moving.push(false);
                        scene.registerRigidItem(i);
                        break;
                    }
            }
        }
        for (let o = 0; o < this.physics.bodies.length; o += 1)
            if (!this.owners.includes(o))
                throw new Error(`Missing pickup render binding: ${this.physics.registry.objects[o].name}`);
    }
    applyScene() {
        const scene = this.scene;
        if (scene === undefined)
            return;
        for (let i = 0; i < this.items.length; i += 1) {
            const owner = this.owners[i], item = this.items[i], entry = this.physics.registry.objects[owner];
            scene.setHidden(item, this.physics.isLost(owner) || !this.physics.collisionEnabled(owner));
            const moving = this.active && entry.released && !this.physics.bodies[owner].state.isSleeping && !this.physics.isLost(owner);
            if (this.moving[i] && !moving)
                scene.markGeometrySettled(item);
            this.moving[i] = moving;
            const world = Matrix.multiply(this.original[i], entry.delta);
            if (sameMatrix(world, this.published[i]))
                continue;
            scene.setWorld(item, world, true);
            this.published[i] = world;
        }
    }
    setAim(eye, forward) { this.eye = Vector3.add(eye, this.aimOffset); this.forward = forward.clone(); }
    updateFrame(camera, active, menu, useDown) {
        const mouse = Mouse.getState(), left = mouse.leftButton === ButtonState.pressed, upright = Keyboard.isKeyDown(C.uprightKey);
        this.active = active && !menu;
        if (!this.active) {
            this.suspend(false);
            this.wheel = mouse.scrollWheelValue;
            this.leftDown = left;
            this.uprightDown = upright;
            return;
        }
        const pose = Matrix.invert(camera.view);
        this.setAim(new Vector3(pose.m41, pose.m42, pose.m43), Vector3.normalize(new Vector3(-pose.m31, -pose.m32, -pose.m33)));
        if (!this.ready) {
            this.ready = true;
            this.leftDown = left;
            this.uprightDown = upright;
            this.wheel = mouse.scrollWheelValue;
            return;
        }
        if (this.holding) {
            this.distance = Math.max(C.minimumHoldDistance, Math.min(C.maximumHoldDistance, this.distance + (mouse.scrollWheelValue - this.wheel) * C.wheelScale));
            if (upright && !this.uprightDown)
                this.targetBasis = PhysicsBasis.identity;
        }
        if (left && !this.leftDown && !useDown) {
            if (this.holding) {
                const body = this.physics.held;
                this.drop();
                this.queueImpulse(body, Vector3.multiply(this.forward, C.throwSpeed));
            }
            else {
                const target = this.findTarget(this.eye, this.forward, C.reach);
                if (target !== undefined && this.visible(target.index, this.eye, this.forward, target.distance) && this.physics.registry.objects[target.index].released)
                    this.queueImpulse(target.index, Vector3.multiply(this.forward, C.pushSpeed));
            }
        }
        this.wheel = mouse.scrollWheelValue;
        this.leftDown = left;
        this.uprightDown = upright;
    }
    rotateMouse(x, y, pressed) {
        if (!this.active || !this.holding || !pressed)
            return false;
        const current = bodyPose(new PhysicsTransform(PhysicsVector3.zero, this.targetBasis)), yaw = Math.atan2(this.forward.x, this.forward.z);
        const rotation = Matrix.multiply(Matrix.multiply(Matrix.multiply(Matrix.createRotationY(-x * C.rotationSensitivity), Matrix.createRotationY(-yaw)), Matrix.createRotationX(y * C.rotationSensitivity)), Matrix.createRotationY(yaw));
        const next = Matrix.multiply(current, rotation);
        this.targetBasis = new PhysicsBasis(new PhysicsVector3(next.m11, next.m12, next.m13), new PhysicsVector3(next.m21, next.m22, next.m23), new PhysicsVector3(next.m31, next.m32, next.m33)).reorthogonalize();
        return true;
    }
    findTarget(origin, direction, limit) {
        let nearest = interactionReach(this.portalDoor, origin, direction, limit), result = -1;
        for (let i = 0; i < this.physics.bodies.length; i += 1) {
            if (this.physics.isLost(i) || !this.physics.collisionEnabled(i) || !this.canPick(i))
                continue;
            const entry = this.physics.registry.objects[i];
            for (let p = 0; p < entry.colliderIds.length; p += 1) {
                const distance = interactionHit(this.collision.getBox(entry.colliderIds[p]), origin, direction, nearest);
                if (distance !== undefined) {
                    nearest = distance;
                    result = i;
                }
            }
        }
        return result < 0 ? undefined : { index: result, distance: nearest };
    }
    visible(target, origin, direction, distance) {
        const ids = this.collision.queryVisibility(InteriorBounds.between(origin, Vector3.add(origin, Vector3.multiply(direction, distance))));
        for (let i = 0; i < ids.length; i += 1) {
            const id = ids[i];
            if (this.physics.registry.colliderOwners[id] === target || !this.collision.blocksCharacter(id))
                continue;
            const d = interactionHit(this.collision.getBox(id), origin, direction, distance);
            if (d !== undefined && d < distance - I.occlusionTolerance)
                return false;
        }
        return true;
    }
    pick(index) {
        if (this.holding || index < 0 || !this.canPick(index) || !this.physics.releaseAnchor(index))
            return;
        this.physics.held = index;
        const body = this.physics.bodies[index];
        this.targetBasis = body.state.transform.basis;
        this.distance = Math.max(C.minimumHoldDistance, Math.min(C.maximumHoldDistance, Vector3.subtract(sceneVector(body.worldCenterOfMass), this.eye).length()));
        this.errorTime = 0;
        const entry = this.physics.registry.objects[index];
        if (entry.isLamp) {
            entry.lampUnplugged = true;
            if (entry.name === C.lampBase)
                this.lampUnplugged = true;
        }
    }
    drop() { this.physics.held = -1; this.errorTime = 0; }
    handTo(target, index, offset) {
        if (!this.holding)
            return;
        target.physics.held = index;
        target.eye = Vector3.add(this.eye, offset);
        target.forward = this.forward.clone();
        target.targetBasis = new PhysicsBasis(new PhysicsVector3(this.targetBasis.right.x, this.targetBasis.right.y, this.targetBasis.right.z), new PhysicsVector3(this.targetBasis.forward.x, this.targetBasis.forward.y, this.targetBasis.forward.z), new PhysicsVector3(this.targetBasis.up.x, this.targetBasis.up.y, this.targetBasis.up.z));
        target.distance = this.distance;
        target.errorTime = this.errorTime;
        target.ready = this.ready;
        target.active = this.active;
        target.leftDown = this.leftDown;
        target.uprightDown = this.uprightDown;
        target.wheel = this.wheel;
        target.aimOffset = Vector3.add(this.aimOffset, offset);
        this.drop();
    }
    suspend(release) { this.ready = false; this.active = false; this.pendingBody = -1; this.errorTime = 0; if (release)
        this.drop(); }
    queueImpulse(body, velocity) { this.pendingBody = body; this.pendingVelocity = velocity.clone(); this.physics.bodies[body].wake(); }
    flushImpulse() { if (this.pendingBody >= 0) {
        const pushed = this.physics.bodies[this.pendingBody];
        pushed.applyImpulse(PhysicsVector3.multiply(physicsVector(this.pendingVelocity), pushed.config.mass));
        this.pendingBody = -1;
    } }
    step(dt) {
        if (!this.holding)
            return;
        const body = this.physics.bodies[this.physics.held];
        let distance = this.distance;
        const radius = this.physics.registry.objects[this.physics.held].shape.half.length(), ids = this.collision.queryVisibility(InteriorBounds.between(this.eye, Vector3.add(this.eye, Vector3.multiply(this.forward, distance))).expand(radius));
        for (let i = 0; i < ids.length; i += 1) {
            const id = ids[i];
            if (this.physics.registry.colliderOwners[id] === this.physics.held || !this.collision.blocksCharacter(id))
                continue;
            const box = this.collision.getBox(id), expanded = new InteriorCollisionBox(box.name, box.center, box.x, box.y, box.z, Vector3.add(box.half, new Vector3(radius + C.margin)));
            const hit = interactionHit(expanded, this.eye, this.forward, distance);
            if (hit !== undefined)
                distance = Math.min(distance, hit);
        }
        const target = Vector3.add(this.eye, Vector3.multiply(this.forward, distance)), error = Vector3.subtract(target, sceneVector(body.worldCenterOfMass)).length();
        this.errorTime = error > C.breakDistance ? this.errorTime + dt : 0;
        if (this.errorTime >= C.breakSeconds) {
            this.drop();
            return;
        }
        RigidBodyTargetSpringSolver.apply(body, physicsVector(target), PhysicsVector3.zero, physicsVector(this.physics.gravity), this.spring);
        RigidBodyTargetOrientationSolver.apply(body, this.targetBasis, this.orientation);
    }
}
