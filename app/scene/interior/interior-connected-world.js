import { Matrix, Vector3 } from "@glooper/framework";
import { PhysicsTransform, PhysicsVector3 } from "@glooper/physics-web";
import { CAMERA_CONFIG } from "../../camera-config.js";
import { COLLISION_CONFIG as B } from "../../collision/interior-collision-config.js";
import { InteriorBounds } from "../../collision/interior-collision-world.js";
import { INTERACTION_CONFIG as I } from "../../interaction/interior-interaction-config.js";
import { physicsVector, transform } from "../../interaction/interior-rigid-body-world.js";
import { InteriorBlockStore, InteriorObjectState, objectKey } from "./interior-block-state.js";
import { XmasGiftDelivery } from "../../gameplay/xmas-gift-delivery.js";
import { XMAS_CONFIG, XMAS_QUESTS } from "../../gameplay/xmas-memory-config.js";
import { InteriorSimulation } from "./interior-simulation.js";
import { XmasMemoryPhase } from "../../gameplay/xmas-memory-game-state.js";
import { INTERIOR_PORTAL_CONFIG as P, toNeighbour, neighbourLevel } from "./interior-portal-config.js";
/** Two live slots; the archive retains CPU state only. Preparation must finish before the leaf opens. */
export class InteriorConnectedWorld {
    content;
    camera;
    window;
    warm;
    releaseRendering;
    memory;
    current;
    neighbour;
    connectionDoor = -1;
    preparing = false;
    version = 0;
    delivery = new XmasGiftDelivery();
    completionApplied = false;
    store = new InteriorBlockStore();
    pendingDoor = -1;
    disposed = false;
    preparationError;
    choice;
    closingEntrance = false;
    get doorsLocked() { return this.choice !== undefined || this.closingEntrance; }
    constructor(content, camera, window, warm, releaseRendering, memory) {
        this.content = content;
        this.camera = camera;
        this.window = window;
        this.warm = warm;
        this.releaseRendering = releaseRendering;
        this.memory = memory;
        this.current = this.createBlock(0n);
        this.bind(this.current);
        camera.startInFps(window);
    }
    createBlock(id) {
        const block = new InteriorSimulation(this.content, this.store.get(id), this.memory);
        // Quest gifts cannot be discarded by door cleanup, including after completion.
        block.bodies.canDiscard = index => this.memory.questFor(block.bodies.registry.objects[index].id) < 0;
        block.interaction.canActivate = action => action >= I.firstDoorAction
            ? !this.doorsLocked && this.memory.canLeave(id, this.currentSwitch)
            : !(id === XMAS_CONFIG.home && this.memory.homeLocked && action < I.lightGroupCount);
        block.pickup.canPick = index => {
            const entry = block.bodies.registry.objects[index];
            return this.memory.canPick(entry.id) && !(id === XMAS_CONFIG.home && entry.id.block === XMAS_CONFIG.home && this.memory.homeLocked && entry.isLamp);
        };
        this.prepareCelebration(block);
        return block;
    }
    bind(block) {
        this.current = block;
        block.doors.closingBlocked = door => door === this.connectionDoor && (this.playerInSeam() || this.giftInSeam());
        block.doors.closingStep = (door, angle) => { if (door === this.connectionDoor)
            this.neighbour?.doors.clearClosingProps(1 - door, angle); };
        this.camera.configurePortal(block.collision, block.character, block.doors, block.bodies, (feet, velocity, height, dt, snap) => this.move(feet, velocity, height, dt, snap), (dt, feet, height) => this.stepObjects(dt, feet, height));
        this.camera.setRigidInteraction(block.pickup);
    }
    update(time) {
        if (this.disposed)
            return false;
        if (this.preparationError !== undefined)
            throw this.preparationError;
        this.refreshHeldOwner();
        const action = this.current.interaction.update(this.camera, this.window.isActive, this.preparing);
        if (action >= 0 && action < I.lightGroupCount)
            this.current.lights.setEnabled(action, this.current.interaction.isEnabled(action));
        else if (action >= I.firstDoorAction && action < I.actionCount)
            this.requestDoor(action - I.firstDoorAction, !this.current.interaction.isEnabled(action));
        if (this.current.pickup.lampUnplugged)
            this.current.lights.unplugTableLamp();
        const changed = this.camera.update(this.window, time, this.preparing);
        const simulate = this.window.isActive && !this.preparing;
        this.advanceBlock(this.current, time, simulate);
        this.current.doors.applyScene();
        this.updateConnection();
        this.current.pickup.applyScene();
        if (this.neighbour !== undefined && !this.preparing)
            this.advanceBlock(this.neighbour, time, simulate);
        if (!this.preparing)
            this.recoverLostGifts();
        this.memory.observe(this.current.state.id, this.currentSwitch, simulate && this.choice === undefined);
        const seconds = time.elapsedGameTimeMs / CAMERA_CONFIG.millisecondsPerSecond;
        const previousQuest = this.memory.questIndex;
        this.delivery.update(this.current, simulate);
        // An open return portal still previews a non-puzzle room from the old attempt.
        if (this.memory.questIndex !== previousQuest && this.connectionDoor >= 0 && this.memory.phase === XmasMemoryPhase.Collecting) {
            this.closeEntrance();
        }
        this.memory.update(seconds, simulate);
        this.prepareCelebration(this.current);
        if (this.neighbour !== undefined)
            this.prepareCelebration(this.neighbour);
        if (this.memory.completed && !this.completionApplied) {
            this.completionApplied = true;
            const home = this.store.get(XMAS_CONFIG.home);
            for (let group = 0; group < I.lightGroupCount; group += 1)
                home.switches[group] = true;
            for (let slot = 0; slot < 2; slot += 1) {
                const block = slot === 0 ? this.current : this.neighbour;
                if (block === undefined || block.state.id !== XMAS_CONFIG.home)
                    continue;
                block.interaction.restoreSwitches(home.switches);
                for (let group = 0; group < I.lightGroupCount; group += 1)
                    block.lights.setEnabled(group, true);
            }
        }
        return changed;
    }
    prepareCelebration(block) {
        if (block.state.id !== XMAS_CONFIG.home || block.celebrationPrepared || this.memory.phase !== XmasMemoryPhase.Celebrating)
            return;
        block.celebrationPrepared = true;
        // Prepare the final light/shadow state once. Per-frame flicker is main-view-only;
        // the archived switches are committed only when the transition completes.
        for (let group = 0; group < I.lightGroupCount; group += 1)
            block.lights.setEnabled(group, true);
    }
    currentSwitch = (action) => this.current.interaction.isEnabled(action);
    advanceBlock(block, time, active) {
        const dt = time.elapsedGameTimeMs / CAMERA_CONFIG.millisecondsPerSecond;
        block.fan.enabled = block.interaction.isEnabled(I.fanAction);
        block.fan.update(dt, active);
        if (active && Number.isFinite(dt))
            block.state.localTime += Math.max(0, dt);
    }
    requestDoor(door, open) {
        if (door !== 0 && door !== 1)
            throw new RangeError("Invalid portal door.");
        if (this.doorsLocked || (open && !this.memory.canLeave(this.current.state.id, this.currentSwitch)))
            return;
        if (this.preparing) {
            this.pendingDoor = open ? door : -1;
            return;
        }
        if (!open) {
            this.current.doors.setOpen(door, false);
            return;
        }
        if (this.connectionDoor >= 0 && door !== this.connectionDoor) {
            this.pendingDoor = door;
            this.current.doors.setOpen(this.connectionDoor, false);
            if (this.current.doors.tryCloseImmediately(this.connectionDoor, this.camera.previousFeet, this.camera.feet, this.camera.capsuleHeight))
                this.updateConnection();
            return;
        }
        if (this.neighbour === undefined) {
            // Decide before loading: neither a repeated E nor a queued door may replace this destination.
            const source = this.current.state.id;
            if (this.memory.phase === XmasMemoryPhase.Collecting) {
                this.choice = this.memory.route.choose(source, door);
                this.current.doors.holdOpenDoor = door;
            }
            const target = this.choice?.target ?? neighbourLevel(source, door);
            const neighbour = this.createBlock(target), offset = toNeighbour(door);
            this.neighbour = neighbour;
            this.connectionDoor = door;
            this.preparing = true;
            this.pendingDoor = door;
            // Browser pipelines may prepare asynchronously. Until completion both leaves stay closed and simulation pauses.
            void this.prepare(neighbour, door, Matrix.multiply(Matrix.createTranslation(Vector3.multiply(offset, -1)), this.camera.view), this.camera.projection.clone());
            return;
        }
        this.current.doors.setOpen(door, true);
    }
    async prepare(neighbour, door, view, projection) {
        try {
            await this.warm(neighbour, view, projection);
            if (this.disposed)
                return;
            this.preparing = false;
            this.configureSeam();
            const pending = this.pendingDoor;
            this.pendingDoor = -1;
            if (pending === door)
                this.current.doors.setOpen(door, true);
            else {
                this.updateConnection();
                if (pending >= 0)
                    this.requestDoor(pending, true);
            }
        }
        catch (error) {
            if (!this.disposed) {
                this.preparing = false;
                this.preparationError = error;
            }
        }
    }
    updateConnection() {
        const neighbour = this.neighbour, door = this.connectionDoor;
        if (neighbour === undefined || door < 0 || this.preparing)
            return;
        neighbour.doors.copyConnection(this.current.doors, door, 1 - door);
        if (!this.current.doors.isClosed(door) || this.playerInSeam() || this.giftInSeam())
            return;
        this.removeStraddling(this.current, door);
        this.removeStraddling(neighbour, 1 - door);
        this.recoverLostGifts();
        this.current.character.disconnectPortal();
        neighbour.character.disconnectPortal();
        this.current.interaction.remoteHeld = undefined;
        this.current.interaction.portalDoor = this.current.pickup.portalDoor = -1;
        this.releaseRendering(neighbour);
        neighbour.dispose();
        this.neighbour = undefined;
        this.connectionDoor = -1;
        this.version += 1;
        this.refreshHeldOwner();
        this.closingEntrance = false;
        const pending = this.pendingDoor;
        this.pendingDoor = -1;
        if (pending >= 0)
            this.requestDoor(pending, true);
    }
    removeStraddling(block, door) {
        const center = P.centers[door], aperture = new InteriorBounds(new Vector3(center.x - P.openingHalfWidth, 0, center.z - P.planeTolerance), new Vector3(center.x + P.openingHalfWidth, P.openingHeight, center.z + P.planeTolerance));
        for (let i = 0; i < block.bodies.registry.objects.length; i += 1)
            if (!block.bodies.isLost(i) && block.bodies.canDiscard(i) && block.bodies.registry.objects[i].released && block.bodies.bounds(i).intersects(aperture))
                block.bodies.remove(i);
        block.pickup.applyScene();
    }
    giftInSeam() {
        if (this.neighbour === undefined || this.connectionDoor < 0)
            return false;
        // A held gift may still belong to the previous block until its whole box has crossed.
        // Never archive/dispose that block underneath the active pickup spring.
        const remoteHeld = this.neighbour.bodies.held;
        if (remoteHeld >= 0 && !this.neighbour.bodies.canDiscard(remoteHeld))
            return true;
        for (let slot = 0; slot < 2; slot += 1) {
            const block = slot === 0 ? this.current : this.neighbour, door = slot === 0 ? this.connectionDoor : 1 - this.connectionDoor;
            const center = P.centers[door], aperture = new InteriorBounds(new Vector3(center.x - P.openingHalfWidth, 0, center.z - P.planeTolerance), new Vector3(center.x + P.openingHalfWidth, P.openingHeight, center.z + P.planeTolerance));
            for (let i = 0; i < block.bodies.registry.objects.length; i += 1) {
                if (block.bodies.isLost(i) || block.bodies.canDiscard(i) || !block.bodies.collisionEnabled(i))
                    continue;
                if (block.bodies.registry.objects[i].released && block.bodies.bounds(i).intersects(aperture))
                    return true;
            }
        }
        return false;
    }
    configureSeam() {
        const other = this.neighbour;
        if (other === undefined)
            return;
        const current = this.current, door = this.connectionDoor;
        current.character.portalNeighbour = other.character;
        current.character.portalDoor = door;
        other.character.portalNeighbour = current.character;
        other.character.portalDoor = 1 - door;
        current.bodies.remoteOnly = false;
        other.bodies.remoteOnly = true;
        current.bodies.playerContactEnabled = true;
        current.interaction.portalDoor = current.pickup.portalDoor = door;
        other.interaction.portalDoor = other.pickup.portalDoor = 1 - door;
    }
    playerInSeam() { return this.connectionDoor >= 0 && (this.inSeam(this.camera.feet) || this.inSeam(this.camera.previousFeet)); }
    inSeam(feet) {
        const center = P.centers[this.connectionDoor], x = feet.x - center.x, y = feet.y - center.y, z = feet.z - center.z, radius = B.radius;
        return Math.abs(z) <= radius && Math.abs(x) < P.openingHalfWidth + radius && y < P.openingHeight && y + this.camera.capsuleHeight >= 0;
    }
    crossing(from, to, height, radius) {
        if (this.neighbour === undefined || this.connectionDoor < 0 || this.preparing || !this.current.doors.hasOpening(this.connectionDoor))
            return undefined;
        const center = P.centers[this.connectionDoor], normal = P.outward[this.connectionDoor], a = Vector3.dot(Vector3.subtract(from, center), normal), b = Vector3.dot(Vector3.subtract(to, center), normal);
        if (a > P.planeTolerance || b <= 0 || b <= a)
            return undefined;
        const amount = Math.max(0, Math.min(1, -a / (b - a))), x = from.x + (to.x - from.x) * amount, y = from.y + (to.y - from.y) * amount;
        return Math.abs(x - center.x) + radius <= P.openingHalfWidth && y >= -B.skin && y + height <= P.openingHeight ? amount : undefined;
    }
    move(feet, velocity, height, dt, snap) {
        const source = this.current.character, amount = this.crossing(feet, Vector3.add(feet, Vector3.multiply(velocity, dt)), height, B.radius);
        if (amount === undefined)
            return source.move(feet, velocity, height, dt, snap);
        if (this.closingEntrance) {
            // Until the door shuts, allow movement along the threshold, never back through it.
            return source.move(feet, new Vector3(velocity.x, velocity.y, 0), height, dt, snap);
        }
        const first = source.move(feet, velocity, height, dt * amount, snap);
        if (!first.valid)
            return first;
        const center = P.centers[this.connectionDoor], normal = P.outward[this.connectionDoor];
        if (Vector3.dot(Vector3.subtract(first.feet, center), normal) < -P.planeTolerance)
            return first;
        const offset = toNeighbour(this.connectionDoor), target = this.neighbour.character;
        target.beginStep();
        const remaining = target.move(Vector3.add(first.feet, offset), first.velocity, height, dt * (1 - amount), snap);
        if (!remaining.valid) {
            target.endStep();
            return first;
        }
        source.endStep();
        target.translateRecoveryFrom(source, offset);
        this.switchBlock(offset);
        return remaining;
    }
    switchBlock(offset) {
        const old = this.current, next = this.neighbour;
        next.doors.copyConnection(old.doors, this.connectionDoor, 1 - this.connectionDoor);
        this.neighbour = old;
        this.connectionDoor = 1 - this.connectionDoor;
        this.pendingDoor = -1;
        this.bind(next);
        this.camera.translate(offset);
        this.configureSeam();
        this.refreshHeldOwner();
        this.version += 1;
        if (this.choice !== undefined) {
            const choice = this.choice;
            this.choice = undefined;
            old.doors.holdOpenDoor = -1;
            this.memory.enterRoom(choice);
            this.closeEntrance();
        }
    }
    closeEntrance() {
        this.closingEntrance = true;
        this.pendingDoor = -1;
        this.current.doors.setOpen(this.connectionDoor, false);
    }
    refreshHeldOwner() {
        const remote = this.neighbour?.pickup;
        this.current.pickup.aimOffset = Vector3.zero;
        this.current.interaction.remoteHeld = remote?.holding === true ? remote : undefined;
        if (remote?.holding === true) {
            remote.aimOffset = toNeighbour(this.connectionDoor);
            this.camera.setRigidInteraction(remote);
        }
        else
            this.camera.setRigidInteraction(this.current.pickup);
    }
    stepObjects(dt, feet, height) {
        const other = this.neighbour, door = this.connectionDoor;
        if (other === undefined || door < 0 || this.preparing)
            return;
        const offset = toNeighbour(door), remoteFeet = Vector3.add(feet, offset);
        other.doors.copyConnection(this.current.doors, door, 1 - door);
        other.bodies.playerContactEnabled = this.playerInSeam();
        other.bodies.setPlayer(remoteFeet, height, Vector3.zero);
        other.bodies.step(dt, remoteFeet);
        this.transferObjects(this.current, other, door);
        this.transferObjects(other, this.current, 1 - door);
        other.pickup.applyScene();
        this.refreshHeldOwner();
    }
    transferObjects(source, destination, door) {
        const center = P.centers[door], normal = P.outward[door], offset = toNeighbour(door);
        for (let i = 0; i < source.bodies.registry.objects.length; i += 1) {
            const entry = source.bodies.registry.objects[i];
            if (source.bodies.isLost(i) || !entry.released)
                continue;
            const bounds = source.bodies.bounds(i), previous = entry.previousBounds, before = Vector3.multiply(Vector3.add(previous.min, previous.max), .5), after = Vector3.multiply(Vector3.add(bounds.min, bounds.max), .5);
            const a = Vector3.dot(Vector3.subtract(before, center), normal), b = Vector3.dot(Vector3.subtract(after, center), normal);
            if (b <= 0)
                entry.crossing = false;
            if (a <= 0 && b > 0 && b > a) {
                const t = -a / (b - a), x = before.x + (after.x - before.x) * t, y = before.y + (after.y - before.y) * t;
                entry.crossing = Math.abs(x - center.x) < P.openingHalfWidth && y >= 0 && y < P.openingHeight;
            }
            const minimum = normal.z > 0 ? bounds.min.z - center.z : center.z - bounds.max.z;
            if (!entry.crossing || minimum <= P.planeTolerance)
                continue;
            source.pickup.applyScene();
            source.saveObjects();
            const saved = source.state.objects.get(objectKey(entry.id));
            if (saved === undefined)
                throw new Error("Missing transferred body snapshot.");
            saved.owner = destination.state.id;
            saved.pose = new PhysicsTransform(PhysicsVector3.add(saved.pose.position, physicsVector(offset)), saved.pose.basis);
            saved.delta = Matrix.multiply(saved.delta, Matrix.createTranslation(offset));
            const target = destination.addObject(saved, entry, source.scene.interior);
            if (source.bodies.held === i)
                source.pickup.handTo(destination.pickup, target, offset);
            entry.owner = destination.state.id;
            entry.crossing = false;
            source.bodies.remove(i);
            source.pickup.applyScene();
        }
    }
    recoverLostGifts() {
        for (let q = 0; q < XMAS_QUESTS.length; q += 1) {
            if (this.memory.isDelivered(q))
                continue;
            const quest = XMAS_QUESTS[q], id = { block: quest.level, index: quest.giftIndex };
            let lost = false;
            for (let slot = 0; slot < 2; slot += 1) {
                const block = slot === 0 ? this.current : this.neighbour;
                if (block === undefined)
                    continue;
                const index = block.bodies.registry.find(id);
                if (index < 0)
                    continue;
                const entry = block.bodies.registry.objects[index];
                if (entry.owner === block.state.id && entry.released && block.bodies.isLost(index))
                    lost = true;
            }
            if (!lost)
                continue;
            this.store.forgetObject(id);
            const definition = this.content.definitions[id.index], saved = new InteriorObjectState(id, definition.name, id.block);
            saved.pose = transform(definition.shape);
            this.store.get(id.block).objects.set(objectKey(id), saved);
            for (let slot = 0; slot < 2; slot += 1) {
                const block = slot === 0 ? this.current : this.neighbour;
                if (block === undefined)
                    continue;
                const index = block.bodies.registry.find(id);
                if (block.state.id === id.block) {
                    block.addObject(saved, definition, this.content.scene, false);
                }
                else if (index >= 0) {
                    block.bodies.remove(index);
                    const entry = block.bodies.registry.objects[index];
                    entry.released = false;
                    entry.owner = id.block;
                }
                block.pickup.applyScene();
            }
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.camera.releaseMouse();
        this.camera.fps.portalMove = undefined;
        this.camera.fps.portalAfterStep = undefined;
        const neighbour = this.neighbour;
        this.current.character.disconnectPortal();
        neighbour?.character.disconnectPortal();
        try {
            if (neighbour !== undefined) {
                this.releaseRendering(neighbour);
                neighbour.dispose();
            }
        }
        finally {
            this.neighbour = undefined;
            this.releaseRendering(this.current);
            this.current.dispose();
            this.store.clear();
        }
    }
}
