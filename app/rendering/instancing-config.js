import { InstancedVertexAttribute } from "@glooper/framework";
export const INSTANCING_CONFIG = Object.freeze({
    stride: 80, floatCount: 20, main: 0, sun: 1, point: 4, spot: 28, probe: 32, probeSun: 50, passCount: 51,
    attributes: Object.freeze([new InstancedVertexAttribute(8, 4, 0), new InstancedVertexAttribute(9, 4, 16),
        new InstancedVertexAttribute(10, 4, 32), new InstancedVertexAttribute(11, 4, 48), new InstancedVertexAttribute(12, 4, 64)]),
});
