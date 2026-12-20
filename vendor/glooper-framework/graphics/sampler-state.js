import { TextureFilter, TextureAddressMode } from "./render-state-enums.js";
import { validateStateEnum, validateStateNumber } from "./render-state-validation.js";
import { GRAPHICS_FOUNDATION_CONFIG as CONFIG } from "./graphics-foundation-config.js";
/** Mutable until binding; native-equivalent presets are immutable. */
export class SamplerState {
    filterValue = TextureFilter.linear;
    get filter() { return this.filterValue; }
    set filter(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, TextureFilter);
        this.filterValue = value;
    }
    addressUValue = TextureAddressMode.clamp;
    get addressU() { return this.addressUValue; }
    set addressU(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, TextureAddressMode);
        this.addressUValue = value;
    }
    addressVValue = TextureAddressMode.clamp;
    get addressV() { return this.addressVValue; }
    set addressV(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, TextureAddressMode);
        this.addressVValue = value;
    }
    addressWValue = TextureAddressMode.clamp;
    get addressW() { return this.addressWValue; }
    set addressW(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateEnum(value, TextureAddressMode);
        this.addressWValue = value;
    }
    minLodValue = CONFIG.defaultMinimumLod;
    get minLod() { return this.minLodValue; }
    set minLod(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateNumber(value);
        this.minLodValue = value;
    }
    maxLodValue = CONFIG.defaultMaximumLod;
    get maxLod() { return this.maxLodValue; }
    set maxLod(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateNumber(value);
        this.maxLodValue = value;
    }
    mipMapLevelOfDetailBiasValue = 0;
    get mipMapLevelOfDetailBias() { return this.mipMapLevelOfDetailBiasValue; }
    set mipMapLevelOfDetailBias(value) {
        if (Object.isFrozen(this))
            throw new Error("A bound render state or preset cannot be modified.");
        validateStateNumber(value);
        this.mipMapLevelOfDetailBiasValue = value;
    }
    validate() {
        if (this.minLod > this.maxLod)
            throw new RangeError("Minimum LOD cannot exceed maximum LOD.");
    }
    freeze() {
        this.validate();
        Object.freeze(this);
    }
    static pointClamp = SamplerState.preset({ filter: TextureFilter.point });
    static linearClamp = SamplerState.preset({});
    static linearWrap = SamplerState.preset({ addressU: TextureAddressMode.wrap, addressV: TextureAddressMode.wrap, addressW: TextureAddressMode.wrap });
    static preset(values) {
        const result = new SamplerState();
        Object.assign(result, values);
        result.freeze();
        return result;
    }
}
