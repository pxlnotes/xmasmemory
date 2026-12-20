import { Matrix, Vector3 } from "@glooper/framework";
import { PhysicsCollisionQueries } from "@glooper/physics-web";
import { InteriorCollisionBox, InteriorCollisionWorld } from "./interior-collision-world.js";
import { InteriorCapsuleQueries } from "./interior-capsule-queries.js";
import { COLLISION_CONFIG as C } from "./interior-collision-config.js";
import { DOOR_CONFIG as D } from "../interaction/interior-interaction-config.js";
import { InteriorRigidBodyWorld, physicsVector, sceneVector, setBodyBox } from "../interaction/interior-rigid-body-world.js";
export function doorPose(pivot, angle) { return Matrix.multiply(Matrix.multiply(Matrix.createTranslation(Vector3.multiply(pivot, -1)), Matrix.createRotationY(angle)), Matrix.createTranslation(pivot)); }
function planeSeparates(box, pivot, from, to, normal, minimum) {
    const low = Math.min(from, to), high = Math.max(from, to);
    for (let i = 0; i < 8; i += 1) {
        const hx = (i & 1) === 0 ? -box.half.x : box.half.x, hy = (i & 2) === 0 ? -box.half.y : box.half.y, hz = (i & 4) === 0 ? -box.half.z : box.half.z;
        const x = box.center.x + box.x.x * hx + box.y.x * hy + box.z.x * hz - pivot.x, y = box.center.y + box.x.y * hx + box.y.y * hy + box.z.y * hz, z = box.center.z + box.x.z * hx + box.y.z * hy + box.z.z * hz - pivot.z;
        const a = normal.x * x + normal.z * z, b = normal.x * z - normal.z * x, c = normal.x * pivot.x + normal.y * y + normal.z * pivot.z;
        let maximum = Math.max(a * Math.cos(low) + b * Math.sin(low), a * Math.cos(high) + b * Math.sin(high));
        const peak = Math.atan2(b, a);
        for (let turn = -1; turn <= 1; turn += 1) {
            const angle = peak + turn * Math.PI * 2;
            if (angle >= low && angle <= high)
                maximum = Math.max(maximum, Math.sqrt(a * a + b * b));
        }
        if (maximum + c > minimum + C.contactTolerance)
            return false;
    }
    return true;
}
export class InteriorDoorQueries {
    static safeAngle(closed, pivot, radius, from, target, previousFeet, feet, height) {
        if (!Number.isFinite(from) || !Number.isFinite(target) || radius <= 0 || !InteriorCollisionWorld.finite(feet) || !InteriorCollisionWorld.finite(previousFeet) || !Number.isFinite(height))
            return from;
        let current = from;
        const travel = Vector3.subtract(feet, previousFeet).length(), bodyRadius = C.radius + C.skin, normal = Vector3.zero;
        for (let iteration = 0; iteration < D.sweepIterations; iteration += 1) {
            const remaining = target - current;
            if (remaining === 0)
                return target;
            const pose = doorPose(pivot, current);
            let gap = Infinity, separated = true;
            for (let p = 0; p < closed.length; p += 1) {
                const source = closed[p], box = InteriorCollisionWorld.transformBox(source, pose), distance = InteriorCapsuleQueries.distance(box, feet, height, normal);
                if (!Number.isFinite(distance) || distance < bodyRadius - C.contactTolerance)
                    return current;
                gap = Math.min(gap, distance - bodyRadius - travel);
                const minimum = Math.min(Vector3.dot(normal, feet), Vector3.dot(normal, previousFeet)) + Math.min(normal.y * C.radius, normal.y * (height - C.radius)) - C.radius - C.skin;
                if (!InteriorCollisionWorld.finite(normal) || normal.lengthSquared() < .5 || !planeSeparates(source, pivot, current, target, normal, minimum))
                    separated = false;
            }
            if (separated)
                return target;
            if (gap <= D.stopMargin)
                return current;
            const advance = Math.min(Math.abs(remaining), (gap - D.stopMargin) * .5 / radius);
            if (advance < D.angleTolerance)
                return current;
            const next = advance >= Math.abs(remaining) ? target : current + Math.sign(remaining) * advance;
            if (next === current)
                return current;
            current = next;
        }
        return current;
    }
    static safePropAngle(closed, pivot, radius, from, target, props, removeBlocking = false) {
        let current = from, end = target;
        const probe = props.doorProbe;
        for (let iteration = 0; iteration < D.sweepIterations; iteration += 1) {
            if (current === target)
                return target;
            const expansion = radius * Math.abs(end - current) + D.stopMargin, pose = doorPose(pivot, current);
            let safe = true;
            for (let part = 0; part < closed.length && safe; part += 1) {
                const start = InteriorCollisionWorld.transformBox(closed[part], pose);
                setBodyBox(probe, start);
                const expanded = start.bounds.expand(expansion);
                for (let i = 0; i < props.bodies.length; i += 1) {
                    if (props.isLost(i) || !props.collisionEnabled(i) || !expanded.intersects(props.bounds(i)))
                        continue;
                    const other = props.bodies[i];
                    probe.config.colliderHalfExtents = physicsVector(Vector3.add(start.half, new Vector3(expansion)));
                    if (PhysicsCollisionQueries.tryGetContact(probe, other, 0) === null)
                        continue;
                    if (removeBlocking && props.registry.objects[i].released && props.canDiscard(i)) {
                        props.remove(i);
                        continue;
                    }
                    probe.config.colliderHalfExtents = physicsVector(start.half);
                    const hit = PhysicsCollisionQueries.tryGetContact(probe, other, D.stopMargin);
                    if (hit !== null && hit.penetrationDepth <= C.contactTolerance) {
                        const normal = Vector3.multiply(sceneVector(hit.normal), -1), entry = props.registry.objects[i], box = InteriorCollisionWorld.transformBox(entry.shape, entry.delta);
                        const minimum = Vector3.dot(normal, box.center) - Math.abs(Vector3.dot(normal, box.x)) * box.half.x - Math.abs(Vector3.dot(normal, box.y)) * box.half.y - Math.abs(Vector3.dot(normal, box.z)) * box.half.z;
                        if (planeSeparates(closed[part], pivot, current, end, normal, minimum))
                            continue;
                    }
                    safe = false;
                    break;
                }
            }
            if (safe) {
                current = end;
                end = target;
            }
            else
                end = current + (end - current) * .5;
            if (Math.abs(end - current) < D.angleTolerance)
                return current;
        }
        return current;
    }
}
