import { Key } from "@glooper/framework";
import { INTERIOR_CHRISTMAS_GIFTS_CONFIG as GIFTS } from "../scene/interior/interior-christmas-gifts-config.js";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "../scene/interior/interior-christmas-config.js";
const giftPickupNames = [];
if (TREE.enabled && GIFTS.enabled) {
    for (let i = 0; i < GIFTS.instances.length; i += 1)
        giftPickupNames.push(GIFTS.partPrefix + GIFTS.instances[i].name);
}
export const RIGID_CONFIG = Object.freeze({
    lampBase: "ROOM/Lamp_table_shade_(3)[30186]", lampShade: "ROOM/Lamp_table_shade[29874]",
    objectCount: 35 + giftPickupNames.length, reach: 2, nearDistance: 4, farDistance: 6,
    minimumHoldDistance: .8, maximumHoldDistance: 2, initialHoldDistance: 1.3, wheelScale: .001, rotationSensitivity: .008,
    breakDistance: 2, breakSeconds: .25, defaultMass: .5, lampMass: 1.5, density: 180, minimumMass: .08, maximumMass: 3,
    gravity: -18, maximumSpeed: 6, maximumAngularSpeed: 5, throwSpeed: 5, pushSpeed: 2, margin: .002,
    maximumSubsteps: 16, solverIterations: 8, staticCellSize: 2, minimumInertia: .001, contactTravelFraction: .5, minimumTriangleAreaSquared: 1e-7,
    triangleIndices: Object.freeze([0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3]),
    propLayer: 1, playerLayer: 2, playerId: 10000n, queryId: 10001n, pickupQueryId: 10002n,
    pickupAlignmentLimit: .03, pickupContactTolerance: .0015, pickupAlignmentIterations: 8,
    holdAcceleration: 75, holdAngularAcceleration: 75, linearSleepSpeed: .12, angularSleepSpeed: .25, sleepSeconds: .65,
    restPositionTolerance: .008, restAxisTolerance: .04, linearDamping: .35, angularDamping: 1.5,
    wakeSpeed: .03, wakeMargin: .01, supportMoveTolerance: .003,
    playerName: "InteriorPlayerProxy", queryName: "InteriorDoorQuery", uprightKey: Key.r, pickupAction: 8, tableLampGroup: 4,
    pickupPrompt: "E - PICK UP", holdingPrompt: "E DROP | LMB THROW | RMB ROTATE | WHEEL DISTANCE | R UPRIGHT",
    pickupNames: Object.freeze([
        "CORRIDOR/Painting_H[18360]", "CORRIDOR/Painting_G[20164]",
        "KITCHEN/Jar_F_(4)[24458]", "KITCHEN/Jar_F_(3)[19174]", "KITCHEN/Jar_G_(3)[19890]", "KITCHEN/Jar_B[22030]",
        "KITCHEN/Jar_A_(1)[24828]", "KITCHEN/Jar_D[3544]", "KITCHEN/Jar_E[24080]", "KITCHEN/Jar_A[6518]", "KITCHEN/Jar_B[23830]",
        "KITCHEN/Jar_E[10704]", "KITCHEN/Jar_D[4888]", "KITCHEN/Jar_C[6904]", "KITCHEN/Jar_A[17386]",
        "KITCHEN/Food_box_(2)[24758]", "KITCHEN/Bottle[19948]", "KITCHEN/Bowl[4056]", "KITCHEN/Bowl[5602]", "KITCHEN/Pot_(1)[3854]",
        "KITCHEN/Pot_lid[3862]", "KITCHEN/Pot[25090]", "KITCHEN/Pot_lid[25098]", "KITCHEN/Interior_plant_C[3268]",
        "KITCHEN/Plate_set[20562]", "KITCHEN/Frying_pan[8902]", "KITCHEN/Painting_table_D[9880]", "KITCHEN/Painting_table_G[5078]", "KITCHEN/Painting_H[14916]",
        "ROOM/Lamp_table_shade_(3)[30186]", "ROOM/Lamp_table_shade[29874]", "ROOM/Pencil_post_it_(1)[24844]",
        "ROOM/Pencil_holder_(1)[26034]", "ROOM/Painting_R[11014]", "ROOM/Painting_D[2166]", "ROOM/Painkillers_B_(1)[20920]",
        ...giftPickupNames,
    ]),
});
