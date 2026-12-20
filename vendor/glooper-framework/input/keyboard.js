import { InputContext } from "./input-context.js";
export class Keyboard {
    constructor() { }
    static isKeyDown(key) {
        return InputContext.backend.isKeyDown(key);
    }
    static isShiftDown() {
        return InputContext.backend.isShiftDown();
    }
}
