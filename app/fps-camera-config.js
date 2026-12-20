import { Key } from "@glooper/framework";
export const FPS_CONFIG = Object.freeze({
    standingEyeHeight: 1.65 * .9, crouchingEyeHeight: .85 * .9, mouseSensitivity: .0022,
    walkSpeed: 2.5, sprintMultiplier: 1.65, crouchMultiplier: .45, acceleration: 14,
    gravity: -18, jumpSpeed: 4, heightResponse: 14, stepSeconds: 1 / 120, maximumSteps: 12, maximumFrameSeconds: .1,
    headBobEnabled: true, bobAmplitude: .02, bobFrequency: 9.5, bobResponse: 14,
    jumpKey: Key.space, crouchKey: Key.c,
});
