import { CullMode } from "./render-state-enums.js";
import { validateStateEnum, validateStateNumber } from "./render-state-validation.js";
/** Mutable until binding; native-equivalent presets are immutable. */
export class RasterizerState {
    cullModeValue = CullMode.cullCounterClockwiseFace;
    get cullMode() { return this.cullModeValue; }
    set cullMode(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, CullMode);
        this.cullModeValue = value;
    }
    scissorTestEnableValue = false;
    get scissorTestEnable() { return this.scissorTestEnableValue; }
    set scissorTestEnable(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        if (typeof value !== "boolean")
            throw new TypeError("Expected boolean render state.");
        this.scissorTestEnableValue = value;
    }
    depthBiasEnableValue = false;
    get depthBiasEnable() { return this.depthBiasEnableValue; }
    set depthBiasEnable(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        if (typeof value !== "boolean")
            throw new TypeError("Expected boolean render state.");
        this.depthBiasEnableValue = value;
    }
    depthBiasValue = 0;
    get depthBias() { return this.depthBiasValue; }
    set depthBias(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateNumber(value);
        this.depthBiasValue = value;
    }
    slopeScaleDepthBiasValue = 0;
    get slopeScaleDepthBias() { return this.slopeScaleDepthBiasValue; }
    set slopeScaleDepthBias(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateNumber(value);
        this.slopeScaleDepthBiasValue = value;
    }
    freeze() {
        Object.freeze(this);
    }
    static cullNone = RasterizerState.preset({ cullMode: CullMode.none });
    static cullClockwise = RasterizerState.preset({ cullMode: CullMode.cullClockwiseFace });
    static cullCounterClockwise = RasterizerState.preset({});
    static preset(values) {
        const result = new RasterizerState();
        Object.assign(result, values);
        result.freeze();
        return result;
    }
}
