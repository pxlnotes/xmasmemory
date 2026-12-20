import { CompareFunction } from "./render-state-enums.js";
import { validateStateEnum } from "./render-state-validation.js";
/** Mutable until binding; native-equivalent presets are immutable. */
export class DepthStencilState {
    depthBufferEnableValue = true;
    get depthBufferEnable() { return this.depthBufferEnableValue; }
    set depthBufferEnable(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        if (typeof value !== "boolean")
            throw new TypeError("Expected boolean render state.");
        this.depthBufferEnableValue = value;
    }
    depthBufferWriteEnableValue = true;
    get depthBufferWriteEnable() { return this.depthBufferWriteEnableValue; }
    set depthBufferWriteEnable(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        if (typeof value !== "boolean")
            throw new TypeError("Expected boolean render state.");
        this.depthBufferWriteEnableValue = value;
    }
    depthBufferFunctionValue = CompareFunction.lessEqual;
    get depthBufferFunction() { return this.depthBufferFunctionValue; }
    set depthBufferFunction(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, CompareFunction);
        this.depthBufferFunctionValue = value;
    }
    freeze() {
        Object.freeze(this);
    }
    static default = DepthStencilState.preset({});
    static depthRead = DepthStencilState.preset({ depthBufferWriteEnable: false });
    static none = DepthStencilState.preset({ depthBufferEnable: false, depthBufferWriteEnable: false });
    static preset(values) {
        const result = new DepthStencilState();
        Object.assign(result, values);
        result.freeze();
        return result;
    }
}
