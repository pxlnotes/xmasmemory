import { Matrix, Vector3, Keyboard, Mouse, ButtonState } from "@glooper/framework";
import { CAMERA_CONFIG as C } from "./camera-config.js";
import { FPS_CONFIG as F } from "./fps-camera-config.js";
import { COLLISION_CONFIG as B } from "./collision/interior-collision-config.js";
import { InteriorCharacterCollision } from "./collision/interior-character-collision.js";
export class FpsCamera {
    width = 0;
    height = 0;
    mouseReady = false;
    cursorHidden = false;
    feet = Vector3.zero;
    previousFeet = Vector3.zero;
    velocity = Vector3.zero;
    eyeHeight = F.standingEyeHeight;
    previousHeight = F.standingEyeHeight;
    verticalSpeed = 0;
    bob = 0;
    previousBob = 0;
    bobPhase = 0;
    accumulator = 0;
    jumpDown = false;
    jumpPending = false;
    grounded = false;
    collision;
    doors;
    bodies;
    rigidInteraction;
    portalMove;
    portalAfterStep;
    recoveryFailed = false;
    recoveryVersion = 0;
    position = Vector3.zero;
    yaw = 0;
    pitch = 0;
    view = Matrix.identity;
    projection = Matrix.identity;
    get capsuleHeight() { return this.eyeHeight + B.eyeClearance; }
    configure(world, doors, bodies, character) {
        this.collision = character ?? new InteriorCharacterCollision(world);
        this.doors = doors;
        this.bodies = bodies;
    }
    translate(offset) { this.feet = Vector3.add(this.feet, offset); this.previousFeet = Vector3.add(this.previousFeet, offset); this.position = Vector3.add(this.position, offset); this.refreshView(); }
    tryEnter(position, yaw, pitch) {
        const entry = this.collision?.tryEnter(position, Keyboard.isKeyDown(F.crouchKey));
        if (entry === undefined)
            return false;
        this.resetPose(entry.feet, entry.height, yaw, pitch);
        return true;
    }
    resetPose(feet, height, yaw, pitch) {
        this.releaseMouse();
        this.eyeHeight = this.previousHeight = height - B.eyeClearance;
        this.position = Vector3.add(feet, new Vector3(0, this.eyeHeight, 0));
        this.feet = feet.clone();
        this.previousFeet = feet.clone();
        this.velocity = Vector3.zero;
        this.verticalSpeed = this.bob = this.previousBob = this.bobPhase = this.accumulator = 0;
        this.jumpPending = false;
        this.jumpDown = Keyboard.isKeyDown(F.jumpKey);
        this.grounded = true;
        this.recoveryFailed = false;
        this.yaw = yaw;
        this.pitch = pitch;
        this.refreshView();
    }
    refreshViewport(window) {
        if (window.width <= 0 || window.height <= 0) {
            this.releaseMouse();
            return false;
        }
        if (this.width !== window.width || this.height !== window.height) {
            this.width = window.width;
            this.height = window.height;
            this.projection = Matrix.createPerspectiveFieldOfView(C.fieldOfView, this.width / this.height, C.nearPlane, C.farPlane);
            this.mouseReady = false;
        }
        return true;
    }
    update(window, time) {
        if (!this.refreshViewport(window) || !window.isActive) {
            this.releaseMouse();
            return;
        }
        const x = Math.floor(this.width / 2), y = Math.floor(this.height / 2), mouse = Mouse.getState();
        if (!this.mouseReady || !mouse.isPositionValid) {
            this.jumpDown = Keyboard.isKeyDown(F.jumpKey);
            this.jumpPending = false;
            if (!this.cursorHidden) {
                Mouse.setCursorVisible(false);
                this.cursorHidden = true;
            }
            this.mouseReady = Mouse.trySetPosition(x, y);
            return;
        }
        if (!Mouse.trySetPosition(x, y)) {
            this.releaseMouse();
            return;
        }
        if (this.rigidInteraction?.rotateMouse(mouse.x - x, mouse.y - y, mouse.rightButton === ButtonState.pressed) !== true) {
            const yaw = this.yaw - (mouse.x - x) * F.mouseSensitivity;
            this.yaw = yaw - Math.round(yaw / (Math.PI * 2)) * (Math.PI * 2);
            this.pitch = Math.max(-C.pitchLimit, Math.min(C.pitchLimit, this.pitch - (mouse.y - y) * F.mouseSensitivity));
        }
        this.rigidInteraction?.setAim(this.position, this.forward());
        this.updateMovement(time.elapsedGameTimeMs / C.millisecondsPerSecond);
        this.refreshView();
    }
    updateMovement(elapsed) {
        const jump = Keyboard.isKeyDown(F.jumpKey);
        if (jump && !this.jumpDown && this.grounded)
            this.jumpPending = true;
        this.jumpDown = jump;
        if (!Number.isFinite(elapsed) || elapsed <= 0)
            return;
        const crouching = Keyboard.isKeyDown(F.crouchKey), sprint = Keyboard.isShiftDown(), forward = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), right = Vector3.cross(forward, C.up);
        let direction = Vector3.zero;
        if (Keyboard.isKeyDown(C.forwardKey))
            direction = Vector3.add(direction, forward);
        if (Keyboard.isKeyDown(C.backKey))
            direction = Vector3.subtract(direction, forward);
        if (Keyboard.isKeyDown(C.rightKey))
            direction = Vector3.add(direction, right);
        if (Keyboard.isKeyDown(C.leftKey))
            direction = Vector3.subtract(direction, right);
        direction = direction.lengthSquared() > C.directionEpsilon ? Vector3.normalize(direction) : Vector3.zero;
        this.accumulator += Math.min(elapsed, F.maximumFrameSeconds);
        let steps = 0;
        while (this.accumulator >= F.stepSeconds && steps < F.maximumSteps) {
            if (!this.step(direction, crouching, sprint)) {
                this.accumulator = 0;
                break;
            }
            this.accumulator -= F.stepSeconds;
            steps += 1;
        }
        if (this.accumulator >= F.stepSeconds)
            this.accumulator %= F.stepSeconds;
        const alpha = this.accumulator / F.stepSeconds, feet = Vector3.add(this.previousFeet, Vector3.multiply(Vector3.subtract(this.feet, this.previousFeet), alpha));
        const height = this.previousHeight + (this.eyeHeight - this.previousHeight) * alpha, bob = this.previousBob + (this.bob - this.previousBob) * alpha;
        this.position = Vector3.add(feet, new Vector3(0, height + bob, 0));
    }
    step(direction, crouching, sprint) {
        let collision = this.collision;
        if (collision === undefined)
            return false;
        const dt = F.stepSeconds;
        this.previousFeet = this.feet.clone();
        this.previousHeight = this.eyeHeight;
        this.previousBob = this.bob;
        collision.beginStep();
        this.bodies?.prepare(this.feet, dt);
        if (!crouching && !collision.canOccupy(this.feet, B.standingHeight))
            crouching = true;
        const desired = crouching ? F.crouchingEyeHeight : F.standingEyeHeight, next = this.eyeHeight + (desired - this.eyeHeight) * (1 - Math.exp(-F.heightResponse * dt));
        if (next <= this.eyeHeight || collision.canOccupy(this.feet, next + B.eyeClearance))
            this.eyeHeight = next;
        const speed = F.walkSpeed * (crouching ? F.crouchMultiplier : sprint ? F.sprintMultiplier : 1), target = Vector3.multiply(direction, speed), change = Vector3.subtract(target, this.velocity), distance = change.length(), maximum = F.acceleration * dt;
        this.velocity = distance <= maximum ? target : Vector3.add(this.velocity, Vector3.multiply(change, maximum / distance));
        const jumping = this.jumpPending && this.grounded;
        if (this.jumpPending) {
            if (jumping)
                this.verticalSpeed = F.jumpSpeed;
            this.jumpPending = false;
        }
        this.verticalSpeed = Math.max(this.verticalSpeed + F.gravity * dt, -B.maximumFallSpeed);
        const full = new Vector3(this.velocity.x, this.verticalSpeed, this.velocity.z), height = this.capsuleHeight, snap = this.grounded && !jumping && this.verticalSpeed <= 0;
        const motion = this.portalMove?.(this.feet, full, height, dt, snap) ?? collision.move(this.feet, full, height, dt, snap);
        // A crossing rebinds the camera during the callback; all remaining contacts belong to that new block.
        collision = this.collision;
        if (!motion.valid) {
            this.feet = this.previousFeet.clone();
            this.eyeHeight = this.previousHeight;
            this.velocity = Vector3.zero;
            this.verticalSpeed = 0;
            this.bodies?.setPlayer(this.feet, this.capsuleHeight, full);
            this.bodies?.step(dt, this.feet);
            this.feet = collision.resolveBodyOverlap(this.feet, this.capsuleHeight);
            collision.endStep();
            this.portalAfterStep?.(dt, this.feet, this.capsuleHeight);
            return true;
        }
        this.feet = motion.feet;
        this.grounded = motion.grounded;
        this.velocity = new Vector3(motion.velocity.x, 0, motion.velocity.z);
        this.verticalSpeed = motion.velocity.y;
        this.doors?.step(dt, this.previousFeet, this.feet, Math.max(this.previousHeight, this.eyeHeight) + B.eyeClearance);
        this.bodies?.setPlayer(this.feet, this.capsuleHeight, full);
        this.bodies?.step(dt, this.feet);
        this.feet = collision.resolveBodyOverlap(this.feet, this.capsuleHeight);
        collision.endStep();
        this.portalAfterStep?.(dt, this.feet, this.capsuleHeight);
        if (collision.hasFallen(this.feet)) {
            this.rigidInteraction?.suspend(true);
            const safe = collision.tryRecover();
            if (safe !== undefined) {
                this.resetPose(safe.feet, safe.height, this.yaw, this.pitch);
                this.recoveryVersion += 1;
            }
            else
                this.recoveryFailed = true;
            return false;
        }
        let bobTarget = 0;
        if (F.headBobEnabled && this.grounded && this.velocity.lengthSquared() > C.directionEpsilon) {
            const ratio = this.velocity.length() / F.walkSpeed;
            this.bobPhase = (this.bobPhase + F.bobFrequency * ratio * dt) % (Math.PI * 2);
            bobTarget = Math.sin(this.bobPhase) * F.bobAmplitude * Math.min(ratio, 1);
        }
        this.bob += (bobTarget - this.bob) * (1 - Math.exp(-F.bobResponse * dt));
        return true;
    }
    forward() { return new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); }
    refreshView() { this.view = Matrix.createLookAt(this.position, Vector3.add(this.position, this.forward()), C.up); }
    releaseMouse() {
        this.rigidInteraction?.suspend(false);
        this.doors?.suspend();
        this.mouseReady = false;
        this.accumulator = 0;
        this.velocity = Vector3.zero;
        this.jumpPending = false;
        this.previousFeet = this.feet.clone();
        this.previousHeight = this.eyeHeight;
        this.previousBob = this.bob;
        if (this.cursorHidden) {
            Mouse.setCursorVisible(true);
            this.cursorHidden = false;
        }
    }
}
