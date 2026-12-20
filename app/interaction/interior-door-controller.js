import { Matrix, Vector3 } from "@glooper/framework";
import { InteriorBounds, InteriorCollisionBox, InteriorCollisionWorld } from "../collision/interior-collision-world.js";
import { InteriorCapsuleQueries } from "../collision/interior-capsule-queries.js";
import { InteriorDoorQueries, doorPose } from "../collision/interior-door-queries.js";
import { resolveCollider } from "./interior-rigid-body-registry.js";
import { DOOR_CONFIG as C } from "./interior-interaction-config.js";
export class InteriorDoorController {
    world;
    ids;
    closed = [];
    poses = [];
    radii = [];
    sweepBounds = [];
    angles = new Float64Array(C.count);
    starts = new Float64Array(C.count);
    elapsed = new Float64Array(C.count);
    duration = new Float64Array(C.count);
    open = [];
    openSeconds = new Float64Array(C.count);
    moving = [];
    settledVersions = new Float64Array(C.count);
    renderItems = [];
    renderDoors = [];
    renderClosed = [];
    renderSettled = new Float64Array(C.count);
    renderVersion = -1;
    scene;
    rigidBodies;
    poseVersion = 0;
    holdOpenDoor = -1;
    closingBlocked;
    closingStep;
    static resolveColliders(data) { const result = []; for (let i = 0; i < C.names.length; i += 1)
        result.push(resolveCollider(data, C.names[i])); return result; }
    constructor(world, ids) {
        this.world = world;
        this.ids = ids;
        if (ids.length !== C.count * C.parts)
            throw new Error("Invalid door assembly count.");
        for (let d = 0; d < C.count; d += 1) {
            const pivot = C.pivots[d], parts = [];
            let minY = Infinity, maxY = -Infinity, radius = 0;
            for (let p = 0; p < C.parts; p += 1) {
                const box = world.getBox(ids[d * C.parts + p]);
                parts.push(box);
                minY = Math.min(minY, box.bounds.min.y);
                maxY = Math.max(maxY, box.bounds.max.y);
                for (let i = 0; i < 8; i += 1) {
                    const point = Vector3.add(box.center, box.worldDirection(new Vector3((i & 1) === 0 ? -box.half.x : box.half.x, (i & 2) === 0 ? -box.half.y : box.half.y, (i & 4) === 0 ? -box.half.z : box.half.z)));
                    const x = point.x - pivot.x, z = point.z - pivot.z;
                    radius = Math.max(radius, Math.sqrt(x * x + z * z));
                }
            }
            this.closed.push(parts);
            this.poses.push(Matrix.identity);
            this.radii.push(radius);
            this.open.push(false);
            this.moving.push(false);
            this.sweepBounds.push(new InteriorBounds(new Vector3(pivot.x - radius, minY, pivot.z - radius), new Vector3(pivot.x + radius, maxY, pivot.z + radius)));
        }
    }
    getPose(door) { return this.poses[door]; }
    getSettledVersion(door) { return this.settledVersions[door]; }
    isOpenRequested(door) { return this.open[door] === true; }
    isClosed(door) { return this.angles[door] === 0 && !this.open[door]; }
    hasOpening(door) { return this.angles[door] !== 0; }
    attachScene(scene) {
        if (this.scene !== undefined)
            throw new Error("Door scene is already attached.");
        const counts = new Int32Array(C.names.length);
        for (let i = 0; i < scene.items.length; i += 1) {
            const item = scene.items[i], name = scene.interior.parts[item.interiorIndex].name, source = C.names.indexOf(name);
            if (source < 0)
                continue;
            counts[source] = counts[source] + 1;
            this.renderItems.push(i);
            this.renderDoors.push(Math.floor(source / C.parts));
            this.renderClosed.push(item.world.clone());
        }
        for (let i = 0; i < counts.length; i += 1)
            if (counts[i] === 0)
                throw new Error(`Missing door mesh: ${C.names[i]}`);
        this.scene = scene;
        this.applyScene();
    }
    applyScene() {
        if (this.scene === undefined)
            return;
        for (let i = 0; i < this.renderItems.length; i += 1) {
            const door = this.renderDoors[i], item = this.renderItems[i];
            if (this.renderVersion !== this.poseVersion)
                this.scene.setWorld(item, Matrix.multiply(this.renderClosed[i], this.poses[door]), true);
            if (this.renderSettled[door] !== this.settledVersions[door])
                this.scene.markGeometrySettled(item);
        }
        this.renderVersion = this.poseVersion;
        this.renderSettled.set(this.settledVersions);
    }
    setOpen(door, open) {
        if (!Number.isInteger(door) || door < 0 || door >= C.count)
            throw new RangeError("Invalid door.");
        if (open)
            for (let other = 0; other < C.count; other += 1)
                if (other !== door)
                    this.setTarget(other, false);
        this.setTarget(door, open);
    }
    tryCloseImmediately(door, previousFeet, feet, height) {
        if (this.closingBlocked?.(door))
            return false;
        const parts = this.closed[door], pivot = C.pivots[door], radius = this.radii[door];
        if (this.sweepBounds[door].intersects(InteriorCapsuleQueries.bounds(previousFeet, feet, height)) && InteriorDoorQueries.safeAngle(parts, pivot, radius, this.angles[door], 0, previousFeet, feet, height) !== 0)
            return false;
        if (this.rigidBodies !== undefined && InteriorDoorQueries.safePropAngle(parts, pivot, radius, this.angles[door], 0, this.rigidBodies, true) !== 0)
            return false;
        this.closingStep?.(door, 0);
        this.open[door] = false;
        this.openSeconds[door] = this.angles[door] = this.starts[door] = this.elapsed[door] = this.duration[door] = 0;
        this.publish(door);
        this.moving[door] = false;
        this.settledVersions[door] = this.settledVersions[door] + 1;
        this.applyScene();
        return true;
    }
    clearClosingProps(door, target) { if (this.rigidBodies !== undefined)
        InteriorDoorQueries.safePropAngle(this.closed[door], C.pivots[door], this.radii[door], this.angles[door], target, this.rigidBodies, true); }
    setTarget(door, open) { if (this.open[door] === open)
        return; this.open[door] = open; this.openSeconds[door] = 0; this.restart(door); }
    restart(door) { this.starts[door] = this.angles[door]; this.elapsed[door] = 0; const target = this.open[door] ? C.openAngle : 0; this.duration[door] = C.travelSeconds * Math.abs(target - this.angles[door]) / Math.abs(C.openAngle); }
    stop(door) { if (!this.moving[door])
        return; this.moving[door] = false; this.settledVersions[door] = this.settledVersions[door] + 1; }
    suspend() { for (let d = 0; d < C.count; d += 1)
        this.stop(d); }
    step(dt, previousFeet, feet, height) {
        const player = InteriorCapsuleQueries.bounds(previousFeet, feet, height);
        for (let d = 0; d < C.count; d += 1) {
            if (d !== this.holdOpenDoor && this.open[d] && this.angles[d] === C.openAngle) {
                this.openSeconds[d] = this.openSeconds[d] + dt;
                if (this.openSeconds[d] >= C.autoCloseSeconds)
                    this.setTarget(d, false);
            }
            const target = this.open[d] ? C.openAngle : 0;
            if (this.angles[d] === target) {
                this.stop(d);
                continue;
            }
            if (!this.open[d] && this.closingBlocked?.(d)) {
                this.stop(d);
                this.restart(d);
                continue;
            }
            this.elapsed[d] = Math.min(this.duration[d], this.elapsed[d] + dt);
            const t = this.duration[d] > 0 ? this.elapsed[d] / this.duration[d] : 1;
            const requested = t >= 1 ? target : this.starts[d] + (target - this.starts[d]) * (t * t * (3 - 2 * t)), parts = this.closed[d], pivot = C.pivots[d], radius = this.radii[d];
            let safe = this.sweepBounds[d].intersects(player) ? InteriorDoorQueries.safeAngle(parts, pivot, radius, this.angles[d], requested, previousFeet, feet, height) : requested;
            if (this.rigidBodies !== undefined)
                safe = InteriorDoorQueries.safePropAngle(parts, pivot, radius, this.angles[d], safe, this.rigidBodies, !this.open[d]);
            if (!this.open[d])
                this.closingStep?.(d, safe);
            if (safe !== this.angles[d]) {
                this.angles[d] = safe;
                this.publish(d);
                this.moving[d] = true;
            }
            if (safe !== requested) {
                this.stop(d);
                this.restart(d);
            }
            else if (safe === target)
                this.stop(d);
        }
    }
    publish(door) {
        this.poses[door] = doorPose(C.pivots[door], this.angles[door]);
        for (let p = 0; p < C.parts; p += 1)
            this.world.setMovingBox(this.ids[door * C.parts + p], InteriorCollisionWorld.transformBox(this.closed[door][p], this.poses[door]));
        this.poseVersion += 1;
    }
    copyConnection(source, sourceDoor, destinationDoor) {
        const d = destinationDoor, s = sourceDoor, changed = this.angles[d] !== source.angles[s];
        this.angles[d] = source.angles[s];
        this.starts[d] = source.starts[s];
        this.elapsed[d] = source.elapsed[s];
        this.duration[d] = source.duration[s];
        this.open[d] = source.open[s];
        this.openSeconds[d] = source.openSeconds[s];
        this.moving[d] = source.moving[s];
        this.settledVersions[d] = source.settledVersions[s];
        if (changed)
            this.publish(d);
        this.applyScene();
    }
}
