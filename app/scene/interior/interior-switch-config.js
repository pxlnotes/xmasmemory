import { Vector3 } from "@glooper/framework";
const sourcePivot = Object.freeze(new Vector3(-7.24572325, 1.17778707, -2.11500025));
const spacing = .084;
export const INTERIOR_SWITCH_CONFIG = Object.freeze({
    sourceSwitch: "CORRIDOR/Light_switch_(6)[21826]", sourcePivot, spacing,
    names: Object.freeze(["KITCHEN/LightSwitch", "KITCHEN/FanSwitch", "CORRIDOR/WallLightSwitch"]),
    positions: Object.freeze([new Vector3(-7.61555, 1.2, -4.3 - spacing * .5), new Vector3(-7.61555, 1.2, -4.3 + spacing * .5), Vector3.add(sourcePivot, new Vector3(spacing, 0, 0))]),
    rotations: Object.freeze([Math.PI / 2, Math.PI / 2, 0]),
});
