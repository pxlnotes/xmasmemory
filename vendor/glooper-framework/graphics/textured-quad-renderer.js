import { PrimitiveType } from "./primitive-type.js";
import { Shader } from "./shader.js";
import { TEXTURED_QUAD_RENDERER_CONFIG } from "./textured-quad-renderer-config.js";
import { VertexArray } from "./vertex-array.js";
import { VertexBuffer } from "./vertex-buffer.js";
const QUAD_VERTICES = new Float32Array([
    -0.5, 0.5, 0, 0, 0, -0.5, -0.5, 0, 0, 1, 0.5, -0.5, 0, 1, 1,
    -0.5, 0.5, 0, 0, 0, 0.5, -0.5, 0, 1, 1, 0.5, 0.5, 0, 1, 0,
]);
export class TexturedQuadRenderer {
    graphicsDevice;
    shader;
    texture;
    vertexBuffer;
    vertexArray;
    constructor(graphicsDevice, shader, texture) {
        this.graphicsDevice = graphicsDevice;
        this.shader = shader;
        this.texture = texture;
        this.vertexArray = new VertexArray(graphicsDevice);
        this.vertexBuffer = new VertexBuffer(graphicsDevice, QUAD_VERTICES);
        this.vertexArray.bind();
        this.vertexBuffer.bind();
        this.vertexArray.addAttribute(0, 3, 5 * 4, 0);
        this.vertexArray.addAttribute(1, 2, 5 * 4, 3 * 4);
        this.vertexBuffer.unbind();
        this.vertexArray.unbind();
    }
    static async createAsync(content, texture) {
        if (content === undefined || content === null) {
            throw new TypeError("content cannot be null.");
        }
        if (texture === undefined || texture === null) {
            throw new TypeError("texture cannot be null.");
        }
        return new TexturedQuadRenderer(content.graphicsDevice, await content.load(Shader, TEXTURED_QUAD_RENDERER_CONFIG.shaderAssetName), texture);
    }
    draw() {
        this.shader.use();
        this.texture.bind(TEXTURED_QUAD_RENDERER_CONFIG.textureSlot);
        this.vertexArray.bind();
        this.graphicsDevice.drawPrimitives(PrimitiveType.TriangleList, 0, 2);
        this.vertexArray.unbind();
        this.graphicsDevice.unbindTexture(TEXTURED_QUAD_RENDERER_CONFIG.textureSlot);
    }
}
