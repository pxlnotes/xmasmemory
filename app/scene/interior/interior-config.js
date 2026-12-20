import { UseMeshBinaryReader, UseTextureBinaryReader, Vector3 } from "@glooper/framework";
/** Values and asset names of the accepted DesktopGL interior; no platform-dependent scene corrections. */
export const INTERIOR_CONFIG = Object.freeze({
    root: "Scenes/Interior/", materials: "Scenes/Interior/Materials/",
    rooms: Object.freeze(["CORRIDOR", "KITCHEN", "ROOM"]), scenes: Object.freeze(["corridorscene", "kitchenscene", "roomscene"]),
    meshExtension: UseMeshBinaryReader.extension, puddleFloor: "KITCHEN/Floor_6x6[30016]",
    jsonExtension: ".json", materialExtension: ".mat", imageExtension: UseTextureBinaryReader.extension, modelPrefix: "PPMERGEV2_", partSuffix: "_meshpart_", lodSuffix: "_LOD01",
    hiddenBooksMesh: "CORRIDOR/Book_set_bookshelf_C_LOD00[29070]",
    objects: "GameObjects", uniqueName: "UniqueName", material: "Material", name: "Name", pointLights: "PointLights",
    position: "position", radius: "radius", color: "color", intensity: "intensity", x: "X", y: "Y", z: "Z", gameObject: "GameObject", id: "UniqueID",
    albedo: "AlbedoMap", normal: "NormalMap", metallic: "MetallicMap", roughness: "RoughnessMap", emission: "EmissionMap", emissiveStrength: "EmissiveStrength",
    tint: "Color", metallicFactor: "Metalness", roughnessFactor: "Roughness", white: "White",
    plants: "Interior_plants_worn", lampOn: "Lamps_A_on_worn", lampOff: "Lamps_A_off_worn", lampBOff: "Lamps_B_off_worn", lampBEmission: "Lamps_B_worn_Emissive",
    lampAEmission: "Scenes/Interior/ROOM/Textures/Lamps_A_on_worn_Emissive", lampAEmissionStrength: 1.103651, lampBEmissionStrength: 1,
    glass: "Windowglass_worn", curtainRod: "Curtains_rod", curtainMask: "Curtains_MaskMap",
    glassAlbedo: "Scenes/Interior/CORRIDOR/Textures/Windowglass_worn_BaseColor", glassNormal: "Scenes/Interior/CORRIDOR/Textures/Windowglass_worn_Normal",
    wallA: "Wall_A_plaster_worn", wallB: "Wall_B_plaster_worn", wallTextures: "Scenes/Interior/CORRIDOR/Textures/Walls/",
    backroomsWall: "Wall_Backrooms_worn",
    molding: "Molding_white_worn", backroomsMoldingTint: Object.freeze(new Vector3(.86, .56, .29)),
    giftWalls: Object.freeze([
        { colorIndex: 0, name: "Wall_Wallpaper_Red_worn", uvScale: 2, moldingTint: Object.freeze(new Vector3(.62, .24, .14)) }, // Mahogany
        { colorIndex: 1, name: "Wall_Wallpaper_Purple_worn", uvScale: 1, moldingTint: Object.freeze(new Vector3(.38, .23, .16)) }, // Dark walnut
        { colorIndex: 2, name: "Wall_Wallpaper_Blue_worn", uvScale: 1, moldingTint: Object.freeze(new Vector3(.64, .69, .73)) }, // Grey ash
        { colorIndex: 3, name: "Wall_Wallpaper_Green_worn", uvScale: 1, moldingTint: Object.freeze(new Vector3(.78, .43, .16)) }, // Honey oak
    ]),
    albedoSuffix: "_BaseColor", normalSuffix: "_Normal", roughnessSuffix: "_Roughness",
    aoSuffix: "_AO", metallicSuffix: "_Metallic", decalPrefix: "Decals_", colorMaximum: 255, normalY: -1, alphaCutoff: .35, maximumTextureDimension: 2147483647,
    nearPlane: .04, farPlane: 80, cameraPosition: Object.freeze(new Vector3(-1.8, 1.6, -2.8)), cameraTarget: Object.freeze(new Vector3(-4, 1.6, -2.8)),
    shadowIds: Object.freeze(["29250", "10764", "29914", "30148"]),
    shadowEmitterMeshes: Object.freeze(["CeilingFan_Lamps[29236]", "Lamp_ceiling_ball[10750]", "Lamp_ceiling_ball[29940]", "Lamp_table_shade[29874]"]),
    duplicateId: "24582", canonicalDuplicateId: "29914", lightCount: 6,
    probePositions: Object.freeze([Object.freeze(new Vector3(-9.002, 1.4, -4.757)), Object.freeze(new Vector3(3.1, 1.4, -4.06)), Object.freeze(new Vector3(-1.5, 1.4, -2.5))]),
    probeBounds: Object.freeze([Object.freeze(new Vector3(2.9, 1.4, 3)), Object.freeze(new Vector3(1.35, 1.4, 3)), Object.freeze(new Vector3(3, 1.4, 1.5))]),
    ormShader: "Shaders/Interior/PackOrm", metallicMap: "MetallicMap", smoothnessMap: "SmoothnessMap", aoMap: "AoMap", packed: "Packed", factors: "Factors",
    title: "INTERIOR | CORRIDOR / KITCHEN / ROOM | 6 LIGHTS / 4 SHADOWS",
    sunSplits: Object.freeze(new Vector3(4, 12, 30)), ambientColor: Object.freeze(new Vector3(.3, .3, .3)), ambientIntensity: .15, flashlightRange: 12, flashlightIntensity: 4,
});
