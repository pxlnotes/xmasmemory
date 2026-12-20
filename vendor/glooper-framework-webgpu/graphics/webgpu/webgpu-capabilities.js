export class WebGpuCapabilities {
    maximumVertexAttributes;
    maximumVertexBuffers;
    maximumUniformBufferBindingSize;
    maximumTextureDimension2D;
    maximumBindGroups;
    maximumBufferSize;
    maximumVertexBufferArrayStride;
    supportsTimestampQuery;
    supportsFloat32Filtering;
    presentationFormat;
    constructor(maximumVertexAttributes, maximumVertexBuffers, maximumUniformBufferBindingSize, maximumTextureDimension2D, maximumBindGroups, maximumBufferSize, maximumVertexBufferArrayStride, supportsTimestampQuery, supportsFloat32Filtering, presentationFormat) {
        this.maximumVertexAttributes = maximumVertexAttributes;
        this.maximumVertexBuffers = maximumVertexBuffers;
        this.maximumUniformBufferBindingSize = maximumUniformBufferBindingSize;
        this.maximumTextureDimension2D = maximumTextureDimension2D;
        this.maximumBindGroups = maximumBindGroups;
        this.maximumBufferSize = maximumBufferSize;
        this.maximumVertexBufferArrayStride = maximumVertexBufferArrayStride;
        this.supportsTimestampQuery = supportsTimestampQuery;
        this.supportsFloat32Filtering = supportsFloat32Filtering;
        this.presentationFormat = presentationFormat;
    }
}
