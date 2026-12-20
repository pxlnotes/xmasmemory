export const WEBGPU_CAPABILITIES_CONFIG = Object.freeze({
    optionalFeatures: Object.freeze([
        "timestamp-query",
        "float32-filterable",
    ]),
    minimumVertexAttributes: 8,
    minimumVertexBuffers: 1,
    minimumUniformBufferBindingSize: 16384,
    deviceLabel: "GLooper WebGPU device",
    uncapturedErrorPrefix: "WebGPU uncaptured error",
    maximumQueuedUncapturedErrors: 16,
});
