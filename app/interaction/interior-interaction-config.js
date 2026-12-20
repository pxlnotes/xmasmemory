import { Key, Vector3 } from "@glooper/framework";
import { INTERIOR_SWITCH_CONFIG as S } from "../scene/interior/interior-switch-config.js";
import { INTERIOR_PORTAL_CONFIG as P } from "../scene/interior/interior-portal-config.js";
export const INTERACTION_CONFIG = Object.freeze({
    useKey: Key.e, reach: 2, rayEpsilon: .00001, occlusionTolerance: .005,
    lightOn: "E - LIGHT ON", lightOff: "E - LIGHT OFF", fanOn: "E - FAN ON", fanOff: "E - FAN OFF", doorOpen: "E - OPEN", doorClose: "E - CLOSE",
    lightGroupCount: 5, fanAction: 5, firstDoorAction: 6, actionCount: 8,
    targetNames: Object.freeze([S.names[0], S.sourceSwitch, S.names[2], "ROOM/Light_switch_(21)[1274]", S.names[1], ...P.doorNames]),
    targetActions: Object.freeze([0, 1, 2, 3, 5, 6, 6, 7, 7]),
    lightIds: Object.freeze([["29250"], ["10764"], ["13122", "14770"], ["29914"], ["30148"]]),
    emitterMeshes: Object.freeze([["CeilingFan_Lamps[29236]"], ["Lamp_ceiling_ball[10750]"], ["Lamp_wall_shade[13108]", "Lamp_wall_shade[14756]"], ["Lamp_ceiling_ball[29940]"], ["Lamp_table_shade[29874]"]]),
    fanMesh: "CeilingFan_Blades[29228]", fanPivot: Object.freeze(new Vector3(-9, 2.798, -4.757)),
    fanSpeed: 90 / 60 * Math.PI * 2, fanStartSeconds: 2, fanStopSeconds: 3, maximumDelta: .1,
});
export const DOOR_CONFIG = Object.freeze({ count: P.doorCount, parts: P.doorParts, names: P.doorNames, pivots: P.pivots,
    openAngle: -Math.PI / 2, travelSeconds: .8, autoCloseSeconds: 8, stopMargin: .002, angleTolerance: .000001, sweepIterations: 32 });
