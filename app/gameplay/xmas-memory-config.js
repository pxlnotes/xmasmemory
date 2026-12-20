import { Vector3 } from "@glooper/framework";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "../scene/interior/interior-christmas-config.js";
import { RIGID_CONFIG } from "../interaction/interior-rigid-body-config.js";
const firstGift = RIGID_CONFIG.objectCount - 4;
export const XMAS_CONFIG = Object.freeze({
    initiallyEnabledLightGroup: 2, // The two non-shadow-casting corridor lamps use the existing horror flicker.
    home: 0n, treePosition: TREE.position,
    feedbackSeconds: 4, deliveryRadius: 1.75,
    maximumDelta: .1, celebrationSeconds: 5,
    celebrationFlickerPhase: 2.1, celebrationSettleStart: .7, celebrationFlickerRate: 22, celebrationFlickerLow: .15, celebrationFlickerThreshold: .25,
    giftPositions: Object.freeze([new Vector3(-8.65, 0, -4.65), new Vector3(3, 0, -4.5), new Vector3(3, 0, -4.5), new Vector3(-8.65, 0, -4.65)]),
    giftPrefix: "ROOM/ChristmasGift/", giftNames: Object.freeze(["red", "purple", "blue", "green"]),
});
export const XMAS_QUESTS = Object.freeze([
    { name: "RED", giftIndex: firstGift, colorIndex: 0, level: 2n, conditions: [{ level: 2n, switches: [[0, true]] }],
        checklist: [
            ["target", "Find the RED room"],
            ["switchOne", "Turn on the kitchen light"],
            ["home", "Bring the RED gift home"], ["delivery", "Place it under the tree"],
        ] },
    { name: "BLUE", giftIndex: firstGift + 2, colorIndex: 2, level: -3n, conditions: [{ level: -3n, switches: [[5, true], [0, true]] }],
        checklist: [
            ["target", "Find the BLUE room"],
            ["switchOne", "Turn on the fan"], ["switchTwo", "Turn on the kitchen light"],
            ["home", "Bring the BLUE gift home"], ["delivery", "Place it under the tree"],
        ] },
    { name: "PURPLE", giftIndex: firstGift + 1, colorIndex: 1, level: 3n, conditions: [{ level: 3n, switches: [[2, true], [1, false]] }],
        checklist: [
            ["target", "Find the PURPLE room"],
            ["switchOne", "Turn on the hall wall lights"], ["switchTwo", "Turn off the hall ceiling light"],
            ["home", "Bring the PURPLE gift home"], ["delivery", "Place it under the tree"],
        ] },
    { name: "GREEN", giftIndex: firstGift + 3, colorIndex: 3, level: -4n, conditions: [{ level: -2n, switches: [[3, true]] }, { level: -4n, switches: [[5, true], [0, false]] }],
        checklist: [
            ["target", "Find the GREEN room"],
            ["ceiling", "Before leaving plain room 2,\nturn on the room ceiling light"],
            ["switchOne", "Turn on the fan"], ["switchTwo", "Turn off the kitchen light"],
            ["home", "Bring the GREEN gift home"], ["delivery", "Place it under the tree"],
        ] },
]);
