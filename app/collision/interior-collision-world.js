import { Matrix, Vector3 } from "@glooper/framework";
import { COLLISION_CONFIG as C } from "./interior-collision-config.js";
export class InteriorBounds {
    min;
    max;
    constructor(min, max) {
        this.min = min;
        this.max = max;
    }
    intersects(b) {
        return this.min.x <= b.max.x && this.max.x >= b.min.x && this.min.y <= b.max.y && this.max.y >= b.min.y && this.min.z <= b.max.z && this.max.z >= b.min.z;
    }
    contains(b) {
        return this.min.x <= b.min.x && this.max.x >= b.max.x && this.min.y <= b.min.y && this.max.y >= b.max.y && this.min.z <= b.min.z && this.max.z >= b.max.z;
    }
    expand(amount) {
        const v = new Vector3(amount);
        return new InteriorBounds(Vector3.subtract(this.min, v), Vector3.add(this.max, v));
    }
    static between(a, b) { return new InteriorBounds(Vector3.min(a, b), Vector3.max(a, b)); }
}
export class InteriorCollisionBox {
    name;
    center;
    x;
    y;
    z;
    half;
    bounds;
    constructor(name, center, x, y, z, half) {
        this.name = name;
        this.center = center;
        this.x = x;
        this.y = y;
        this.z = z;
        this.half = half;
        const e = new Vector3(Math.abs(x.x) * half.x + Math.abs(y.x) * half.y + Math.abs(z.x) * half.z, Math.abs(x.y) * half.x + Math.abs(y.y) * half.y + Math.abs(z.y) * half.z, Math.abs(x.z) * half.x + Math.abs(y.z) * half.y + Math.abs(z.z) * half.z);
        this.bounds = new InteriorBounds(Vector3.subtract(center, e), Vector3.add(center, e));
    }
    local(point) { return this.direction(Vector3.subtract(point, this.center)); }
    direction(v) { return new Vector3(Vector3.dot(v, this.x), Vector3.dot(v, this.y), Vector3.dot(v, this.z)); }
    worldDirection(v) { return Vector3.add(Vector3.add(Vector3.multiply(this.x, v.x), Vector3.multiply(this.y, v.y)), Vector3.multiply(this.z, v.z)); }
}
/** Static grid with independent collision/visibility query caches. Moving IDs never enter the grid. */
class InteriorSpatialIndex {
    boxes;
    cells = new Map();
    stamps;
    stamp = 0;
    ids = [];
    cache;
    constructor(boxes, excluded) {
        this.boxes = boxes;
        this.stamps = new Float64Array(boxes.length);
        for (let i = 0; i < boxes.length; i += 1) {
            if (excluded[i])
                continue;
            const b = boxes[i].bounds;
            for (let x = Math.floor(b.min.x / C.cellSize); x <= Math.floor(b.max.x / C.cellSize); x += 1) {
                let ys = this.cells.get(x);
                if (ys === undefined) {
                    ys = new Map();
                    this.cells.set(x, ys);
                }
                for (let y = Math.floor(b.min.y / C.cellSize); y <= Math.floor(b.max.y / C.cellSize); y += 1) {
                    let zs = ys.get(y);
                    if (zs === undefined) {
                        zs = new Map();
                        ys.set(y, zs);
                    }
                    for (let z = Math.floor(b.min.z / C.cellSize); z <= Math.floor(b.max.z / C.cellSize); z += 1) {
                        let bucket = zs.get(z);
                        if (bucket === undefined) {
                            bucket = [];
                            zs.set(z, bucket);
                        }
                        bucket.push(i);
                    }
                }
            }
        }
    }
    query(bounds) {
        if (this.cache?.contains(bounds))
            return this.ids;
        const b = bounds.expand(C.cachePadding);
        this.cache = b;
        this.ids.length = 0;
        if (this.stamp === Number.MAX_SAFE_INTEGER) {
            this.stamps.fill(0);
            this.stamp = 0;
        }
        this.stamp += 1;
        for (let x = Math.floor(b.min.x / C.cellSize); x <= Math.floor(b.max.x / C.cellSize); x += 1) {
            const ys = this.cells.get(x);
            if (ys === undefined)
                continue;
            for (let y = Math.floor(b.min.y / C.cellSize); y <= Math.floor(b.max.y / C.cellSize); y += 1) {
                const zs = ys.get(y);
                if (zs === undefined)
                    continue;
                for (let z = Math.floor(b.min.z / C.cellSize); z <= Math.floor(b.max.z / C.cellSize); z += 1) {
                    const bucket = zs.get(z);
                    if (bucket === undefined)
                        continue;
                    for (let j = 0; j < bucket.length; j += 1) {
                        const id = bucket[j];
                        if (this.stamps[id] === this.stamp)
                            continue;
                        this.stamps[id] = this.stamp;
                        if (this.boxes[id].bounds.intersects(b))
                            this.ids.push(id);
                    }
                }
            }
        }
        this.ids.sort(numericOrder);
        return this.ids;
    }
}
function numericOrder(a, b) { return a - b; }
function equalVector(a, b) { return a.x === b.x && a.y === b.y && a.z === b.z; }
export class InteriorCollisionWorld {
    boxes = [];
    moving = [];
    movingIds;
    index;
    visibilityIndex;
    queryIds = [];
    visibilityIds = [];
    active = [];
    used = [];
    activeIds = [];
    usedIds = [];
    activeVersion = 0;
    geometryVersion = 0;
    minimumY;
    characterFilter;
    releasedBody;
    get count() { return this.boxes.length; }
    get activeCount() { return this.activeIds.length; }
    getBox(id) { const b = this.boxes[id]; if (b === undefined)
        throw new RangeError("Invalid collision ID."); return b; }
    isActive(id) { return this.active[id] === true; }
    blocksCharacter(id) { return this.characterFilter?.(id) ?? true; }
    isReleasedBody(id) { return this.releasedBody?.(id) ?? false; }
    constructor(data, movingIds = []) {
        this.movingIds = movingIds.slice();
        let minimum = Infinity;
        for (let i = 0; i < data.boxCount; i += 1) {
            const s = data.getBox(i), m = s.world;
            let x = new Vector3(m.m11, m.m12, m.m13), y = new Vector3(m.m21, m.m22, m.m23), z = new Vector3(m.m31, m.m32, m.m33);
            const sx = x.length(), sy = y.length(), sz = z.length();
            if (!InteriorCollisionWorld.finite(x) || !InteriorCollisionWorld.finite(y) || !InteriorCollisionWorld.finite(z) || sx <= 0 || sy <= 0 || sz <= 0)
                throw new Error(`Invalid collision axes: ${s.name}`);
            x = Vector3.divide(x, sx);
            y = Vector3.divide(y, sy);
            z = Vector3.divide(z, sz);
            if (Math.abs(Vector3.dot(x, y)) > C.axisTolerance || Math.abs(Vector3.dot(x, z)) > C.axisTolerance || Math.abs(Vector3.dot(y, z)) > C.axisTolerance)
                throw new Error(`Non-orthogonal collider: ${s.name}`);
            const b = new InteriorCollisionBox(s.name, Vector3.transform(s.center, m), x, y, z, new Vector3(s.size.x * sx * .5, s.size.y * sy * .5, s.size.z * sz * .5));
            if (!InteriorCollisionWorld.finite(b.bounds.min) || !InteriorCollisionWorld.finite(b.bounds.max))
                throw new Error(`Non-finite collider: ${s.name}`);
            this.boxes.push(b);
            minimum = Math.min(minimum, b.bounds.min.y);
        }
        if (this.count === 0)
            throw new Error("Interior FPS requires exported box colliders.");
        for (let i = 0; i < this.movingIds.length; i += 1) {
            const id = this.movingIds[i];
            if (!Number.isInteger(id) || id < 0 || id >= this.count || this.moving[id])
                throw new Error("Invalid moving collider registration.");
            this.moving[id] = true;
        }
        this.minimumY = minimum;
        this.index = new InteriorSpatialIndex(this.boxes, this.moving);
        this.visibilityIndex = new InteriorSpatialIndex(this.boxes, this.moving);
    }
    static finite(v) { return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z); }
    static transformBox(b, m) {
        return new InteriorCollisionBox(b.name, Vector3.transform(b.center, m), this.rotate(b.x, m), this.rotate(b.y, m), this.rotate(b.z, m), b.half.clone());
    }
    static rotate(v, m) { return new Vector3(v.x * m.m11 + v.y * m.m21 + v.z * m.m31, v.x * m.m12 + v.y * m.m22 + v.z * m.m32, v.x * m.m13 + v.y * m.m23 + v.z * m.m33); }
    appendMoving(box) { const id = this.count; this.boxes.push(box); this.moving[id] = true; this.movingIds.push(id); this.geometryVersion += 1; return id; }
    setMovingBox(id, b) {
        const old = this.getBox(id);
        if (!this.moving[id] || b.name !== old.name || !InteriorCollisionWorld.finite(b.center) || !InteriorCollisionWorld.finite(b.x) || !InteriorCollisionWorld.finite(b.y) ||
            !InteriorCollisionWorld.finite(b.z) || !InteriorCollisionWorld.finite(b.bounds.min) || !InteriorCollisionWorld.finite(b.bounds.max))
            throw new Error("Invalid moving collider update.");
        if (equalVector(old.center, b.center) && equalVector(old.x, b.x) && equalVector(old.y, b.y) && equalVector(old.z, b.z) && equalVector(old.half, b.half))
            return;
        this.boxes[id] = b;
        this.geometryVersion += 1;
    }
    beginStep() { for (let i = 0; i < this.usedIds.length; i += 1)
        this.used[this.usedIds[i]] = false; this.usedIds.length = 0; }
    query(bounds) {
        const ids = this.combine(this.index.query(bounds), bounds, this.queryIds);
        for (let i = 0; i < ids.length; i += 1) {
            const id = ids[i];
            if (this.used[id])
                continue;
            this.used[id] = true;
            this.usedIds.push(id);
        }
        return ids;
    }
    queryVisibility(bounds) { return this.combine(this.visibilityIndex.query(bounds), bounds, this.visibilityIds); }
    combine(stationary, bounds, out) {
        out.length = stationary.length;
        for (let i = 0; i < stationary.length; i += 1)
            out[i] = stationary[i];
        for (let i = 0; i < this.movingIds.length; i += 1) {
            const id = this.movingIds[i];
            if (this.boxes[id].bounds.intersects(bounds))
                out.push(id);
        }
        out.sort(numericOrder);
        return out;
    }
    publish() {
        let changed = this.activeIds.length !== this.usedIds.length;
        if (!changed)
            for (let i = 0; i < this.usedIds.length; i += 1)
                if (!this.active[this.usedIds[i]]) {
                    changed = true;
                    break;
                }
        if (!changed)
            return;
        for (let i = 0; i < this.activeIds.length; i += 1)
            this.active[this.activeIds[i]] = false;
        this.activeIds.length = this.usedIds.length;
        for (let i = 0; i < this.usedIds.length; i += 1) {
            const id = this.usedIds[i];
            this.activeIds[i] = id;
            this.active[id] = true;
        }
        this.activeVersion += 1;
    }
    deactivate() { this.beginStep(); this.publish(); }
}
