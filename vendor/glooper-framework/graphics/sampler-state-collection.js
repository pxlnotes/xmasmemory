/** Explicit indexed access in TypeScript; no Proxy allocations or hidden backend lookup. */
export class SamplerStateCollection {
    graphicsDevice;
    constructor(graphicsDevice) {
        this.graphicsDevice = graphicsDevice;
    }
    get count() { return this.graphicsDevice.graphicsCapabilities.maximumCombinedTextureSlots; }
    get(slot) { return this.graphicsDevice.getSamplerState(slot); }
    set(slot, state) { this.graphicsDevice.setSamplerState(slot, state); }
}
