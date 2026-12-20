import { Blend, BlendFunction, ColorWriteChannels } from "./render-state-enums.js";
import { validateStateEnum } from "./render-state-validation.js";
/** Mutable until binding; native-equivalent presets are immutable. */
export class BlendState {
    colorSourceBlendValue = Blend.one;
    get colorSourceBlend() { return this.colorSourceBlendValue; }
    set colorSourceBlend(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, Blend);
        this.colorSourceBlendValue = value;
    }
    colorDestinationBlendValue = Blend.zero;
    get colorDestinationBlend() { return this.colorDestinationBlendValue; }
    set colorDestinationBlend(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, Blend);
        this.colorDestinationBlendValue = value;
    }
    colorBlendFunctionValue = BlendFunction.add;
    get colorBlendFunction() { return this.colorBlendFunctionValue; }
    set colorBlendFunction(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, BlendFunction);
        this.colorBlendFunctionValue = value;
    }
    alphaSourceBlendValue = Blend.one;
    get alphaSourceBlend() { return this.alphaSourceBlendValue; }
    set alphaSourceBlend(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, Blend);
        this.alphaSourceBlendValue = value;
    }
    alphaDestinationBlendValue = Blend.zero;
    get alphaDestinationBlend() { return this.alphaDestinationBlendValue; }
    set alphaDestinationBlend(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, Blend);
        this.alphaDestinationBlendValue = value;
    }
    alphaBlendFunctionValue = BlendFunction.add;
    get alphaBlendFunction() { return this.alphaBlendFunctionValue; }
    set alphaBlendFunction(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, BlendFunction);
        this.alphaBlendFunctionValue = value;
    }
    colorWriteChannelsValue = ColorWriteChannels.all;
    get colorWriteChannels() { return this.colorWriteChannelsValue; }
    set colorWriteChannels(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        if (!Number.isInteger(value) || value < 0 || value > ColorWriteChannels.all)
            throw new RangeError("Invalid color write mask.");
        this.colorWriteChannelsValue = value;
    }
    freeze() {
        Object.freeze(this);
    }
    static opaque = BlendState.preset({});
    static alphaBlend = BlendState.preset({ colorDestinationBlend: Blend.inverseSourceAlpha, alphaDestinationBlend: Blend.inverseSourceAlpha });
    static nonPremultiplied = BlendState.preset({ colorSourceBlend: Blend.sourceAlpha, colorDestinationBlend: Blend.inverseSourceAlpha, alphaSourceBlend: Blend.sourceAlpha, alphaDestinationBlend: Blend.inverseSourceAlpha });
    static additive = BlendState.preset({ colorSourceBlend: Blend.sourceAlpha, colorDestinationBlend: Blend.one, alphaSourceBlend: Blend.sourceAlpha, alphaDestinationBlend: Blend.one });
    static preset(values) {
        const result = new BlendState();
        Object.assign(result, values);
        result.freeze();
        return result;
    }
}
