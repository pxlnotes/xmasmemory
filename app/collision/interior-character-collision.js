import { Vector3 } from "@glooper/framework";
import { COLLISION_CONFIG as C } from "./interior-collision-config.js";
import { InteriorBounds, InteriorCollisionBox, InteriorCollisionWorld } from "./interior-collision-world.js";
import { InteriorCapsuleQueries as Q, InteriorSweepHit } from "./interior-capsule-queries.js";
import { INTERIOR_PORTAL_CONFIG as P, toNeighbour, sameSeamPart } from "../scene/interior/interior-portal-config.js";
export class InteriorCharacterCollision {
    world;
    safeFeet = Vector3.zero;
    safeHeight = 0;
    hasSafe = false;
    boxes = [];
    released = [];
    hit = new InteriorSweepHit();
    candidateHit = new InteriorSweepHit();
    normal = Vector3.zero;
    normals = [];
    portalNeighbour;
    portalDoor = -1;
    cachedNeighbour;
    cachedDoor = -1;
    translatedSources = [];
    translatedBoxes = [];
    constructor(world) {
        this.world = world;
    }
    beginStep() { this.world.beginStep(); }
    endStep() { this.world.publish(); }
    deactivate() { this.world.deactivate(); }
    disconnectPortal() { this.portalNeighbour = undefined; this.portalDoor = -1; this.cachedNeighbour = undefined; this.cachedDoor = -1; this.translatedSources.length = this.translatedBoxes.length = 0; }
    translateRecoveryFrom(source, offset) {
        if (!this.hasSafe) {
            this.safeFeet = Vector3.add(source.safeFeet, offset);
            this.safeHeight = source.safeHeight;
            this.hasSafe = source.hasSafe;
        }
    }
    queryBoxes(bounds) {
        const neighbour = this.portalNeighbour, door = this.portalDoor;
        let seam = false, offset = Vector3.zero, normal = Vector3.zero, center = Vector3.zero;
        if (neighbour !== undefined && door >= 0) {
            center = P.centers[door];
            normal = P.outward[door];
            offset = toNeighbour(door);
            seam = bounds.min.x < center.x + P.openingHalfWidth && bounds.max.x > center.x - P.openingHalfWidth && bounds.min.y < P.openingHeight && bounds.max.y > 0 && bounds.min.z <= center.z + C.radius && bounds.max.z >= center.z - C.radius;
        }
        const ids = this.world.query(bounds);
        this.boxes.length = 0;
        this.released.length = 0;
        for (let i = 0; i < ids.length; i += 1) {
            const id = ids[i];
            if (!this.world.blocksCharacter(id))
                continue;
            const box = this.world.getBox(id);
            if (seam && this.whollyOutside(box, center, normal.z))
                continue;
            this.boxes.push(box);
            this.released.push(this.world.isReleasedBody(id));
        }
        if (seam && neighbour !== undefined) {
            if (this.cachedNeighbour !== neighbour || this.cachedDoor !== door) {
                this.translatedSources.length = this.translatedBoxes.length = 0;
                this.cachedNeighbour = neighbour;
                this.cachedDoor = door;
            }
            const other = neighbour.world.query(new InteriorBounds(Vector3.add(bounds.min, offset), Vector3.add(bounds.max, offset)));
            for (let i = 0; i < other.length; i += 1) {
                const id = other[i];
                if (!neighbour.world.blocksCharacter(id))
                    continue;
                const source = neighbour.world.getBox(id);
                if (this.translatedSources[id] !== source) {
                    this.translatedSources[id] = source;
                    this.translatedBoxes[id] = new InteriorCollisionBox(source.name, Vector3.subtract(source.center, offset), source.x, source.y, source.z, source.half);
                }
                const box = this.translatedBoxes[id];
                if (this.whollyOutside(box, center, -normal.z))
                    continue;
                let duplicate = false;
                for (let existing = 0; existing < this.boxes.length; existing += 1)
                    if (sameSeamPart(this.boxes[existing].name, box.name)) {
                        duplicate = true;
                        break;
                    }
                if (duplicate)
                    continue;
                this.boxes.push(box);
                this.released.push(neighbour.world.isReleasedBody(id));
            }
        }
        return this.boxes;
    }
    whollyOutside(box, center, normalZ) { return (normalZ > 0 ? box.bounds.min.z - center.z : center.z - box.bounds.max.z) > P.planeTolerance; }
    hasFallen(feet) { return feet.y < this.world.minimumY - C.fallMargin; }
    tryEnter(eye, crouch) {
        this.beginStep();
        const height = crouch ? C.crouchHeight : C.standingHeight, down = new Vector3(0, -C.entryDistance, 0);
        if (!this.ray(eye, down, this.hit) || this.hit.normal.y < C.groundNormalY) {
            this.deactivate();
            return undefined;
        }
        const surface = Vector3.add(eye, Vector3.multiply(down, this.hit.amount)), elevation = (C.radius + C.skin) / this.hit.normal.y - C.radius;
        const feet = Vector3.add(surface, new Vector3(0, elevation + C.contactTolerance, 0)), newEye = Vector3.add(feet, new Vector3(0, height - C.eyeClearance, 0));
        if (!this.canOccupy(feet, height) || this.ray(eye, Vector3.subtract(newEye, eye), this.hit)) {
            this.deactivate();
            return undefined;
        }
        this.remember(feet, height);
        this.endStep();
        return { feet, height };
    }
    canOccupy(feet, height) {
        if (!InteriorCollisionWorld.finite(feet) || !Number.isFinite(height) || height < C.radius * 2)
            return false;
        if (feet.y < C.safetyFloorY + C.skin - C.contactTolerance)
            return false;
        const boxes = this.queryBoxes(Q.bounds(feet, feet, height));
        for (let i = 0; i < boxes.length; i += 1) {
            const d = Q.distance(boxes[i], feet, height, this.normal);
            if (!Number.isFinite(d) || d < C.radius + C.skin - C.contactTolerance)
                return false;
        }
        return true;
    }
    move(feet, velocity, height, seconds, allowSnap) {
        const invalid = () => ({ feet: feet.clone(), velocity: Vector3.zero, grounded: false, ceiling: false, valid: false });
        if (!this.canOccupy(feet, height) || !InteriorCollisionWorld.finite(velocity))
            return invalid();
        let current = feet.clone(), remaining = Vector3.multiply(velocity, seconds), grounded = false, ceiling = false;
        this.normals.length = 0;
        for (let iteration = 0; iteration < C.slideIterations; iteration += 1) {
            if (remaining.lengthSquared() === 0)
                break;
            if (!this.sweep(current, height, remaining, this.hit)) {
                current = Vector3.add(current, remaining);
                remaining = Vector3.zero;
                break;
            }
            const amount = this.hit.amount, normal = this.hit.normal.clone(), candidate = Vector3.add(current, Vector3.multiply(remaining, amount));
            if (!this.canOccupy(candidate, height))
                return invalid();
            current = candidate;
            if (normal.lengthSquared() === 0)
                break;
            this.normals.push(normal);
            grounded ||= normal.y >= C.groundNormalY;
            ceiling ||= normal.y < -C.contactTolerance;
            remaining = this.constrain(Vector3.multiply(remaining, 1 - amount));
            velocity = this.constrain(velocity);
        }
        if (allowSnap && !grounded && velocity.y <= 0) {
            const down = new Vector3(0, -C.groundSnap, 0);
            if (this.sweep(current, height, down, this.hit) && this.hit.normal.y >= C.groundNormalY) {
                const candidate = Vector3.add(current, Vector3.multiply(down, this.hit.amount)), normal = this.hit.normal.clone();
                if (this.canOccupy(candidate, height)) {
                    current = candidate;
                    grounded = true;
                    const into = Vector3.dot(velocity, normal);
                    if (into < 0)
                        velocity = Vector3.subtract(velocity, Vector3.multiply(normal, into));
                }
            }
        }
        if (!this.canOccupy(current, height))
            return invalid();
        if (grounded)
            this.remember(current, height);
        return { feet: current, velocity: velocity.clone(), grounded, ceiling, valid: true };
    }
    tryRecover() {
        this.beginStep();
        const feet = this.safeFeet.clone(), height = this.safeHeight;
        if (!this.hasSafe || !this.canOccupy(feet, height) || !this.sweep(feet, height, new Vector3(0, -C.groundSnap, 0), this.hit) || this.hit.normal.y < C.groundNormalY) {
            this.deactivate();
            return undefined;
        }
        this.endStep();
        return { feet, height };
    }
    remember(feet, height) { this.safeFeet = feet.clone(); this.safeHeight = height; this.hasSafe = true; }
    resolveBodyOverlap(feet, height) {
        let current = feet.clone();
        for (let pass = 0; pass < C.bodyCorrectionIterations; pass += 1) {
            let correction = Vector3.zero;
            const boxes = this.queryBoxes(Q.bounds(current, current, height));
            for (let i = 0; i < boxes.length; i += 1) {
                if (!this.released[i])
                    continue;
                const distance = Q.distance(boxes[i], current, height, this.normal), depth = C.radius + C.skin - distance;
                if (depth > C.contactTolerance && this.normal.lengthSquared() > .5) {
                    correction = Vector3.multiply(this.normal, depth + C.contactTolerance);
                    break;
                }
            }
            // Released objects must not push the capsule through the floor between movement steps.
            if (correction.y < 0)
                correction.y = Math.max(correction.y, Math.min(0, C.safetyFloorY + C.skin - current.y));
            if (correction.lengthSquared() === 0)
                break;
            let blocked = false;
            const fixed = this.queryBoxes(Q.bounds(current, Vector3.add(current, correction), height));
            for (let i = 0; i < fixed.length; i += 1) {
                if (this.released[i])
                    continue;
                if (Q.sweep(fixed[i], current, height, correction, this.hit)) {
                    blocked = true;
                    break;
                }
            }
            if (blocked)
                break;
            current = Vector3.add(current, correction);
        }
        return current;
    }
    // All connected rooms share one horizontal plane. A nearer box (e.g. a threshold) still wins.
    hitSafetyFloor(startY, deltaY, out) {
        out.amount = 1;
        if (deltaY >= 0 || startY < C.safetyFloorY - C.contactTolerance || startY + deltaY > C.safetyFloorY)
            return false;
        out.amount = Math.max(0, (C.safetyFloorY - startY) / deltaY);
        out.normal.x = 0;
        out.normal.y = 1;
        out.normal.z = 0;
        return true;
    }
    sweep(feet, height, delta, out) {
        let found = this.hitSafetyFloor(feet.y - C.skin, delta.y, out);
        const boxes = this.queryBoxes(Q.bounds(feet, Vector3.add(feet, delta), height));
        for (let i = 0; i < boxes.length; i += 1) {
            if (!Q.sweep(boxes[i], feet, height, delta, this.candidateHit))
                continue;
            if (!found || this.candidateHit.amount < out.amount) {
                this.copyHit(out);
                found = true;
            }
        }
        return found;
    }
    ray(start, delta, out) {
        if (delta.lengthSquared() === 0)
            return false;
        let found = this.hitSafetyFloor(start.y, delta.y, out);
        const boxes = this.queryBoxes(InteriorBounds.between(start, Vector3.add(start, delta)));
        for (let i = 0; i < boxes.length; i += 1) {
            if (!Q.ray(boxes[i], start, delta, this.candidateHit))
                continue;
            if (!found || this.candidateHit.amount < out.amount) {
                this.copyHit(out);
                found = true;
            }
        }
        return found;
    }
    copyHit(out) { out.amount = this.candidateHit.amount; out.normal.x = this.candidateHit.normal.x; out.normal.y = this.candidateHit.normal.y; out.normal.z = this.candidateHit.normal.z; }
    constrain(value) {
        for (let pass = 0; pass < C.projectionIterations; pass += 1) {
            let changed = false;
            for (let i = 0; i < this.normals.length; i += 1) {
                const n = this.normals[i], into = Vector3.dot(value, n);
                if (into >= 0)
                    continue;
                value = Vector3.subtract(value, Vector3.multiply(n, into));
                changed = true;
            }
            if (!changed)
                return value;
        }
        for (let i = 0; i < this.normals.length; i += 1)
            if (Vector3.dot(value, this.normals[i]) < -C.contactTolerance)
                return Vector3.zero;
        return value;
    }
}
