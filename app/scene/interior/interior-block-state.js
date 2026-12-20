import { Matrix } from "@glooper/framework";
import { PhysicsTransform, PhysicsVector3 } from "@glooper/physics-web";
import { INTERACTION_CONFIG as C } from "../../interaction/interior-interaction-config.js";
import { XMAS_CONFIG } from "../../gameplay/xmas-memory-config.js";
export function objectKey(id) { return `${id.block}/${id.index}`; }
/** CPU-only archive: no live physics bodies, render targets, content or callbacks. */
export class InteriorObjectState {
    id;
    name;
    owner;
    released = false;
    removed = false;
    lampUnplugged = false;
    sleeping = false;
    sleepTime = 0;
    delta = Matrix.identity;
    pose = PhysicsTransform.identity;
    linearVelocity = PhysicsVector3.zero;
    angularVelocity = PhysicsVector3.zero;
    frictionLinearVelocity = PhysicsVector3.zero;
    frictionAngularVelocity = PhysicsVector3.zero;
    force = PhysicsVector3.zero;
    torque = PhysicsVector3.zero;
    constructor(id, name, owner) {
        this.id = id;
        this.name = name;
        this.owner = owner;
    }
}
export class InteriorBlockState {
    id;
    localTime = 0;
    fanAngle = 0;
    fanSpeed = 0;
    waterTime = 0;
    horrorTime = 0;
    flickerTimer = 0;
    flickerLevels = [];
    flickerTargets = [];
    flickerRandomState = 0;
    tableLampUnplugged = false;
    switches = [];
    objects = new Map();
    constructor(id) {
        this.id = id;
        for (let i = 0; i < C.actionCount; i += 1)
            this.switches.push(i === XMAS_CONFIG.initiallyEnabledLightGroup);
    }
    /** A rotated but untouched painting belongs to the attempt, not the room archive. */
    forgetTemporaryPose(id) {
        const key = objectKey(id), saved = this.objects.get(key);
        if (saved && saved.owner === this.id && !saved.released && !saved.removed)
            this.objects.delete(key);
    }
}
export class InteriorBlockStore {
    states = new Map();
    get(id) {
        let state = this.states.get(id);
        if (state === undefined) {
            state = new InteriorBlockState(id);
            this.states.set(id, state);
        }
        return state;
    }
    clear() { this.states.clear(); }
    forgetObject(id) {
        const key = objectKey(id), states = Array.from(this.states.values());
        for (let i = 0; i < states.length; i += 1)
            states[i].objects.delete(key);
    }
}
