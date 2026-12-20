import { UseMeshBinaryReader, Vector3 } from "@glooper/framework";
export const INTERIOR_PORTAL_CONFIG = Object.freeze({
    transferredPrefix: "TRANSFERRED/", doorCount: 2, slotCount: 2, planeTolerance: .0001,
    externalFloor: "ROOM/Floor_2x3_(1)[3992]", corridorFrame: "CORRIDOR/Doorframe_in_single[2562]", roomFrame: "ROOM/Doorframe_in_single[14976]",
    corridorThreshold: "CORRIDOR/Floor_trim_door[22038]", roomThreshold: "ROOM/Portal_threshold",
    seamFloors: "Scenes/Interior/PortalFloors" + UseMeshBinaryReader.extension, floorPieceSuffix: "/PortalCut", floorNames: Object.freeze(["CORRIDOR/Floor_2x3[23490]", "ROOM/Floor_2x3[25730]"]),
    floorLayout: { meshes: [
            { name: "PortalFloorA", materialNames: ["Floor_wooden_A_worn_meshpart_0"] },
            { name: "PortalFloorB", materialNames: ["Floor_wooden_A_worn_meshpart_0"] },
        ] },
    thresholdHalfDepth: .072702, thresholdHalfWidth: .5,
    openingHalfWidth: .5, openingHeight: 2.15,
    centers: Object.freeze([Object.freeze(new Vector3(0, 0, -4)), Object.freeze(new Vector3(3, 0, -2))]),
    outward: Object.freeze([Object.freeze(new Vector3(0, 0, -1)), Object.freeze(new Vector3(0, 0, 1))]),
    pivots: Object.freeze([Object.freeze(new Vector3(.518599749, 0, -4.14800024)), Object.freeze(new Vector3(3.518599749, 0, -2.14800024))]),
    doorParts: 2, doorNames: Object.freeze(["CORRIDOR/Door_mesh_A_L[12888]", "CORRIDOR/Door_mesh_multidirectional_A_L[12902]", "ROOM/Door_mesh_A_L[1914]", "ROOM/Door_mesh_multidirectional_A_L[1928]"]),
});
export function toNeighbour(door) {
    if (door !== 0 && door !== 1)
        throw new RangeError("Invalid portal door.");
    return Vector3.subtract(INTERIOR_PORTAL_CONFIG.centers[1 - door], INTERIOR_PORTAL_CONFIG.centers[door]);
}
export function neighbourLevel(level, door) {
    if (door !== 0 && door !== 1)
        throw new RangeError("Invalid portal door.");
    const result = level + (door === 0 ? -1n : 1n);
    if (BigInt.asIntN(64, result) !== result)
        throw new RangeError("Level ID overflow.");
    return result;
}
export function sameSeamPart(first, second) {
    const c = INTERIOR_PORTAL_CONFIG;
    if ((first === c.corridorFrame && second === c.roomFrame) || (first === c.roomFrame && second === c.corridorFrame) ||
        (first === c.corridorThreshold && second === c.roomThreshold) || (first === c.roomThreshold && second === c.corridorThreshold))
        return true;
    for (let i = 0; i < c.doorParts; i += 1)
        if ((first === c.doorNames[i] && second === c.doorNames[i + c.doorParts]) || (second === c.doorNames[i] && first === c.doorNames[i + c.doorParts]))
            return true;
    return false;
}
export function interactionReach(door, origin, direction, reach) {
    if (door < 0)
        return reach;
    const c = INTERIOR_PORTAL_CONFIG, normal = c.outward[door], center = c.centers[door], denominator = Vector3.dot(direction, normal);
    if (denominator <= c.planeTolerance)
        return reach;
    const distance = -Vector3.dot(Vector3.subtract(origin, center), normal) / denominator;
    if (distance < 0 || distance >= reach)
        return reach;
    const x = origin.x + direction.x * distance, y = origin.y + direction.y * distance;
    return Math.abs(x - center.x) <= c.openingHalfWidth && y >= 0 && y <= c.openingHeight ? distance : reach;
}
