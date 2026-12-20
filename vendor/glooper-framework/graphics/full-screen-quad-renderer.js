import { PrimitiveType } from "./primitive-type.js";
import { VertexArray } from "./vertex-array.js";
import { VertexBuffer } from "./vertex-buffer.js";
const FULL_SCREEN_QUAD_VERTICES = new Float32Array([
    -1, 1, 0, 0, 1, -1, -1, 0, 0, 0, 1, -1, 0, 1, 0,
    -1, 1, 0, 0, 1, 1, -1, 0, 1, 0, 1, 1, 0, 1, 1,
]);
const STRIDE = 5 * 4;
export class FullScreenQuadRenderer {
    graphicsDevice;
    vertexArray;
    vertexBuffer;
    disposed = false;
    constructor(graphicsDevice) {
        this.graphicsDevice = graphicsDevice;
        if (graphicsDevice === undefined || graphicsDevice === null) {
            throw new TypeError("graphicsDevice cannot be null.");
        }
        let vertexArray;
        let vertexBuffer;
        try {
            vertexArray = new VertexArray(graphicsDevice);
            vertexBuffer = new VertexBuffer(graphicsDevice, FULL_SCREEN_QUAD_VERTICES);
            vertexArray.bind();
            vertexBuffer.bind();
            vertexArray.addAttribute(0, 3, STRIDE, 0);
            vertexArray.addAttribute(1, 2, STRIDE, 3 * 4);
            vertexBuffer.unbind();
            vertexArray.unbind();
            this.vertexArray = vertexArray;
            this.vertexBuffer = vertexBuffer;
        }
        catch (error) {
            vertexBuffer?.unbind();
            vertexArray?.unbind();
            vertexBuffer?.dispose();
            vertexArray?.dispose();
            throw error;
        }
    }
    draw() {
        this.throwIfDisposed();
        this.vertexArray.bind();
        try {
            this.graphicsDevice.drawPrimitives(PrimitiveType.TriangleList, 0, 2);
        }
        finally {
            this.vertexArray.unbind();
        }
    }
    dispose() {
        if (this.disposed)
            return;
        try {
            this.vertexBuffer.dispose();
        }
        finally {
            try {
                this.vertexArray.dispose();
            }
            finally {
                this.disposed = true;
            }
        }
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("FullScreenQuadRenderer has been disposed.");
    }
}
