import { requireInt32 } from "../math/numeric.js";
/** @internal TypeScript representation of the native source-generated JSON contract. */
export class UseContentJson {
    constructor() { }
    static parseMaterial(text, source) {
        const root = UseContentJson.parseRoot(text, source);
        return {
            formatVersion: UseContentJson.int(root, "formatVersion", source),
            id: UseContentJson.string(root, "id", source), name: UseContentJson.string(root, "name", source),
            shaderName: UseContentJson.string(root, "shaderName", source),
            shaderType: UseContentJson.optionalString(root, "shaderType", source),
            renderMode: UseContentJson.string(root, "renderMode", source),
            baseColor: UseContentJson.vector4(root, "baseColor", source),
            metallic: UseContentJson.float(root, "metallic", source),
            roughness: UseContentJson.float(root, "roughness", source),
            normalStrength: UseContentJson.float(root, "normalStrength", source),
            emissiveColor: UseContentJson.vector3(root, "emissiveColor", source),
            emissiveIntensity: UseContentJson.float(root, "emissiveIntensity", source),
            glowIntensity: UseContentJson.optionalFloat(root, "glowIntensity", source),
            textures: UseContentJson.textures(root, "textures", source),
            customTextures: UseContentJson.customTextures(root, "customTextures", source),
            tiling: UseContentJson.vector2(root, "tiling", source),
            offset: UseContentJson.vector2(root, "offset", source),
            alphaCutoff: UseContentJson.float(root, "alphaCutoff", source),
            doubleSided: UseContentJson.boolean(root, "doubleSided", source),
        };
    }
    static parseScene(text, source) {
        const root = UseContentJson.parseRoot(text, source);
        const nodeValues = UseContentJson.array(root, "nodes", source);
        const meshValues = UseContentJson.array(root, "meshes", source);
        const materialValues = UseContentJson.array(root, "materials", source);
        const nodes = new Array(nodeValues.length);
        const meshes = new Array(meshValues.length);
        const materials = new Array(materialValues.length);
        for (let index = 0; index < nodes.length; index += 1) {
            const value = UseContentJson.object(nodeValues[index], `${source}.nodes[${index}]`);
            const materialIdsRaw = UseContentJson.array(value, "materialIds", source);
            const materialIds = new Array(materialIdsRaw.length);
            for (let item = 0; item < materialIds.length; item += 1) {
                materialIds[item] = UseContentJson.valueString(materialIdsRaw[item], `${source}.nodes[${index}].materialIds[${item}]`);
            }
            nodes[index] = { id: UseContentJson.string(value, "id", source),
                parentId: UseContentJson.nullableString(value, "parentId", source),
                name: UseContentJson.string(value, "name", source),
                enabled: UseContentJson.boolean(value, "enabled", source),
                transform: UseContentJson.sceneTransform(value, "transform", source),
                meshId: UseContentJson.nullableString(value, "meshId", source), materialIds,
                vertexBakedAnimationId: UseContentJson.nullableString(value, "vertexBakedAnimationId", source) };
        }
        for (let index = 0; index < meshes.length; index += 1) {
            const value = UseContentJson.object(meshValues[index], `${source}.meshes[${index}]`);
            meshes[index] = { id: UseContentJson.string(value, "id", source), name: UseContentJson.string(value, "name", source),
                path: UseContentJson.string(value, "path", source), vertexCount: UseContentJson.int(value, "vertexCount", source),
                indexCount: UseContentJson.int(value, "indexCount", source) };
        }
        for (let index = 0; index < materials.length; index += 1) {
            const value = UseContentJson.object(materialValues[index], `${source}.materials[${index}]`);
            materials[index] = { id: UseContentJson.string(value, "id", source), name: UseContentJson.string(value, "name", source),
                path: UseContentJson.string(value, "path", source) };
        }
        return { formatVersion: UseContentJson.int(root, "formatVersion", source),
            exporterVersion: UseContentJson.string(root, "exporterVersion", source),
            sceneName: UseContentJson.string(root, "sceneName", source),
            coordinateSystem: UseContentJson.string(root, "coordinateSystem", source),
            unit: UseContentJson.string(root, "unit", source), nodes, meshes, materials,
            vertexBakedAnimations: UseContentJson.array(root, "vertexBakedAnimations", source) };
    }
    static parseSkinnedModel(text, source) {
        const root = UseContentJson.parseRoot(text, source);
        const boneValues = UseContentJson.array(root, "bones", source);
        const weightValues = UseContentJson.array(root, "vertexWeights", source);
        const clipValues = UseContentJson.array(root, "clips", source);
        const bones = new Array(boneValues.length);
        const weights = new Array(weightValues.length);
        const clips = new Array(clipValues.length);
        for (let index = 0; index < bones.length; index += 1) {
            const value = UseContentJson.object(boneValues[index], `${source}.bones[${index}]`);
            bones[index] = { index: UseContentJson.int(value, "index", source), parentIndex: UseContentJson.int(value, "parentIndex", source),
                name: UseContentJson.string(value, "name", source), path: UseContentJson.string(value, "path", source),
                bindPose: UseContentJson.matrix(value, "bindPose", source),
                localBindTransform: UseContentJson.matrix(value, "localBindTransform", source) };
        }
        for (let index = 0; index < weights.length; index += 1) {
            const value = UseContentJson.object(weightValues[index], `${source}.vertexWeights[${index}]`);
            weights[index] = { vertexIndex: UseContentJson.int(value, "vertexIndex", source),
                boneIndex0: UseContentJson.int(value, "boneIndex0", source), boneIndex1: UseContentJson.int(value, "boneIndex1", source),
                boneIndex2: UseContentJson.int(value, "boneIndex2", source), boneIndex3: UseContentJson.int(value, "boneIndex3", source),
                weight0: UseContentJson.float(value, "weight0", source), weight1: UseContentJson.float(value, "weight1", source),
                weight2: UseContentJson.float(value, "weight2", source), weight3: UseContentJson.float(value, "weight3", source) };
        }
        for (let index = 0; index < clips.length; index += 1) {
            const value = UseContentJson.object(clipValues[index], `${source}.clips[${index}]`);
            const frameValues = UseContentJson.array(value, "frames", source);
            const frames = new Array(frameValues.length);
            for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
                const frame = UseContentJson.object(frameValues[frameIndex], `${source}.clips[${index}].frames[${frameIndex}]`);
                const transformValues = UseContentJson.array(frame, "boneTransforms", source);
                const transforms = new Array(transformValues.length);
                for (let transformIndex = 0; transformIndex < transforms.length; transformIndex += 1) {
                    transforms[transformIndex] = UseContentJson.matrixValue(transformValues[transformIndex], source);
                }
                frames[frameIndex] = { timeSeconds: UseContentJson.float(frame, "timeSeconds", source), boneTransforms: transforms };
            }
            clips[index] = { id: UseContentJson.string(value, "id", source), name: UseContentJson.string(value, "name", source),
                durationSeconds: UseContentJson.float(value, "durationSeconds", source),
                frameRate: UseContentJson.float(value, "frameRate", source),
                looping: UseContentJson.boolean(value, "looping", source), frames };
        }
        return { formatVersion: UseContentJson.int(root, "formatVersion", source), id: UseContentJson.string(root, "id", source),
            name: UseContentJson.string(root, "name", source), rootNodeId: UseContentJson.string(root, "rootNodeId", source),
            meshId: UseContentJson.string(root, "meshId", source), vertexCount: UseContentJson.int(root, "vertexCount", source),
            boneCount: UseContentJson.int(root, "boneCount", source),
            weightedVertexCount: UseContentJson.int(root, "weightedVertexCount", source), bones, vertexWeights: weights, clips };
    }
    static parseRoot(text, source) {
        let parsed;
        try {
            parsed = JSON.parse(text);
        }
        catch (error) {
            throw new Error(`${source}: invalid JSON.`, { cause: error });
        }
        return UseContentJson.object(parsed, source);
    }
    static object(value, path) {
        if (typeof value !== "object" || value === null || Array.isArray(value))
            throw new Error(`${path}: object is required.`);
        return value;
    }
    static required(object, name, source) {
        if (!Object.prototype.hasOwnProperty.call(object, name))
            throw new Error(`${source}: required JSON property '${name}' is missing.`);
        return object[name];
    }
    static valueString(value, path) {
        if (typeof value !== "string")
            throw new Error(`${path}: string is required.`);
        return value;
    }
    static string(object, name, source) {
        return UseContentJson.valueString(UseContentJson.required(object, name, source), `${source}.${name}`);
    }
    static nullableString(object, name, source) {
        const value = UseContentJson.required(object, name, source);
        return value === null ? null : UseContentJson.valueString(value, `${source}.${name}`);
    }
    static optionalString(object, name, source) {
        if (!Object.prototype.hasOwnProperty.call(object, name))
            return undefined;
        const value = object[name];
        return value === null ? null : UseContentJson.valueString(value, `${source}.${name}`);
    }
    static float(object, name, source) {
        const value = UseContentJson.required(object, name, source);
        if (typeof value !== "number" || !Number.isFinite(value) || !Number.isFinite(Math.fround(value))) {
            throw new Error(`${source}.${name}: finite Float32 value is required.`);
        }
        return Math.fround(value);
    }
    static optionalFloat(object, name, source) {
        if (!Object.prototype.hasOwnProperty.call(object, name))
            return undefined;
        if (object[name] === null)
            return null;
        return UseContentJson.float(object, name, source);
    }
    static int(object, name, source) {
        const value = UseContentJson.required(object, name, source);
        if (typeof value !== "number")
            throw new Error(`${source}.${name}: Int32 value is required.`);
        return requireInt32(value, `${source}.${name}`);
    }
    static boolean(object, name, source) {
        const value = UseContentJson.required(object, name, source);
        if (typeof value !== "boolean")
            throw new Error(`${source}.${name}: boolean is required.`);
        return value;
    }
    static array(object, name, source) {
        const value = UseContentJson.required(object, name, source);
        if (!Array.isArray(value))
            throw new Error(`${source}.${name}: array is required.`);
        return value;
    }
    static vector2(object, name, source) {
        const value = UseContentJson.object(UseContentJson.required(object, name, source), `${source}.${name}`);
        return { x: UseContentJson.float(value, "x", source), y: UseContentJson.float(value, "y", source) };
    }
    static vector3(object, name, source) {
        const value = UseContentJson.object(UseContentJson.required(object, name, source), `${source}.${name}`);
        return { x: UseContentJson.float(value, "x", source), y: UseContentJson.float(value, "y", source),
            z: UseContentJson.float(value, "z", source) };
    }
    static vector4(object, name, source) {
        const value = UseContentJson.object(UseContentJson.required(object, name, source), `${source}.${name}`);
        return { x: UseContentJson.float(value, "x", source), y: UseContentJson.float(value, "y", source),
            z: UseContentJson.float(value, "z", source), w: UseContentJson.float(value, "w", source) };
    }
    static textures(object, name, source) {
        const value = UseContentJson.object(UseContentJson.required(object, name, source), `${source}.${name}`);
        return { albedo: UseContentJson.nullableString(value, "albedo", source), normal: UseContentJson.nullableString(value, "normal", source),
            metallic: UseContentJson.nullableString(value, "metallic", source), roughness: UseContentJson.nullableString(value, "roughness", source),
            height: UseContentJson.nullableString(value, "height", source), emissive: UseContentJson.nullableString(value, "emissive", source),
            alpha: UseContentJson.nullableString(value, "alpha", source) };
    }
    static customTextures(object, name, source) {
        const values = UseContentJson.array(object, name, source), result = new Array(values.length);
        for (let index = 0; index < result.length; index += 1) {
            const value = UseContentJson.object(values[index], `${source}.${name}[${index}]`);
            result[index] = { propertyName: UseContentJson.string(value, "propertyName", source),
                displayName: UseContentJson.string(value, "displayName", source), path: UseContentJson.string(value, "path", source) };
        }
        return result;
    }
    static sceneTransform(object, name, source) {
        const value = UseContentJson.object(UseContentJson.required(object, name, source), `${source}.${name}`);
        return { localPosition: UseContentJson.vector3(value, "localPosition", source),
            localRotation: UseContentJson.vector4(value, "localRotation", source), localScale: UseContentJson.vector3(value, "localScale", source),
            worldPosition: UseContentJson.vector3(value, "worldPosition", source), worldRotation: UseContentJson.vector4(value, "worldRotation", source),
            worldScale: UseContentJson.vector3(value, "worldScale", source) };
    }
    static matrix(object, name, source) {
        return UseContentJson.matrixValue(UseContentJson.required(object, name, source), `${source}.${name}`);
    }
    static matrixValue(raw, source) {
        const value = UseContentJson.object(raw, source);
        return {
            m11: UseContentJson.float(value, "m11", source), m12: UseContentJson.float(value, "m12", source),
            m13: UseContentJson.float(value, "m13", source), m14: UseContentJson.float(value, "m14", source),
            m21: UseContentJson.float(value, "m21", source), m22: UseContentJson.float(value, "m22", source),
            m23: UseContentJson.float(value, "m23", source), m24: UseContentJson.float(value, "m24", source),
            m31: UseContentJson.float(value, "m31", source), m32: UseContentJson.float(value, "m32", source),
            m33: UseContentJson.float(value, "m33", source), m34: UseContentJson.float(value, "m34", source),
            m41: UseContentJson.float(value, "m41", source), m42: UseContentJson.float(value, "m42", source),
            m43: UseContentJson.float(value, "m43", source), m44: UseContentJson.float(value, "m44", source)
        };
    }
}
