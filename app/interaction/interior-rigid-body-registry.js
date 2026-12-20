import { Matrix, Vector3 } from "@glooper/framework";
import { InteriorCollisionBox, InteriorCollisionWorld } from "../collision/interior-collision-world.js";
import { RIGID_CONFIG as C } from "./interior-rigid-body-config.js";
import { XMAS_CONFIG } from "../gameplay/xmas-memory-config.js";
export class InteriorRigidEntry {
    name;
    colliderIds;
    originalBoxes;
    shape;
    isLamp;
    id = { block: 0n, index: 0 };
    owner = 0n;
    lampUnplugged = false;
    crossing = false;
    transferredWhileLive = false;
    released = false;
    delta = Matrix.identity;
    previousBounds;
    constructor(name, colliderIds, originalBoxes, shape, isLamp) {
        this.name = name;
        this.colliderIds = colliderIds;
        this.originalBoxes = originalBoxes;
        this.shape = shape;
        this.isLamp = isLamp;
        this.previousBounds = shape.bounds;
    }
}
export function resolveCollider(data, name) {
    let found = -1;
    for (let i = 0; i < data.boxCount; i += 1)
        if (data.getBox(i).name === name) {
            if (found >= 0)
                throw new Error(`Duplicate collider: ${name}`);
            found = i;
        }
    if (found < 0)
        throw new Error(`Missing collider: ${name}`);
    return found;
}
export class InteriorRigidBodyRegistry {
    objects = [];
    colliderOwners = [];
    static resolveMoving(data, doors) {
        const result = doors.slice();
        for (let i = 0; i < C.pickupNames.length; i += 1) {
            const name = C.pickupNames[i];
            if (name.startsWith(XMAS_CONFIG.giftPrefix)) {
                let present = false;
                for (let j = 0; j < data.boxCount; j += 1)
                    if (data.getBox(j).name === name) {
                        present = true;
                        break;
                    }
                if (!present)
                    continue;
            }
            result.push(resolveCollider(data, name));
        }
        return result;
    }
    constructor(world, source) {
        for (let i = 0; i < world.count; i += 1)
            this.colliderOwners.push(-1);
        for (let n = 0; n < C.pickupNames.length; n += 1) {
            const name = C.pickupNames[n];
            if (name === C.lampShade)
                continue;
            if (name.startsWith(XMAS_CONFIG.giftPrefix)) {
                let present = false;
                for (let p = 0; p < source.parts.length; p += 1)
                    if (source.parts[p].name === name) {
                        present = true;
                        break;
                    }
                if (!present)
                    continue;
            }
            const lamp = name === C.lampBase, names = lamp ? [name, C.lampShade] : [name], ids = [], boxes = [];
            for (let p = 0; p < names.length; p += 1) {
                let id = -1, parts = 0;
                for (let i = 0; i < world.count; i += 1)
                    if (world.getBox(i).name === names[p])
                        id = i;
                for (let i = 0; i < source.parts.length; i += 1)
                    if (source.parts[i].name === names[p])
                        parts += 1;
                if (id < 0 || parts === 0)
                    throw new Error(`Missing pickup binding: ${names[p]}`);
                ids.push(id);
                boxes.push(world.getBox(id));
                this.colliderOwners[id] = this.objects.length;
            }
            let shape = boxes[0];
            if (lamp) {
                const min = Vector3.min(boxes[0].bounds.min, boxes[1].bounds.min), max = Vector3.max(boxes[0].bounds.max, boxes[1].bounds.max);
                shape = new InteriorCollisionBox(name, Vector3.multiply(Vector3.add(min, max), .5), Vector3.unitX, Vector3.unitY, Vector3.unitZ, Vector3.multiply(Vector3.subtract(max, min), .5));
            }
            this.objects.push(new InteriorRigidEntry(name, ids, boxes, shape, lamp));
        }
        this.setOriginalIds(0n);
    }
    setOriginalIds(block) {
        let index = 0;
        for (let n = 0; n < C.pickupNames.length; n += 1) {
            const name = C.pickupNames[n];
            if (name === C.lampShade)
                continue;
            for (let i = 0; i < this.objects.length; i += 1)
                if (this.objects[i].name === name) {
                    this.objects[i].id = { block, index };
                    this.objects[i].owner = block;
                    break;
                }
            index += 1;
        }
    }
    find(id) { for (let i = 0; i < this.objects.length; i += 1) {
        const value = this.objects[i].id;
        if (value.block === id.block && value.index === id.index)
            return i;
    } return -1; }
    append(entry, world) {
        const id = this.objects.length;
        this.objects.push(entry);
        while (this.colliderOwners.length < world.count)
            this.colliderOwners.push(-1);
        for (let i = 0; i < entry.colliderIds.length; i += 1)
            this.colliderOwners[entry.colliderIds[i]] = id;
        return id;
    }
}
