/** Canonical InteriorCollisionConfig and FPS body dimensions; world units are metres. */
export const COLLISION_CONFIG = Object.freeze({
    radius: .25 * .9, eyeClearance: .15 * .9,
    standingHeight: (1.65 + .15) * .9, crouchHeight: (.85 + .15) * .9,
    skin: .01, contactTolerance: .00001, axisTolerance: .0001,
    cellSize: 2, cachePadding: .25, groundSnap: .04, safetyFloorY: 0,
    maximumFallSpeed: 20, entryDistance: 4, fallMargin: 2,
    groundNormalY: Math.cos(49 * Math.PI / 180),
    sweepIterations: 32, slideIterations: 8, projectionIterations: 8,
    bodyCorrectionIterations: 4,
});
