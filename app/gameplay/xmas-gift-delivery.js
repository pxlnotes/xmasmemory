import { XMAS_CONFIG as C } from "./xmas-memory-config.js";
import { XmasMemoryPhase } from "./xmas-memory-game-state.js";
/** Reads the existing rigid-body simulation; no parallel physics or trigger bodies. */
export class XmasGiftDelivery {
    update(block, playing) {
        const memory = block.memory, q = memory.quest;
        if (!playing || block.state.id !== C.home || memory.phase !== XmasMemoryPhase.Returning || q === undefined)
            return;
        const id = { block: q.level, index: q.giftIndex }, index = block.bodies.registry.find(id);
        if (index < 0 || block.bodies.isLost(index))
            return;
        const entry = block.bodies.registry.objects[index];
        if (entry.owner !== C.home || !entry.released)
            return;
        memory.markGiftHome(entry.id);
        const bounds = block.bodies.bounds(index);
        const x = (bounds.min.x + bounds.max.x) * .5 - C.treePosition.x, z = (bounds.min.z + bounds.max.z) * .5 - C.treePosition.z;
        if (x * x + z * z > C.deliveryRadius * C.deliveryRadius)
            return;
        // Proximity completes the quest once, even while carried. Physics and pose stay untouched.
        memory.deliver(id);
    }
}
