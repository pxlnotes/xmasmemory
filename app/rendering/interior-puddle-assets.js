import { BoundingBox, IndexBuffer, PrimitiveType, Texture2D, TextureColorSpace, TextureLoadOptions, Vector3, VertexArray, VertexBuffer } from "@glooper/framework";
import { PUDDLE_CONFIG as C } from "./interior-puddle-config.js";
import { INTERIOR_CONFIG } from "../scene/interior/interior-config.js";
/** Shared immutable geometry/mask from the kitchen floor already loaded with the scene. */
export class InteriorPuddleAssets {
    content;
    textures = [];
    bounds;
    mask;
    vao;
    vertices;
    indices;
    count;
    vertexCount;
    disposed = false;
    constructor(content, floor) {
        this.content = content;
        const height = sampleFloor(floor, C.center.x, C.center.y);
        if (height === undefined)
            throw new Error("Interior puddle center is outside its floor.");
        const minX = C.center.x - C.size.x * .5, maxX = minX + C.size.x, minZ = C.center.y - C.size.y * .5, maxZ = minZ + C.size.y, vertices = [], indices = [];
        let min = new Vector3(Infinity), max = new Vector3(-Infinity);
        for (let i = 0; i < floor.length; i += 1) {
            const t = floor[i];
            if (Math.abs(t[0].y - height) > C.floorTolerance || Math.abs(t[1].y - height) > C.floorTolerance || Math.abs(t[2].y - height) > C.floorTolerance)
                continue;
            let polygon = [t[0], t[1], t[2]];
            polygon = clip(polygon, minX, true, true);
            polygon = clip(polygon, maxX, true, false);
            polygon = clip(polygon, minZ, false, true);
            polygon = clip(polygon, maxZ, false, false);
            for (let j = 1; j + 1 < polygon.length; j += 1) {
                const tri = [polygon[0], polygon[j], polygon[j + 1]];
                for (let n = 0; n < 3; n += 1) {
                    const p = tri[n], y = p.y + C.floorOffset;
                    indices.push(indices.length);
                    vertices.push(p.x, y, p.z, 0, 1, 0, (p.x - minX) / C.size.x, (p.z - minZ) / C.size.y);
                    min = Vector3.min(min, new Vector3(p.x, y, p.z));
                    max = Vector3.max(max, new Vector3(p.x, y, p.z));
                }
            }
        }
        if (indices.length === 0)
            throw new Error("Interior puddle has no floor footprint.");
        this.bounds = new BoundingBox(min, max);
        this.count = indices.length / 3;
        this.vertexCount = indices.length;
        const resolution = C.maskSize, pixels = new Uint8Array(resolution * resolution * 4);
        for (let y = 0; y < resolution; y += 1)
            for (let x = 0; x < resolution; x += 1) {
                const u = (x + .5) / resolution, v = (y + .5) / resolution, qx = (u - .5) * 2, qy = (v - .5) * 2, angle = Math.atan2(qy, qx), radius = C.radius + C.shapeA * Math.sin(angle * C.frequencyA) + C.shapeB * Math.cos(angle * C.frequencyB);
                let coverage = Math.max(0, Math.min(1, (radius - Math.hypot(qx, qy)) / C.edge));
                coverage = coverage * coverage * (3 - 2 * coverage);
                const sample = sampleFloor(floor, minX + u * C.size.x, minZ + v * C.size.y);
                if (sample === undefined || Math.abs(sample - height) > C.maskFloorTolerance)
                    coverage = 0;
                const p = (y * resolution + x) * 4, value = Math.trunc(coverage * 255);
                pixels[p] = pixels[p + 1] = pixels[p + 2] = value;
                pixels[p + 3] = 255;
            }
        let vao, vb, ib, mask;
        try {
            const d = content.graphicsDevice;
            vao = new VertexArray(d);
            vao.bind();
            vb = new VertexBuffer(d, new Float32Array(vertices));
            vb.bind();
            vao.addAttribute(0, 3, 32, 0);
            vao.addAttribute(1, 3, 32, 12);
            vao.addAttribute(2, 2, 32, 24);
            ib = new IndexBuffer(d, new Uint32Array(indices));
            ib.bind();
            vao.unbind();
            mask = new Texture2D(d, resolution, resolution, pixels);
        }
        catch (error) {
            mask?.dispose();
            ib?.dispose();
            vb?.dispose();
            vao?.dispose();
            throw error;
        }
        this.vao = vao;
        this.vertices = vb;
        this.indices = ib;
        this.mask = mask;
    }
    static async create(content, black, scene) {
        const floor = [];
        for (let i = 0; i < scene.parts.length; i += 1) {
            const source = scene.parts[i];
            if (source.name !== INTERIOR_CONFIG.puddleFloor)
                continue;
            const vertices = source.part.trianglePositions;
            if (!vertices || vertices.length !== 6)
                throw new Error("Expected two triangles for " + source.name);
            for (let j = 0; j < vertices.length; j += 3)
                floor.push([vertices[j], vertices[j + 1], vertices[j + 2]]);
        }
        if (floor.length !== 2)
            throw new Error("Invalid puddle floor: " + INTERIOR_CONFIG.puddleFloor);
        const result = new InteriorPuddleAssets(content, floor);
        try {
            const options = new TextureLoadOptions(2147483647, TextureColorSpace.linear, true);
            for (const normal of C.textures)
                result.textures.push(await content.loadTexture2D(normal + INTERIOR_CONFIG.imageExtension, options));
            // Foam is disabled, but WebGPU still requires slot 2. InteriorMaterials owns this texture.
            result.textures.push(black);
            return result;
        }
        catch (error) {
            result.dispose();
            throw error;
        }
    }
    draw() { this.vao.bind(); try {
        this.content.graphicsDevice.drawIndexedPrimitives(PrimitiveType.TriangleList, 0, 0, this.vertexCount, 0, this.count);
    }
    finally {
        this.vao.unbind();
    } }
    dispose() { if (this.disposed)
        return; this.disposed = true; this.vao.dispose(); this.indices.dispose(); this.vertices.dispose(); this.mask.dispose(); this.textures.length = 0; }
}
function sampleFloor(triangles, x, z) {
    let height = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < triangles.length; i += 1) {
        const [a, b, c] = triangles[i], den = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
        if (Math.abs(den) < C.geometryEpsilon)
            continue;
        const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / den, v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / den;
        if (u < 0 || v < 0 || u + v > 1)
            continue;
        const y = u * a.y + v * b.y + (1 - u - v) * c.y;
        if (y >= C.floorMin && y <= C.floorMax)
            height = Math.max(height, y);
    }
    return Number.isFinite(height) ? height : undefined;
}
function clip(polygon, edge, x, greater) {
    const result = [];
    if (polygon.length === 0)
        return result;
    let previous = polygon[polygon.length - 1], a = x ? previous.x : previous.z, insideA = greater ? a >= edge : a <= edge;
    for (let i = 0; i < polygon.length; i += 1) {
        const current = polygon[i], b = x ? current.x : current.z, insideB = greater ? b >= edge : b <= edge;
        if (insideA !== insideB)
            result.push(Vector3.add(previous, Vector3.multiply(Vector3.subtract(current, previous), (edge - a) / (b - a))));
        if (insideB)
            result.push(current);
        previous = current;
        a = b;
        insideA = insideB;
    }
    return result;
}
