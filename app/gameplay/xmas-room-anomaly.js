import { PhysicsBasis, PhysicsVector3 } from "@glooper/physics-web";
import { objectKey } from "../scene/interior/interior-block-state.js";
import { XmasMemoryPhase } from "./xmas-memory-game-state.js";
/** The paintings' collider axes are local horizontal, vertical and wall normal. */
function paintingBasis(basis, change) {
    if (change.kind === "reversed") {
        return new PhysicsBasis(PhysicsVector3.multiply(basis.right, -1), basis.forward, PhysicsVector3.multiply(basis.up, -1));
    }
    const c = Math.cos(change.radians), s = Math.sin(change.radians);
    return new PhysicsBasis(basis.transformDirection(new PhysicsVector3(c, s, 0)), basis.transformDirection(new PhysicsVector3(-s, c, 0)), basis.up).reorthogonalize();
}
/** Apply once after restoring the room, before rendering or capturing probes. */
export function applyRoomAnomaly(room) {
    const { memory, state, bodies, lights, pickup } = room;
    if (memory.phase !== XmasMemoryPhase.Collecting || !memory.route.needsDecision(state.id))
        return undefined;
    const objects = bodies.registry.objects;
    const find = (name) => objects.findIndex((entry, i) => entry.name === name && entry.id.block === state.id && entry.owner === state.id &&
        !state.objects.has(objectKey(entry.id)) && !entry.released && !bodies.isLost(i) && !(entry.isLamp && state.tableLampUnplugged));
    const change = memory.route.prepareRoom(state.id, name => find(name) >= 0);
    if (!change)
        return undefined;
    const index = find(change.object);
    if (change.kind === "missing") {
        bodies.collisionEnabled = i => i !== index;
        if (objects[index].isLamp)
            lights.hideTableLamp();
    }
    else {
        const original = bodies.bodies[index].state.transform.basis;
        bodies.orientAnchor(index, paintingBasis(original, change));
    }
    pickup.applyScene();
    return change;
}
