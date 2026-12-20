export const BROWSER_INPUT_CONFIG = Object.freeze({
    leftButtonMask: 1,
    rightButtonMask: 2,
    middleButtonMask: 4,
    wheelUnit: 120,
    wheelPixelDeltaPerNotch: 100,
    wheelLineDeltaPerNotch: 3,
    wheelPageDeltaPerNotch: 1,
    minimumInt32: -2147483648,
    maximumInt32: 2147483647,
    hiddenCursor: "none",
    visibleCursor: "default",
    reservedCodes: Object.freeze([
        "Tab", "Space", "ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown",
        "PageUp", "PageDown", "Home", "End", "Enter", "F1", "F2", "F3", "F4", "F5",
    ]),
});
