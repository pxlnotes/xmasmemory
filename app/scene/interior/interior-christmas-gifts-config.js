import { UseMeshBinaryReader, Vector3 } from "@glooper/framework";
/** Metre-sized authored mesh; offsets relative to the Christmas tree, on the same floor. */
export const INTERIOR_CHRISTMAS_GIFTS_CONFIG = Object.freeze({
    enabled: true,
    model: "Scenes/Interior/Christmas/Gift/GiftBox" + UseMeshBinaryReader.extension,
    layout: { meshes: [{ name: "GiftBox", materialNames: ["GiftBox"] }, { name: "Bow", materialNames: ["GiftBox"] }] },
    textureRoot: "Scenes/Interior/Christmas/Gift/",
    albedo: "/BaseColor",
    normal: "/Normal",
    roughness: "/Roughness",
    metallic: "/Metallic",
    metallicFactor: .25,
    partPrefix: "ROOM/ChristmasGift/",
    chair: "ROOM/Chair_kitchen_(3)[1412]",
    chairGift: "purple",
    instances: Object.freeze([
        Object.freeze({ name: "red", textureFolder: "Burgundy", offset: Object.freeze(new Vector3(-.50, 0, .30)), rotationY: -.22 }),
        Object.freeze({ name: "purple", textureFolder: "Purple", offset: Object.freeze(new Vector3(-.35, .52, -1.31)), rotationY: 0 }),
        Object.freeze({ name: "blue", textureFolder: "Blue", offset: Object.freeze(new Vector3(-.28, 0, .85)), rotationY: .15 }),
        Object.freeze({ name: "green", textureFolder: "Green", offset: Object.freeze(new Vector3(.40, 0, .90)), rotationY: -.18 }),
    ]),
});
