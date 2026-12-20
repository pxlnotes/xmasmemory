export const INTERIOR_COLLIDER_CONFIG = Object.freeze({
    collider: "Collider", box: "BoxCollider", mesh: "MeshCollider", center: "Center", size: "Size", transforms: "Transforms",
    worldScale: "worldScaleSigned", worldRotation: "worldRotation", worldPosition: "worldPositionSigned", content: "Content", name: "Name", location: "Location",
    degreesToRadians: Math.PI / 180, fbxExtension: ".fbx", objPrefix: "TMPOBJ_",
    excludedBoxNames: Object.freeze([
        "KITCHEN/China_set_C_LOD00[28932]", "KITCHEN/China_set_B_LOD00[28886]", "KITCHEN/China_set_A_LOD00[27296]",
        "CORRIDOR/Can_plastic_A[10588]", "CORRIDOR/Can_plastic_B[10612]", "CORRIDOR/Storage_box_cardboard_B[8276]", "CORRIDOR/Storage_box_wicker[23538]",
        "CORRIDOR/Bucket[13812]", "CORRIDOR/Storage_prop_set_B[18346]", "CORRIDOR/Tissue_box[10896]", "CORRIDOR/Towel_folded_B_pile[3400]",
        "CORRIDOR/Towel_folded_A_pile[8430]", "CORRIDOR/Toiletpaper_set[29114]", "CORRIDOR/Dresser_B[20790]", "CORRIDOR/Dresser_drawer_A[20810]",
        "CORRIDOR/Dresser_drawer_B[20836]", "CORRIDOR/Dresser_drawer_C[20862]", "CORRIDOR/Shelf[11474]",
    ]),
});
