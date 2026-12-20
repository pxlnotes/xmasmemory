export class InstancedVertexAttribute {
    index;
    componentCount;
    offset;
    normalized;
    constructor(index, componentCount, offset, normalized = false) {
        this.index = index;
        this.componentCount = componentCount;
        this.offset = offset;
        this.normalized = normalized;
        if (!Number.isInteger(index) || index < 0 || !Number.isInteger(componentCount) ||
            componentCount < 1 || componentCount > 4 || !Number.isInteger(offset) || offset < 0 || offset % 4 !== 0) {
            throw new RangeError("Invalid float-vector vertex attribute.");
        }
        Object.freeze(this);
    }
    /** @internal */
    validate(stride, maximumAttributes) {
        if (this.index >= maximumAttributes || this.offset > stride - this.componentCount * 4) {
            throw new RangeError("Vertex attribute exceeds the device limit or buffer stride.");
        }
    }
}
