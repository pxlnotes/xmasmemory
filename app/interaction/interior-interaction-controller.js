import { Matrix, Vector3, Keyboard } from "@glooper/framework";
import { InteriorBounds, InteriorCollisionBox } from "../collision/interior-collision-world.js";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "../scene/interior/interior-christmas-config.js";
import { INTERACTION_CONFIG as C } from "./interior-interaction-config.js";
import { RIGID_CONFIG as R } from "./interior-rigid-body-config.js";
import { interactionHit } from "./interior-interaction-ray.js";
import { interactionReach } from "../scene/interior/interior-portal-config.js";
const treeAction = R.pickupAction + 1;
export class InteriorInteractionController {
    world;
    doors;
    localRigid;
    treeFocus;
    todoOpen = false;
    targets = [];
    actions = [];
    enabled = [];
    armed = false;
    canActivate = () => true;
    focusedAction = -1;
    reticleVisible = false;
    remoteHeld;
    portalDoor = -1;
    constructor(world, doors, localRigid) {
        this.world = world;
        this.doors = doors;
        this.localRigid = localRigid;
        for (let i = 0; i < C.actionCount; i += 1)
            this.enabled.push(i < C.lightGroupCount);
        for (let i = 0; i < world.count; i += 1) {
            const box = world.getBox(i);
            this.actions.push(-1);
            if (box.name !== TREE.trunkColliderName)
                continue;
            // Only the home block has a tree. Give its branches a wider aim area, not a larger physics body.
            this.actions[i] = treeAction;
            this.treeFocus = new InteriorCollisionBox(box.name, Vector3.add(TREE.position, new Vector3(0, 1.1, 0)), box.x, box.y, box.z, new Vector3(.35, .9, .35));
        }
        for (let t = 0; t < C.targetNames.length; t += 1) {
            let found = -1;
            for (let i = 0; i < world.count; i += 1)
                if (world.getBox(i).name === C.targetNames[t]) {
                    if (found >= 0)
                        throw new Error(`Duplicate interaction collider: ${C.targetNames[t]}`);
                    found = i;
                }
            if (found < 0)
                throw new Error(`Missing interaction collider: ${C.targetNames[t]}`);
            this.targets.push(found);
            this.actions[found] = C.targetActions[t];
        }
    }
    get rigid() { return this.remoteHeld?.holding === true ? this.remoteHeld : this.localRigid; }
    saveSwitches() { return this.enabled.slice(); }
    restoreSwitches(source) { if (source.length !== this.enabled.length)
        throw new Error("Invalid switch snapshot."); for (let i = 0; i < source.length; i += 1)
        this.enabled[i] = source[i]; this.armed = false; this.focusedAction = -1; }
    isEnabled(action) { return action >= C.firstDoorAction ? this.doors.isOpenRequested(action - C.firstDoorAction) : this.enabled[action] === true; }
    get prompt() {
        if (this.todoOpen)
            return "E - CLOSE TO-DO LIST";
        if (this.focusedAction === treeAction)
            return "E - OPEN TO-DO LIST";
        if (this.rigid.holding)
            return R.holdingPrompt;
        if (this.focusedAction === R.pickupAction)
            return R.pickupPrompt;
        if (this.focusedAction < 0)
            return "";
        if (this.focusedAction >= C.firstDoorAction)
            return this.isEnabled(this.focusedAction) ? C.doorClose : C.doorOpen;
        if (this.focusedAction === C.fanAction)
            return this.enabled[this.focusedAction] ? C.fanOff : C.fanOn;
        return this.enabled[this.focusedAction] ? C.lightOff : C.lightOn;
    }
    update(camera, active, menuOpen) {
        const down = Keyboard.isKeyDown(C.useKey), rigid = this.rigid;
        rigid.updateFrame(camera, active, menuOpen || this.todoOpen, down);
        this.reticleVisible = active && !menuOpen;
        this.focusedAction = -1;
        if (!this.reticleVisible) {
            this.armed = false;
            this.todoOpen = false;
            return -1;
        }
        const pose = Matrix.invert(camera.view), origin = new Vector3(pose.m41, pose.m42, pose.m43), direction = Vector3.normalize(new Vector3(-pose.m31, -pose.m32, -pose.m33));
        let nearest = C.reach;
        if (this.todoOpen) {
            const distance = Vector3.subtract(origin, this.treeFocus.center).lengthSquared();
            if ((down && this.armed) || distance > (C.reach + .65) ** 2)
                this.todoOpen = false;
            this.armed = !down;
            if (this.todoOpen)
                this.focusedAction = treeAction;
            return -1;
        }
        const localReach = interactionReach(this.portalDoor, origin, direction, nearest);
        for (let i = 0; i < this.targets.length; i += 1) {
            const id = this.targets[i];
            if (!this.canActivate(this.actions[id]))
                continue;
            const limit = this.actions[id] === C.firstDoorAction + this.portalDoor ? nearest : Math.min(nearest, localReach), distance = interactionHit(this.world.getBox(id), origin, direction, limit);
            if (distance !== undefined) {
                nearest = distance;
                this.focusedAction = this.actions[id];
            }
        }
        const pickup = rigid.findTarget(origin, direction, nearest);
        if (pickup !== undefined) {
            nearest = pickup.distance;
            this.focusedAction = R.pickupAction;
        }
        if (this.treeFocus && this.focusedAction < 0 && !rigid.holding) {
            const hit = interactionHit(this.treeFocus, origin, direction, localReach);
            if (hit !== undefined) {
                nearest = hit;
                this.focusedAction = treeAction;
            }
        }
        if (this.focusedAction >= 0) {
            const ids = this.world.queryVisibility(InteriorBounds.between(origin, Vector3.add(origin, Vector3.multiply(direction, nearest))));
            for (let i = 0; i < ids.length; i += 1) {
                const id = ids[i];
                if (this.actions[id] === this.focusedAction || !this.world.blocksCharacter(id))
                    continue;
                const distance = interactionHit(this.world.getBox(id), origin, direction, nearest);
                if (distance !== undefined && distance < nearest - C.occlusionTolerance) {
                    this.focusedAction = -1;
                    break;
                }
            }
        }
        if (rigid.holding)
            this.focusedAction = R.pickupAction;
        if (!down) {
            this.armed = true;
            return -1;
        }
        if (!this.armed)
            return -1;
        this.armed = false;
        if (this.focusedAction < 0)
            return -1;
        if (rigid.holding) {
            rigid.drop();
            return -1;
        }
        if (this.focusedAction === R.pickupAction) {
            rigid.pick(pickup?.index ?? -1);
            return -1;
        }
        if (this.focusedAction === treeAction) {
            this.todoOpen = true;
            return -1;
        }
        if (!this.canActivate(this.focusedAction))
            return -1;
        if (this.focusedAction < C.firstDoorAction)
            this.enabled[this.focusedAction] = !this.enabled[this.focusedAction];
        return this.focusedAction;
    }
}
