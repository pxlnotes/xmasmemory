export class WebGpuDriverStateStatistics {
    frameNumber;
    pipelineBindCount;
    textureBindCount;
    vertexArrayBindCount;
    uniformUploadCount;
    instanceBufferUploadCount;
    instanceBufferUploadByteCount;
    bindGroupBindCount;
    indexedBatchCount;
    indexedBatchDrawCallCount;
    constructor(frameNumber, pipelineBindCount, textureBindCount, vertexArrayBindCount, uniformUploadCount, instanceBufferUploadCount, instanceBufferUploadByteCount, bindGroupBindCount, indexedBatchCount, indexedBatchDrawCallCount) {
        this.frameNumber = frameNumber;
        this.pipelineBindCount = pipelineBindCount;
        this.textureBindCount = textureBindCount;
        this.vertexArrayBindCount = vertexArrayBindCount;
        this.uniformUploadCount = uniformUploadCount;
        this.instanceBufferUploadCount = instanceBufferUploadCount;
        this.instanceBufferUploadByteCount = instanceBufferUploadByteCount;
        this.bindGroupBindCount = bindGroupBindCount;
        this.indexedBatchCount = indexedBatchCount;
        this.indexedBatchDrawCallCount = indexedBatchDrawCallCount;
    }
    /** @internal */
    static create(frameNumber, pipelineBindCount, textureBindCount, vertexArrayBindCount, uniformUploadCount, instanceBufferUploadCount, instanceBufferUploadByteCount, bindGroupBindCount, indexedBatchCount = 0, indexedBatchDrawCallCount = 0) {
        return new WebGpuDriverStateStatistics(frameNumber, pipelineBindCount, textureBindCount, vertexArrayBindCount, uniformUploadCount, instanceBufferUploadCount, instanceBufferUploadByteCount, bindGroupBindCount, indexedBatchCount, indexedBatchDrawCallCount);
    }
    tryGetDelta(earlier) {
        if (earlier === undefined || earlier === null || this.frameNumber !== earlier.frameNumber ||
            this.pipelineBindCount < earlier.pipelineBindCount ||
            this.textureBindCount < earlier.textureBindCount ||
            this.vertexArrayBindCount < earlier.vertexArrayBindCount ||
            this.uniformUploadCount < earlier.uniformUploadCount ||
            this.instanceBufferUploadCount < earlier.instanceBufferUploadCount ||
            this.instanceBufferUploadByteCount < earlier.instanceBufferUploadByteCount ||
            this.bindGroupBindCount < earlier.bindGroupBindCount ||
            this.indexedBatchCount < earlier.indexedBatchCount ||
            this.indexedBatchDrawCallCount < earlier.indexedBatchDrawCallCount)
            return undefined;
        return new WebGpuDriverStateStatistics(this.frameNumber, this.pipelineBindCount - earlier.pipelineBindCount, this.textureBindCount - earlier.textureBindCount, this.vertexArrayBindCount - earlier.vertexArrayBindCount, this.uniformUploadCount - earlier.uniformUploadCount, this.instanceBufferUploadCount - earlier.instanceBufferUploadCount, this.instanceBufferUploadByteCount - earlier.instanceBufferUploadByteCount, this.bindGroupBindCount - earlier.bindGroupBindCount, this.indexedBatchCount - earlier.indexedBatchCount, this.indexedBatchDrawCallCount - earlier.indexedBatchDrawCallCount);
    }
}
