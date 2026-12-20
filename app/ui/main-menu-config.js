import { Color } from "@glooper/framework";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "../scene/interior/interior-christmas-config.js";
export const MENU_CONFIG = Object.freeze({
    eye: TREE.menuEye, treeScreenX: .72,
    minHalfHeight: .56, minHalfWidth: .73,
    sway: .02, swayPeriod: 8, breath: .015, breathPeriod: 5,
    turn: .35 * Math.PI / 180, turnPeriod: 11, roll: 3 * Math.PI / 180,
    title: ["XMAS", "MEMORY"], items: ["NEW GAME", "CONTROLS", "MUSIC: ON"],
    musicOff: "MUSIC: OFF",
    back: "BACK", backY: 260, hitPadding: 28, hitHalfHeight: 27,
    controls: [
        ["WASD", "MOVE"], ["MOUSE", "LOOK"], ["SHIFT", "RUN"],
        ["HOLD C", "CROUCH"], ["SPACE", "JUMP"], ["F", "FLASHLIGHT"],
        ["E", "USE / PICK UP / DROP"], ["E AT TREE", "TO-DO LIST"],
        ["LEFT CLICK", "THROW"],
        ["RMB + MOUSE", "ROTATE"], ["WHEEL", "DISTANCE"], ["R", "SET UPRIGHT"],
    ],
    listTop: -194, listStep: 35, listSize: 1.28, columnGap: 24,
    centerX: .255, designHeight: 720, designWidth: 1050,
    titleY: -190, titleGap: 92, titleScale: 5.5,
    firstRow: 36, rowGap: 64, itemScale: 2, zoom: .10, response: 12, shimmerPeriod: 3.2,
    snow: Color.white, red: new Color(1, .16, .2),
    shadow: new Color(0, 0, 0, .78),
});
