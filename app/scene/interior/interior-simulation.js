import { Matrix, Vector3 } from "@glooper/framework";
import { applyRoomAnomaly } from "../../gameplay/xmas-room-anomaly.js";
import { CameraRig } from "../../camera-rig.js";
import { CAMERA_CONFIG } from "../../camera-config.js";
import { InteriorCollisionBox, InteriorCollisionWorld } from "../../collision/interior-collision-world.js";
import { InteriorCharacterCollision } from "../../collision/interior-character-collision.js";
import { InteriorDoorController } from "../../interaction/interior-door-controller.js";
import { InteriorRigidBodyRegistry, InteriorRigidEntry } from "../../interaction/interior-rigid-body-registry.js";
import { InteriorRigidBodyWorld } from "../../interaction/interior-rigid-body-world.js";
import { InteriorRigidBodyInteraction } from "../../interaction/interior-rigid-body-interaction.js";
import { InteriorInteractionController } from "../../interaction/interior-interaction-controller.js";
import { InteriorLightController } from "../../interaction/interior-light-controller.js";
import { InteriorFanController } from "../../interaction/interior-fan-controller.js";
import { INTERACTION_CONFIG as C, DOOR_CONFIG } from "../../interaction/interior-interaction-config.js";
import { InteriorRenderScene } from "./interior-render-scene.js";
import { InteriorBlockState, InteriorObjectState, objectKey } from "./interior-block-state.js";
import { InteriorPart } from "./interior-export.js";
import { InteriorBoxCollider } from "./interior-collider-data.js";
import { INTERIOR_PORTAL_CONFIG as P } from "./interior-portal-config.js";
/** One live block's simulation composition; immutable assets remain owned by InteriorContent. */
export class InteriorSimulation {
    state;
    memory;
    scene;
    collision;
    doors;
    bodies;
    pickup;
    interaction;
    lights;
    fan;
    character;
    celebrationPrepared = false;
    anomaly;
    pendingDoor = -1;
    disposed = false;
    constructor(content, state, memory) {
        this.state = state;
        this.memory = memory;
        if (content.scene === undefined || content.materialAssets === undefined)
            throw new Error("Interior content must finish loading before simulation.");
        const source = content.createBlock(state.id);
        this.scene = new InteriorRenderScene(source, content.materialsForBlock(state.id));
        const doorIds = InteriorDoorController.resolveColliders(source.colliders);
        this.collision = new InteriorCollisionWorld(source.colliders, InteriorRigidBodyRegistry.resolveMoving(source.colliders, doorIds));
        this.character = new InteriorCharacterCollision(this.collision);
        const registry = new InteriorRigidBodyRegistry(this.collision, source);
        registry.setOriginalIds(state.id);
        this.bodies = new InteriorRigidBodyWorld(this.collision, registry);
        try {
            this.bodies.restoreBlockState(state);
            this.doors = new InteriorDoorController(this.collision, doorIds);
            this.doors.rigidBodies = this.bodies;
            this.doors.attachScene(this.scene);
            this.pickup = new InteriorRigidBodyInteraction(this.bodies, this.collision);
            this.pickup.attachScene(this.scene);
            this.interaction = new InteriorInteractionController(this.collision, this.doors, this.pickup);
            this.lights = new InteriorLightController(this.scene);
            this.fan = new InteriorFanController(this.scene);
            this.interaction.restoreSwitches(state.switches);
            this.pickup.lampUnplugged = state.tableLampUnplugged;
            this.pickup.applyScene();
            this.fan.restore(state.fanAngle, state.fanSpeed);
            for (let group = 0; group < C.lightGroupCount; group += 1)
                this.lights.setEnabled(group, state.switches[group]);
            if (state.tableLampUnplugged)
                this.lights.unplugTableLamp();
            const archived = Array.from(state.objects.values());
            for (let i = 0; i < archived.length; i += 1) {
                const saved = archived[i];
                if (saved.owner === state.id && !saved.removed && registry.find(saved.id) < 0)
                    this.addObject(saved, content.definitions[saved.id.index], content.scene, false);
            }
            this.anomaly = applyRoomAnomaly(this);
        }
        catch (error) {
            this.bodies.dispose();
            throw error;
        }
    }
    attachCamera(camera, window) { camera.configure(this.collision, this.doors, this.bodies); camera.setRigidInteraction(this.pickup); camera.startInFps(window); }
    update(camera, window, time, menuOpen = false) {
        const action = this.interaction.update(camera, window.isActive, menuOpen);
        if (action >= C.firstDoorAction) {
            const door = action - C.firstDoorAction;
            this.requestDoor(door, !this.doors.isOpenRequested(door), camera);
        }
        else if (action >= 0 && action < C.lightGroupCount)
            this.lights.setEnabled(action, this.interaction.isEnabled(action));
        if (this.pendingDoor >= 0 && window.isActive && !menuOpen)
            this.requestDoor(this.pendingDoor, true, camera);
        if (this.pickup.lampUnplugged)
            this.lights.unplugTableLamp();
        const changed = camera.update(window, time, menuOpen);
        this.fan.enabled = this.interaction.isEnabled(C.fanAction);
        this.fan.update(time.elapsedGameTimeMs / CAMERA_CONFIG.millisecondsPerSecond, window.isActive && !menuOpen);
        this.doors.applyScene();
        this.pickup.applyScene();
        return changed;
    }
    requestDoor(door, open, camera) {
        if (!open) {
            this.pendingDoor = -1;
            this.doors.setOpen(door, false);
            return;
        }
        for (let other = 0; other < DOOR_CONFIG.count; other += 1) {
            if (other === door || this.doors.isClosed(other))
                continue;
            this.doors.setOpen(other, false);
            if (!this.doors.tryCloseImmediately(other, camera.previousFeet, camera.feet, camera.capsuleHeight)) {
                this.pendingDoor = door;
                return;
            }
        }
        this.pendingDoor = -1;
        this.doors.setOpen(door, true);
    }
    saveObjects() {
        this.bodies.saveBlockState(this.state);
        const change = this.anomaly;
        if (!change || change.kind === "missing")
            return;
        const original = this.bodies.registry.objects.find(entry => entry.name === change.object && entry.id.block === this.state.id);
        if (original && !original.released)
            this.state.forgetTemporaryPose(original.id);
    }
    archive() {
        const switches = this.interaction.saveSwitches();
        for (let i = 0; i < switches.length; i += 1)
            this.state.switches[i] = switches[i];
        this.state.tableLampUnplugged = this.pickup.lampUnplugged;
        this.state.fanAngle = this.fan.angle;
        this.state.fanSpeed = this.fan.speed;
        this.saveObjects();
    }
    addObject(saved, definition, source, sourcePosesApplied = true) {
        this.pickup.applyScene();
        const registry = this.bodies.registry, existing = registry.find(saved.id);
        this.state.objects.set(objectKey(saved.id), saved);
        if (existing >= 0) {
            registry.objects[existing].transferredWhileLive = true;
            this.bodies.restoreObject(existing, saved);
            this.pickup.applyScene();
            return existing;
        }
        const prefix = `${P.transferredPrefix}${saved.id.block}/${saved.id.index}/`, boxes = [], ids = [], added = [];
        const originalDelta = sourcePosesApplied ? Matrix.invert(definition.delta) : Matrix.identity;
        for (let b = 0; b < definition.originalBoxes.length; b += 1) {
            const original = definition.originalBoxes[b], name = prefix + b;
            const box = new InteriorCollisionBox(name, original.center.clone(), original.x.clone(), original.y.clone(), original.z.clone(), original.half.clone());
            boxes.push(box);
            ids.push(this.collision.appendMoving(box));
            const world = new Matrix(box.x.x, box.x.y, box.x.z, 0, box.y.x, box.y.y, box.y.z, 0, box.z.x, box.z.y, box.z.z, 0, box.center.x, box.center.y, box.center.z, 1);
            this.scene.interior.colliders.addInstance(new InteriorBoxCollider(name, Vector3.zero, Vector3.multiply(box.half, 2), world));
            for (let p = 0; p < source.parts.length; p += 1) {
                const part = source.parts[p];
                if (part.name !== original.name)
                    continue;
                const copy = new InteriorPart(part.mesh, part.part, part.materialIndex, name);
                copy.world = Matrix.multiply(part.world, originalDelta);
                added.push(copy);
            }
        }
        if (added.length === 0)
            throw new Error("Missing transferred object geometry.");
        const first = this.scene.interior.parts.length;
        for (let p = 0; p < added.length; p += 1)
            this.scene.interior.parts.push(added[p]);
        const s = definition.shape, shape = new InteriorCollisionBox(prefix, s.center.clone(), s.x.clone(), s.y.clone(), s.z.clone(), s.half.clone());
        const entry = new InteriorRigidEntry(prefix, ids, boxes, shape, definition.isLamp);
        entry.id = { block: saved.id.block, index: saved.id.index };
        entry.owner = saved.owner;
        entry.released = saved.released;
        entry.transferredWhileLive = true;
        entry.lampUnplugged = saved.lampUnplugged;
        const index = registry.append(entry, this.collision);
        this.bodies.appendBody(index);
        this.bodies.restoreObject(index, saved);
        this.scene.appendInteriorParts(first, entry.delta);
        this.pickup.attachScene(this.scene, true);
        this.pickup.applyScene();
        return index;
    }
    dispose() { if (this.disposed)
        return; this.disposed = true; this.archive(); this.pickup.suspend(true); this.doors.suspend(); this.collision.deactivate(); this.bodies.dispose(); }
}
