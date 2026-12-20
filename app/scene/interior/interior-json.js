import { Vector3 } from "@glooper/framework";
import { INTERIOR_CONFIG as CONFIG } from "./interior-config.js";
export function object(value, label) {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new Error(`Invalid exported object: ${label}.`);
    return value;
}
export function array(value, label) {
    if (!Array.isArray(value))
        throw new Error(`Invalid exported array: ${label}.`);
    return value;
}
export function string(value, label) {
    if (typeof value !== "string" || value.length === 0)
        throw new Error(`Missing exported string: ${label}.`);
    return value;
}
export function number(value, label) {
    if (typeof value !== "number" || !Number.isFinite(value))
        throw new Error(`Invalid exported number: ${label}.`);
    return Math.fround(value);
}
export function vector(value) {
    const e = object(value, "vector");
    return new Vector3(number(e[CONFIG.x], CONFIG.x), number(e[CONFIG.y], CONFIG.y), number(e[CONFIG.z], CONFIG.z));
}
