import { InputContext } from "./input-context.js";
export class Mouse {
    constructor() { }
    static getState() {
        return InputContext.backend.getMouseState();
    }
    static setPosition(x, y) {
        if (!Mouse.trySetPosition(x, y)) {
            throw new Error("The operating system could not update the mouse position.");
        }
    }
    static trySetPosition(x, y) {
        return InputContext.backend.trySetMousePosition(x, y);
    }
    static setCursorVisible(visible) {
        InputContext.backend.setCursorVisible(visible);
    }
}
