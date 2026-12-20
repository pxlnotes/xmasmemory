import { MODEL_LOADER_CONFIG as CONFIG } from "./model-loader-config.js";
import { BasicEffect } from "../graphics/basic-effect.js";
import { Model } from "../graphics/model.js";
import { ModelMesh } from "../graphics/model-mesh.js";
import { ModelMeshPart } from "../graphics/model-mesh-part.js";
import { Texture2D } from "../graphics/texture2d.js";
import { VertexPositionNormalTexture } from "../graphics/vertex-position-normal-texture.js";
import { BoundingBox } from "../math/bounding-box.js";
import { MathHelper } from "../math/math-helper.js";
import { Vector2 } from "../math/vector2.js";
import { Vector3 } from "../math/vector3.js";
import { ModelLoadOptions } from "./model-load-options.js";
import { generateModelTangents } from "./model-tangent-generator.js";
import { USE_MESH_BINARY_CONFIG } from "./use-mesh-binary-config.js";
import { UseMeshBinaryReader } from "./use-mesh-binary-reader.js";
class ObjMaterial {
    name;
    static defaultMaterial = new ObjMaterial(CONFIG.defaultMaterialName);
    diffuseColor = Vector3.one;
    alpha = 1;
    diffuseTextureAssetName;
    constructor(name) {
        this.name = name;
    }
}
class ObjPartBuilder {
    materialName;
    trianglePositions;
    explicitVertices = new Map();
    vertices = [];
    indices = [];
    constructor(materialName) {
        this.materialName = materialName;
    }
    addVertex(reference, position, textureCoordinate, normal) {
        if (reference.normalIndex >= 0) {
            const key = `${reference.positionIndex}/${reference.textureIndex}/${reference.normalIndex}`;
            const existing = this.explicitVertices.get(key);
            if (existing !== undefined)
                return existing;
            const index = this.vertices.length;
            this.vertices.push(new VertexPositionNormalTexture(position, normal, textureCoordinate));
            this.explicitVertices.set(key, index);
            return index;
        }
        const generatedIndex = this.vertices.length;
        this.vertices.push(new VertexPositionNormalTexture(position, normal, textureCoordinate));
        return generatedIndex;
    }
}
class ObjMeshBuilder {
    partsByMaterial = new Map();
    parts = [];
    name;
    constructor(name) { this.name = name.trim().length === 0 ? CONFIG.generatedMeshNamePrefix : name; }
    getPart(materialName) {
        const existing = this.partsByMaterial.get(materialName);
        if (existing !== undefined)
            return existing;
        const part = new ObjPartBuilder(materialName);
        this.partsByMaterial.set(materialName, part);
        this.parts.push(part);
        return part;
    }
}
class ObjDocument {
    meshes = [];
    materials = new Map();
    bounds;
}
export class ModelLoader {
    async load(content, assetName) {
        return this.loadCore(content, assetName);
    }
    async loadWithOptions(content, assetName, options) {
        return this.loadCore(content, assetName, options);
    }
    async loadCore(content, assetName, options) {
        const binary = assetName.trim().toLowerCase().endsWith(USE_MESH_BINARY_CONFIG.extension);
        const path = ModelLoader.withExtension(assetName, binary ? USE_MESH_BINARY_CONFIG.extension : CONFIG.objFileExtension);
        const url = content.resolveAssetUrl(path);
        if (!binary && options?.layout !== undefined)
            throw new Error(`Unexpected binary layout for '${url}'.`);
        const document = binary
            ? ModelLoader.fromBinary(UseMeshBinaryReader.read(await content.readBinary(url), url), options?.layout)
            : await ModelLoader.parse(content, path, url);
        const meshes = [];
        try {
            for (let meshIndex = 0; meshIndex < document.meshes.length; meshIndex += 1) {
                const mesh = await ModelLoader.createMesh(content, document, document.meshes[meshIndex], options);
                if (mesh !== undefined)
                    meshes.push(mesh);
            }
            if (meshes.length === 0)
                throw new Error(`The model contains no drawable faces: '${url}'.`);
            return new Model(meshes, document.bounds, url);
        }
        catch (error) {
            for (let meshIndex = meshes.length - 1; meshIndex >= 0; meshIndex -= 1)
                meshes[meshIndex].dispose();
            throw error;
        }
    }
    static fromBinary(data, layout) {
        const document = new ObjDocument();
        const parts = [];
        if (layout === undefined) {
            document.meshes.push(new ObjMeshBuilder(CONFIG.defaultMeshName));
        }
        else {
            for (let i = 0; i < layout.meshes.length; i += 1) {
                const group = layout.meshes[i];
                const mesh = new ObjMeshBuilder(group.name);
                document.meshes.push(mesh);
                for (let j = 0; j < group.materialNames.length; j += 1) {
                    // Repeated material names must not merge distinct V2 ranges.
                    const part = new ObjPartBuilder(group.materialNames[j]);
                    parts.push(part);
                    mesh.parts.push(part);
                }
            }
            if (parts.length !== data.subMeshes.length)
                throw new Error(`Expected ${parts.length} submeshes in '${data.sourcePath}', found ${data.subMeshes.length}.`);
        }
        // V2 indices are global. Reuse a single lookup, resetting only referenced entries.
        const local = new Int32Array(data.vertices.length).fill(-1);
        let min = new Vector3(Infinity), max = new Vector3(-Infinity);
        for (let i = 0; i < data.subMeshes.length; i += 1) {
            const range = data.subMeshes[i];
            if (!range.indexCount) {
                if (layout)
                    throw new Error(`Empty mapped submesh ${i} in '${data.sourcePath}'.`);
                continue;
            }
            const part = parts[i] ?? new ObjPartBuilder(CONFIG.defaultMaterialName);
            if (!layout)
                document.meshes[0].parts.push(part);
            const retained = layout?.retainSubMesh === i ? [] : undefined;
            const end = range.startIndex + range.indexCount;
            for (let k = range.startIndex; k < end; k += 1) {
                const index = data.indices[k];
                let mapped = local[index];
                if (mapped < 0) {
                    // UseMeshBinaryReader has already converted position, normal and UV.
                    const v = data.vertices[index];
                    mapped = part.vertices.length;
                    local[index] = mapped;
                    part.vertices.push(new VertexPositionNormalTexture(v.position, v.normal, v.textureCoordinate));
                    min = Vector3.min(min, v.position);
                    max = Vector3.max(max, v.position);
                }
                part.indices.push(mapped);
                if (retained)
                    retained.push(Object.freeze(data.vertices[index].position.clone()));
            }
            if (retained)
                part.trianglePositions = Object.freeze(retained);
            for (let k = range.startIndex; k < end; k += 1)
                local[data.indices[k]] = -1;
        }
        document.bounds = new BoundingBox(min, max);
        return document;
    }
    static async createMesh(content, document, builder, options) {
        const parts = [];
        try {
            for (let partIndex = 0; partIndex < builder.parts.length; partIndex += 1) {
                const source = builder.parts[partIndex];
                if (source.indices.length === 0)
                    continue;
                const material = document.materials.get(source.materialName) ?? ObjMaterial.defaultMaterial;
                const texture = options?.loadMaterialTextures === false ? undefined :
                    await ModelLoader.tryLoadTexture(content, material.diffuseTextureAssetName);
                const effect = await BasicEffect.createAsync(content);
                effect.diffuseColor = material.diffuseColor;
                effect.alpha = material.alpha;
                effect.texture = texture;
                effect.textureEnabled = texture !== undefined;
                effect.vertexColorEnabled = false;
                effect.lightingEnabled = true;
                if (options === undefined) {
                    parts.push(ModelMeshPart.create(content.graphicsDevice, source.vertices, new Uint32Array(source.indices), effect));
                }
                else {
                    let min = source.vertices[0].position, max = min;
                    for (let i = 1; i < source.vertices.length; i += 1) {
                        min = Vector3.min(min, source.vertices[i].position);
                        max = Vector3.max(max, source.vertices[i].position);
                    }
                    const bounds = new BoundingBox(min, max), indices = new Uint32Array(source.indices);
                    if (options.generateTangents) {
                        const result = generateModelTangents(source.vertices, indices);
                        parts.push(ModelMeshPart.create(content.graphicsDevice, result.vertices, result.indices, effect, source.materialName, bounds, source.trianglePositions));
                    }
                    else
                        parts.push(ModelMeshPart.create(content.graphicsDevice, source.vertices, indices, effect, source.materialName, bounds, source.trianglePositions));
                }
            }
            return parts.length === 0 ? undefined : new ModelMesh(builder.name, parts);
        }
        catch (error) {
            for (let index = parts.length - 1; index >= 0; index -= 1)
                parts[index].dispose();
            throw error;
        }
    }
    static async tryLoadTexture(content, assetName) {
        if (assetName === undefined || assetName.trim().length === 0)
            return undefined;
        if (!await content.assetExists(assetName))
            return undefined;
        try {
            return await content.load(Texture2D, assetName);
        }
        catch (error) {
            if (error instanceof Error)
                return undefined;
            throw error;
        }
    }
    static async parse(content, objAssetName, objUrl) {
        const positions = [], textureCoordinates = [], normals = [];
        const document = new ObjDocument();
        let currentMesh = new ObjMeshBuilder(CONFIG.defaultMeshName);
        document.meshes.push(currentMesh);
        let currentMaterial = CONFIG.defaultMaterialName;
        const logicalLines = ModelLoader.readLogicalLines(await content.readText(objUrl));
        for (let lineIndex = 0; lineIndex < logicalLines.length; lineIndex += 1) {
            const line = ModelLoader.stripComment(logicalLines[lineIndex]).trim();
            if (line.length === 0)
                continue;
            const split = ModelLoader.splitDirective(line), directive = split.directive, value = split.value;
            if (directive === CONFIG.positionDirective) {
                positions.push(ModelLoader.parsePosition(value, objUrl, lineIndex + 1));
            }
            else if (directive === CONFIG.textureCoordinateDirective) {
                textureCoordinates.push(ModelLoader.parseTextureCoordinate(value, objUrl, lineIndex + 1));
            }
            else if (directive === CONFIG.normalDirective) {
                normals.push(ModelLoader.parseNormal(value, objUrl, lineIndex + 1));
            }
            else if (directive === CONFIG.faceDirective) {
                ModelLoader.parseFace(value, objUrl, lineIndex + 1, positions, textureCoordinates, normals, currentMesh.getPart(currentMaterial));
            }
            else if (directive === CONFIG.objectDirective || directive === CONFIG.groupDirective) {
                if (ModelLoader.hasDrawablePart(currentMesh)) {
                    const name = value.trim().length === 0 ?
                        `${CONFIG.generatedMeshNamePrefix}${document.meshes.length}` : value;
                    currentMesh = new ObjMeshBuilder(name);
                    document.meshes.push(currentMesh);
                }
                else if (value.trim().length > 0) {
                    document.meshes.pop();
                    currentMesh = new ObjMeshBuilder(value);
                    document.meshes.push(currentMesh);
                }
            }
            else if (directive === CONFIG.useMaterialDirective) {
                currentMaterial = value.trim().length === 0 ? CONFIG.defaultMaterialName : value;
            }
            else if (directive === CONFIG.materialLibraryDirective) {
                await ModelLoader.loadMaterialLibraries(content, document.materials, objAssetName, value);
            }
        }
        let hasPosition = false, minimum = Vector3.zero, maximum = Vector3.zero;
        for (let meshIndex = 0; meshIndex < document.meshes.length; meshIndex += 1) {
            const mesh = document.meshes[meshIndex];
            for (let partIndex = 0; partIndex < mesh.parts.length; partIndex += 1) {
                const part = mesh.parts[partIndex];
                for (let vertexIndex = 0; vertexIndex < part.vertices.length; vertexIndex += 1) {
                    const position = part.vertices[vertexIndex].position;
                    if (!hasPosition) {
                        minimum = position;
                        maximum = position;
                        hasPosition = true;
                    }
                    else {
                        minimum = Vector3.min(minimum, position);
                        maximum = Vector3.max(maximum, position);
                    }
                }
            }
        }
        if (!hasPosition)
            throw ModelLoader.error(objUrl, 0, "The file contains no supported face geometry.");
        document.bounds = new BoundingBox(minimum, maximum);
        return document;
    }
    static hasDrawablePart(mesh) {
        for (let index = 0; index < mesh.parts.length; index += 1) {
            if (mesh.parts[index].indices.length > 0)
                return true;
        }
        return false;
    }
    static readLogicalLines(source) {
        const sourceLines = source.replaceAll("\r", "").split("\n"), result = [];
        let continued = "";
        for (let lineIndex = 0; lineIndex < sourceLines.length; lineIndex += 1) {
            let line = sourceLines[lineIndex].trimEnd();
            const continues = line.endsWith("\\");
            if (continues) {
                line = line.slice(0, -1);
                continued += `${line} `;
                continue;
            }
            if (continued.length > 0) {
                result.push(continued + line);
                continued = "";
            }
            else
                result.push(line);
        }
        if (continued.length > 0)
            result.push(continued);
        return result;
    }
    static parsePosition(value, path, line) {
        const values = ModelLoader.splitWhitespace(value);
        if (values.length < 3)
            throw ModelLoader.error(path, line, "A vertex requires X, Y and Z values.");
        return new Vector3(ModelLoader.parseFloat(values[0], path, line), ModelLoader.parseFloat(values[1], path, line), ModelLoader.parseFloat(values[2], path, line));
    }
    static parseTextureCoordinate(value, path, line) {
        const values = ModelLoader.splitWhitespace(value);
        if (values.length === 0)
            throw ModelLoader.error(path, line, "A texture coordinate requires at least a U value.");
        const u = ModelLoader.parseFloat(values[0], path, line);
        const v = values.length > 1 ? ModelLoader.parseFloat(values[1], path, line) : 0;
        return new Vector2(u, Math.fround(1 - v));
    }
    static parseNormal(value, path, line) {
        const normal = ModelLoader.parsePosition(value, path, line);
        return normal.lengthSquared() <= 1e-12 ? Vector3.up : Vector3.normalize(normal);
    }
    static parseFace(value, path, line, positions, textureCoordinates, normals, part) {
        const tokens = ModelLoader.splitWhitespace(value);
        if (tokens.length < 3)
            throw ModelLoader.error(path, line, "A face requires at least three vertices.");
        const references = new Array(tokens.length);
        for (let index = 0; index < tokens.length; index += 1) {
            references[index] = ModelLoader.parseFaceVertex(tokens[index], positions.length, textureCoordinates.length, normals.length, path, line);
        }
        for (let triangle = 1; triangle < references.length - 1; triangle += 1) {
            const r0 = references[0], r1 = references[triangle], r2 = references[triangle + 1];
            const p0 = positions[r0.positionIndex], p1 = positions[r1.positionIndex];
            const p2 = positions[r2.positionIndex];
            let faceNormal = Vector3.cross(Vector3.subtract(p1, p0), Vector3.subtract(p2, p0));
            faceNormal = faceNormal.lengthSquared() <= 1e-12 ? Vector3.up : Vector3.normalize(faceNormal);
            ModelLoader.addFaceVertex(part, r0, p0, faceNormal, textureCoordinates, normals);
            ModelLoader.addFaceVertex(part, r1, p1, faceNormal, textureCoordinates, normals);
            ModelLoader.addFaceVertex(part, r2, p2, faceNormal, textureCoordinates, normals);
        }
    }
    static addFaceVertex(part, reference, position, generatedNormal, uvs, normals) {
        const uv = reference.textureIndex >= 0 ? uvs[reference.textureIndex] : Vector2.zero;
        const normal = reference.normalIndex >= 0 ? normals[reference.normalIndex] : generatedNormal;
        part.indices.push(part.addVertex(reference, position, uv, normal));
    }
    static parseFaceVertex(token, positionCount, textureCount, normalCount, path, line) {
        const values = token.split("/");
        if (values.length < 1 || values.length > 3 || (values[0] ?? "").trim().length === 0) {
            throw ModelLoader.error(path, line, `Invalid face vertex: '${token}'.`);
        }
        return {
            positionIndex: ModelLoader.resolveIndex(values[0], positionCount, CONFIG.positionItemName, path, line),
            textureIndex: values.length > 1 && values[1].length > 0 ?
                ModelLoader.resolveIndex(values[1], textureCount, CONFIG.textureCoordinateItemName, path, line) : -1,
            normalIndex: values.length > 2 && values[2].length > 0 ?
                ModelLoader.resolveIndex(values[2], normalCount, CONFIG.normalItemName, path, line) : -1,
        };
    }
    static resolveIndex(token, count, itemName, path, line) {
        if (!/^[+-]?\d+$/.test(token))
            throw ModelLoader.error(path, line, `Invalid ${itemName} index: '${token}'.`);
        const sourceIndex = Number(token);
        if (!Number.isSafeInteger(sourceIndex) || sourceIndex === 0) {
            throw ModelLoader.error(path, line, `Invalid ${itemName} index: '${token}'.`);
        }
        const index = sourceIndex > 0 ? sourceIndex - 1 : count + sourceIndex;
        if (index < 0 || index >= count)
            throw ModelLoader.error(path, line, `${itemName} index ${sourceIndex} is outside the available range.`);
        return index;
    }
    static async loadMaterialLibraries(content, materials, objAssetName, value) {
        const names = ModelLoader.tokenize(value), base = ModelLoader.directoryName(objAssetName);
        for (let index = 0; index < names.length; index += 1) {
            const assetName = ModelLoader.resolveRelativeAssetName(base, names[index]);
            if (!await content.assetExists(assetName))
                continue;
            await ModelLoader.parseMaterialLibrary(content, materials, assetName);
        }
    }
    static async parseMaterialLibrary(content, materials, assetName) {
        let current;
        const url = content.resolveAssetUrl(assetName);
        const lines = ModelLoader.readLogicalLines(await content.readText(url));
        const directory = ModelLoader.directoryName(assetName);
        for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
            const line = ModelLoader.stripComment(lines[lineIndex]).trim();
            if (line.length === 0)
                continue;
            const split = ModelLoader.splitDirective(line), directive = split.directive, value = split.value;
            if (directive === CONFIG.newMaterialDirective) {
                const name = value.trim().length === 0 ? `${CONFIG.generatedMaterialNamePrefix}${materials.size}` : value;
                current = new ObjMaterial(name);
                materials.set(name, current);
                continue;
            }
            if (current === undefined)
                continue;
            if (directive === CONFIG.diffuseColorDirective) {
                current.diffuseColor = ModelLoader.parseColor(value, url, lineIndex + 1);
            }
            else if (directive === CONFIG.alphaDirective) {
                current.alpha = MathHelper.clamp(ModelLoader.parseFirstFloat(value, url, lineIndex + 1), 0, 1);
            }
            else if (directive === CONFIG.transparencyDirective) {
                current.alpha = Math.fround(1 - MathHelper.clamp(ModelLoader.parseFirstFloat(value, url, lineIndex + 1), 0, 1));
            }
            else if (directive === CONFIG.diffuseTextureDirective) {
                const textureName = ModelLoader.parseTextureMapName(value);
                if (textureName !== undefined && textureName.trim().length > 0) {
                    current.diffuseTextureAssetName = ModelLoader.resolveRelativeAssetName(directory, textureName);
                }
            }
        }
    }
    static parseColor(value, path, line) {
        const values = ModelLoader.splitWhitespace(value);
        if (values.length < 3)
            throw ModelLoader.error(path, line, "A color requires R, G and B values.");
        return new Vector3(MathHelper.clamp(ModelLoader.parseFloat(values[0], path, line), 0, 1), MathHelper.clamp(ModelLoader.parseFloat(values[1], path, line), 0, 1), MathHelper.clamp(ModelLoader.parseFloat(values[2], path, line), 0, 1));
    }
    static parseFirstFloat(value, path, line) {
        const values = ModelLoader.splitWhitespace(value);
        if (values.length === 0)
            throw ModelLoader.error(path, line, "A numeric value is required.");
        return ModelLoader.parseFloat(values[0], path, line);
    }
    static parseTextureMapName(value) {
        const tokens = ModelLoader.tokenize(value);
        let index = 0;
        while (index < tokens.length && tokens[index].startsWith("-")) {
            const option = tokens[index++];
            let argumentCount = 1;
            if (option === "-mm")
                argumentCount = 2;
            else if (option === "-o" || option === "-s" || option === "-t") {
                argumentCount = ModelLoader.countVectorOptionArguments(tokens, index);
            }
            index = Math.min(tokens.length, index + argumentCount);
        }
        return index >= tokens.length ? undefined : ModelLoader.joinTokens(tokens, index);
    }
    static countVectorOptionArguments(tokens, start) {
        let count = 0;
        while (start + count < tokens.length && count < 3) {
            const value = Number(tokens[start + count]);
            if (!Number.isFinite(value))
                break;
            count += 1;
        }
        return Math.max(1, count);
    }
    static joinTokens(tokens, start) {
        let result = "";
        for (let index = start; index < tokens.length; index += 1) {
            if (result.length > 0)
                result += " ";
            result += tokens[index];
        }
        return result;
    }
    static parseFloat(value, path, line) {
        const result = Number(value);
        if (!Number.isFinite(result))
            throw ModelLoader.error(path, line, `Invalid floating-point value: '${value}'.`);
        const floatValue = Math.fround(result);
        if (!Number.isFinite(floatValue))
            throw ModelLoader.error(path, line, `The floating-point value must be finite: '${value}'.`);
        return floatValue;
    }
    static splitWhitespace(value) {
        const raw = value.trim();
        return raw.length === 0 ? [] : raw.split(/[ \t]+/);
    }
    static splitDirective(line) {
        const match = /[ \t]/.exec(line);
        if (match === null)
            return { directive: line, value: "" };
        return { directive: line.slice(0, match.index), value: line.slice(match.index + 1).trim() };
    }
    static stripComment(line) {
        let quote = "";
        for (let index = 0; index < line.length; index += 1) {
            const value = line[index];
            if (quote.length === 0 && (value === '"' || value === "'"))
                quote = value;
            else if (quote.length > 0 && value === quote)
                quote = "";
            else if (quote.length === 0 && value === "#")
                return line.slice(0, index);
        }
        return line;
    }
    static tokenize(value) {
        const result = [];
        let token = "", quote = "";
        for (let index = 0; index < value.length; index += 1) {
            const current = value[index];
            if (quote.length === 0 && (current === '"' || current === "'")) {
                quote = current;
                continue;
            }
            if (quote.length > 0 && current === quote) {
                quote = "";
                continue;
            }
            if (quote.length === 0 && /\s/.test(current)) {
                if (token.length > 0) {
                    result.push(token);
                    token = "";
                }
                continue;
            }
            token += current;
        }
        if (token.length > 0)
            result.push(token);
        return result;
    }
    static withExtension(assetName, extension) {
        const normalized = assetName.trim().replaceAll("\\", "/");
        return normalized.toLowerCase().endsWith(extension) ? normalized : normalized + extension;
    }
    static directoryName(assetName) {
        const index = assetName.lastIndexOf("/");
        return index < 0 ? "" : assetName.slice(0, index);
    }
    static resolveRelativeAssetName(base, referenced) {
        const normalized = referenced.trim().replaceAll("\\", "/");
        if (normalized.length === 0)
            throw new Error("Referenced content path cannot be empty.");
        if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized) || /^[a-z]+:\/\//i.test(normalized)) {
            throw new Error("Referenced content path must remain inside the Content root.");
        }
        const source = (base.length === 0 ? normalized : `${base}/${normalized}`).split("/");
        const output = [];
        for (let index = 0; index < source.length; index += 1) {
            const segment = source[index];
            if (segment.length === 0 || segment === ".")
                continue;
            if (segment === "..") {
                if (output.length === 0)
                    throw new Error("Referenced content path escapes Content.");
                output.pop();
            }
            else
                output.push(segment);
        }
        return output.join("/");
    }
    static error(path, line, message) {
        return new Error(`${line > 0 ? `${path}(${line})` : path}: ${message}`);
    }
}
