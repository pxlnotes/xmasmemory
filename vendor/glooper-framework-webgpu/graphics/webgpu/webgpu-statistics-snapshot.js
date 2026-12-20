/**
 * Caller-owned storage for a coherent snapshot of an active WebGPU frame.
 * Allocate once and reuse with WebGpuGraphicsDevice.tryCopyCurrentStatistics.
 * A successful copy overwrites every field; false leaves the storage unchanged.
 * Modifying this storage never changes the graphics device's counters.
 */
export class WebGpuStatisticsSnapshot {
    frameNumber = 0;
    submittedDrawCallCount = 0;
    submittedTriangleCount = 0;
    submittedLineCount = 0;
    pipelineBindCount = 0;
    textureBindCount = 0;
    vertexArrayBindCount = 0;
    uniformUploadCount = 0;
    instanceBufferUploadCount = 0;
    instanceBufferUploadByteCount = 0;
    bindGroupBindCount = 0;
    /** Non-empty logical batch API calls; not GPU multi-draw calls. */
    indexedBatchCount = 0;
    /** Actual drawIndexed calls encoded by batches; included in submittedDrawCallCount. */
    indexedBatchDrawCallCount = 0;
}
