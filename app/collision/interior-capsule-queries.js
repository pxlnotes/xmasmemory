import { Vector3 } from "@glooper/framework";
import { InteriorBounds, InteriorCollisionBox } from "./interior-collision-world.js";
import { COLLISION_CONFIG as C } from "./interior-collision-config.js";
export class InteriorSweepHit {
    amount = 0;
    normal = Vector3.zero;
}
const cuts = new Float64Array(8);
const sweepPosition = Vector3.zero;
function axis(v, a) { return a === 0 ? v.x : a === 1 ? v.y : v.z; }
function set(v, x, y, z) { v.x = Math.fround(x); v.y = Math.fround(y); v.z = Math.fround(z); }
/** Canonical capsule/OBB narrow phase. Scratch storage is synchronous and never retained by callers. */
export class InteriorCapsuleQueries {
    static bounds(feet, end, height) {
        const b = InteriorBounds.between(feet, end), r = C.radius + C.skin;
        return new InteriorBounds(Vector3.subtract(b.min, new Vector3(r, C.skin, r)), Vector3.add(b.max, new Vector3(r, height + C.skin, r)));
    }
    static distance(box, feet, height, normal) {
        // Scalar local-space segment avoids temporary vectors for every candidate collider.
        const ox = feet.x - box.center.x, oy = feet.y + C.radius - box.center.y, oz = feet.z - box.center.z;
        const ax = Math.fround(ox * box.x.x + oy * box.x.y + oz * box.x.z), ay = Math.fround(ox * box.y.x + oy * box.y.y + oz * box.y.z), az = Math.fround(ox * box.z.x + oy * box.z.y + oz * box.z.z);
        const length = height - 2 * C.radius, dx = Math.fround(box.x.y * length), dy = Math.fround(box.y.y * length), dz = Math.fround(box.z.y * length);
        let count = 2;
        cuts[0] = 0;
        cuts[1] = 1;
        for (let a = 0; a < 3; a += 1) {
            const delta = a === 0 ? dx : a === 1 ? dy : dz;
            if (delta === 0)
                continue;
            const start = a === 0 ? ax : a === 1 ? ay : az, half = axis(box.half, a), first = (-half - start) / delta, second = (half - start) / delta;
            if (first > 0 && first < 1)
                cuts[count++] = first;
            if (second > 0 && second < 1)
                cuts[count++] = second;
        }
        for (let i = 1; i < count; i += 1) {
            const v = cuts[i];
            let j = i;
            while (j > 0 && cuts[j - 1] > v) {
                cuts[j] = cuts[j - 1];
                j -= 1;
            }
            cuts[j] = v;
        }
        let best = Infinity, sx = 0, sy = 0, sz = 0;
        for (let interval = 0; interval < count - 1; interval += 1) {
            const low = cuts[interval], high = cuts[interval + 1], mid = (low + high) * .5;
            let aa = 0, ab = 0;
            for (let a = 0; a < 3; a += 1) {
                const start = a === 0 ? ax : a === 1 ? ay : az, delta = a === 0 ? dx : a === 1 ? dy : dz, half = axis(box.half, a), point = start + delta * mid;
                if (point >= -half && point <= half)
                    continue;
                const offset = start - (point < 0 ? -half : half);
                aa += delta * delta;
                ab += delta * offset;
            }
            const t = aa > 0 ? Math.max(low, Math.min(high, -ab / aa)) : low, x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
            const vx = x - Math.max(-box.half.x, Math.min(box.half.x, x)), vy = y - Math.max(-box.half.y, Math.min(box.half.y, y)), vz = z - Math.max(-box.half.z, Math.min(box.half.z, z));
            const squared = vx * vx + vy * vy + vz * vz;
            if (squared >= best)
                continue;
            best = squared;
            sx = vx;
            sy = vy;
            sz = vz;
        }
        const distance = Math.fround(Math.sqrt(best));
        if (distance > 0)
            set(normal, (box.x.x * sx + box.y.x * sy + box.z.x * sz) / distance, (box.x.y * sx + box.y.y * sy + box.z.y * sz) / distance, (box.x.z * sx + box.y.z * sy + box.z.z * sz) / distance);
        else
            set(normal, 0, 0, 0);
        return distance;
    }
    static sweep(box, feet, height, displacement, hit) {
        let t = 0;
        const at = sweepPosition;
        for (let i = 0; i < C.sweepIterations; i += 1) {
            set(at, feet.x + displacement.x * t, feet.y + displacement.y * t, feet.z + displacement.z * t);
            const distance = this.distance(box, at, height, hit.normal), gap = distance - C.radius - C.skin;
            hit.amount = t;
            if (!Number.isFinite(gap) || gap < -C.contactTolerance)
                return true;
            const closing = -Vector3.dot(displacement, hit.normal);
            if (closing <= 0)
                return false;
            if (gap <= C.contactTolerance)
                return true;
            const advance = gap / closing;
            if (t + advance > 1)
                return false;
            if (t + advance <= t)
                return true;
            t += advance;
        }
        hit.amount = t;
        return true;
    }
    static ray(box, start, delta, hit) {
        const ox = start.x - box.center.x, oy = start.y - box.center.y, oz = start.z - box.center.z;
        let enter = 0, exit = 1;
        set(hit.normal, 0, 0, 0);
        for (let a = 0; a < 3; a += 1) {
            const n = a === 0 ? box.x : a === 1 ? box.y : box.z;
            const o = ox * n.x + oy * n.y + oz * n.z, d = Vector3.dot(delta, n), half = axis(box.half, a);
            if (d === 0) {
                if (o < -half || o > half)
                    return false;
                continue;
            }
            let near = (-half - o) / d, far = (half - o) / d;
            if (near > far) {
                const tmp = near;
                near = far;
                far = tmp;
            }
            if (near > enter) {
                enter = near;
                const sign = d > 0 ? -1 : 1;
                set(hit.normal, n.x * sign, n.y * sign, n.z * sign);
            }
            exit = Math.min(exit, far);
            if (enter > exit)
                return false;
        }
        hit.amount = enter;
        return true;
    }
}
