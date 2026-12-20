import { RIGID_CONFIG } from "../interaction/interior-rigid-body-config.js";
export const ANOMALIES = Object.freeze({
    levels: Object.freeze([-1n, -2n, 1n]),
    chance: .5,
    leftPenalty: -5n,
    rightPenalty: 4n,
    props: Object.freeze([
        RIGID_CONFIG.lampBase, "KITCHEN/Interior_plant_C[3268]", "KITCHEN/Frying_pan[8902]",
    ]),
    paintings: Object.freeze([
        "CORRIDOR/Painting_H[18360]", "CORRIDOR/Painting_G[20164]", "KITCHEN/Painting_H[14916]",
        "ROOM/Painting_R[11014]", "ROOM/Painting_D[2166]",
    ]),
});
export function chooseAnomaly(available) {
    const candidates = [...ANOMALIES.props, ...ANOMALIES.paintings].filter(available);
    if (!candidates.length)
        return undefined;
    const object = candidates[Math.floor(Math.random() * candidates.length)];
    const variant = ANOMALIES.paintings.includes(object) ? Math.floor(Math.random() * 3) : 0;
    if (variant === 0)
        return { object, kind: "missing", radians: 0 };
    if (variant === 1)
        return { object, kind: "reversed", radians: Math.PI };
    const angle = (30 + Math.random() * 15) * (Math.random() < .5 ? -1 : 1);
    return { object, kind: "tilted", radians: angle * Math.PI / 180 };
}
