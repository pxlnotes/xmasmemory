import { AnimationBone, AnimationClip, AnimationFrame, SkinningData, SkinningVertexWeight, } from "../animation/skinning-data.js";
import { Color } from "../graphics/color.js";
import { SkinnedModel, SkinnedModelCustomTexture, SkinnedModelMaterial } from "../graphics/skinned-model.js";
import { SkinnedModelPart } from "../graphics/skinned-model-part.js";
import { Matrix } from "../math/matrix.js";
import { Vector2 } from "../math/vector2.js";
import { Vector3 } from "../math/vector3.js";
import { SKINNED_MODEL_LOADER_CONFIG as CONFIG } from "./skinned-model-loader-config.js";
import { UseMeshBinaryReader } from "./use-mesh-binary-reader.js";
import { UseContentJson } from "./use-content-json.js";
export class SkinnedModelLoader {
    async load(content, assetName) {
        if (content === undefined || content === null)
            throw new TypeError("content cannot be null.");
        const normalizedAssetName = SkinnedModelLoader.normalizePackageAssetName(assetName);
        const root = content.resolveAssetUrl(normalizedAssetName);
        const files = await content.listFiles(root);
        SkinnedModelLoader.validateManifest(files);
        const scenePath = SkinnedModelLoader.findOptionalExact(files, CONFIG.sceneManifestFileName);
        if (scenePath === undefined) {
            return SkinnedModelLoader.loadLegacy(content, normalizedAssetName, root, files);
        }
        const sceneUrl = SkinnedModelLoader.join(root, scenePath);
        const sceneText = await content.readText(sceneUrl);
        SkinnedModelLoader.validateJsonLength(sceneText, CONFIG.maximumSceneJsonFileLength, sceneUrl);
        const scene = UseContentJson.parseScene(sceneText, sceneUrl);
        SkinnedModelLoader.validateScene(scene);
        const materialSources = new Map();
        const materialCache = new Map();
        const materialIds = new Set(), materialPaths = new Set();
        for (let index = 0; index < scene.materials.length; index += 1) {
            const asset = scene.materials[index];
            const id = SkinnedModelLoader.requirePortableId(asset.id, `materials[${index}].id`, sceneUrl);
            SkinnedModelLoader.requireText(asset.name, `materials[${index}].name`, sceneUrl);
            const idKey = id.toLowerCase();
            if (materialIds.has(idKey))
                throw SkinnedModelLoader.error(sceneUrl, `Duplicate scene material id '${id}'.`);
            materialIds.add(idKey);
            const path = SkinnedModelLoader.resolvePackageFile(files, CONFIG.materialDirectoryName, asset.path, CONFIG.materialFileExtension, id);
            const pathKey = path.toLowerCase();
            if (materialPaths.has(pathKey))
                throw SkinnedModelLoader.error(sceneUrl, `More than one material resolves to '${path}'.`);
            materialPaths.add(pathKey);
            const url = SkinnedModelLoader.join(root, path), text = await content.readText(url);
            SkinnedModelLoader.validateJsonLength(text, CONFIG.maximumMaterialJsonFileLength, url);
            const document = UseContentJson.parseMaterial(text, url);
            if (document.id !== id || document.name !== asset.name)
                throw SkinnedModelLoader.error(url, "Scene material identity does not match material document.");
            SkinnedModelLoader.requireMatchingFileName(path, id, CONFIG.materialFileExtension, "material id");
            materialSources.set(id, { document, path: url });
        }
        const parts = [];
        let canonical;
        const skinnedFiles = SkinnedModelLoader.getFiles(files, CONFIG.skinnedDirectoryName, CONFIG.skinnedFileExtension);
        if (skinnedFiles.length <= 0 || skinnedFiles.length > CONFIG.maximumSceneAssets)
            throw SkinnedModelLoader.error(sceneUrl, "Multimesh scene has an invalid skinned-model file count.");
        const skinnedIds = new Set(), mappedMeshes = new Set(), mappedNodes = new Set();
        let characterNodeId;
        try {
            for (let index = 0; index < skinnedFiles.length; index += 1) {
                const path = skinnedFiles[index];
                const url = SkinnedModelLoader.join(root, path);
                const text = await content.readText(url);
                SkinnedModelLoader.validateJsonLength(text, CONFIG.maximumSkinnedJsonFileLength, url);
                const document = UseContentJson.parseSkinnedModel(text, url);
                const skinnedId = SkinnedModelLoader.requirePortableId(document.id, "id", url);
                const skinnedKey = skinnedId.toLowerCase();
                if (skinnedIds.has(skinnedKey))
                    throw SkinnedModelLoader.error(url, `Duplicate skinned-model id '${skinnedId}'.`);
                skinnedIds.add(skinnedKey);
                SkinnedModelLoader.requireMatchingFileName(path, skinnedId, CONFIG.skinnedFileExtension, "skinned-model id");
                const meshAsset = SkinnedModelLoader.findMesh(scene, document.meshId);
                const meshPath = SkinnedModelLoader.join(root, SkinnedModelLoader.resolvePackageFile(files, CONFIG.meshDirectoryName, meshAsset.path, CONFIG.meshFileExtension, meshAsset.id));
                const meshData = UseMeshBinaryReader.read(await content.readBinary(meshPath), meshPath);
                if (meshData.vertices.length !== meshAsset.vertexCount || meshData.indices.length !== meshAsset.indexCount) {
                    throw SkinnedModelLoader.error(sceneUrl, `Scene mesh '${meshAsset.id}' count does not match its binary asset.`);
                }
                const skinning = SkinnedModelLoader.skinning(document, meshData, url, canonical);
                if (canonical === undefined)
                    canonical = skinning;
                const node = SkinnedModelLoader.findNodeById(scene, document.rootNodeId);
                if (!node.enabled || node.meshId !== document.meshId)
                    throw SkinnedModelLoader.error(url, "Skinned root node is disabled or maps a different mesh.");
                const nodeKey = node.id.toLowerCase(), meshKey = document.meshId.toLowerCase();
                if (mappedNodes.has(nodeKey) || mappedMeshes.has(meshKey))
                    throw SkinnedModelLoader.error(url, "Scene node or mesh is mapped by more than one skinned document.");
                mappedNodes.add(nodeKey);
                mappedMeshes.add(meshKey);
                const materials = new Array(meshData.subMeshes.length);
                if (node.materialIds.length !== materials.length)
                    throw SkinnedModelLoader.error(url, "Scene material count does not match submesh count.");
                for (let materialIndex = 0; materialIndex < materials.length; materialIndex += 1) {
                    const materialId = node.materialIds[materialIndex];
                    let material = materialCache.get(materialId);
                    if (material === undefined) {
                        const materialSource = materialSources.get(materialId);
                        if (materialSource === undefined) {
                            throw new Error(`Material missing for part '${document.id}'.`);
                        }
                        material = SkinnedModelLoader.material(materialSource.document, normalizedAssetName, files, materialSource.path);
                        materialCache.set(materialId, material);
                    }
                    materials[materialIndex] = material;
                }
                const parentId = node.parentId;
                if (parentId === null || parentId.length === 0)
                    throw SkinnedModelLoader.error(url, "Character scene node has no valid parent.");
                if (characterNodeId === undefined)
                    characterNodeId = parentId;
                else if (characterNodeId !== parentId)
                    throw SkinnedModelLoader.error(url, "Character parts do not share one parent scene node.");
                parts.push(new SkinnedModelPart(content.graphicsDevice, skinnedId, SkinnedModelLoader.requireText(document.name, "name", url), document.rootNodeId, document.meshId, node.id, SkinnedModelLoader.sceneMatrix(node), meshData, skinning, materials));
            }
            if (parts.length === 0)
                throw new Error("USE package contains no skinned parts.");
            if (characterNodeId === undefined)
                throw SkinnedModelLoader.error(sceneUrl, "Character parent could not be resolved.");
            const characterNode = SkinnedModelLoader.findNodeById(scene, characterNodeId);
            if (!characterNode.enabled)
                throw SkinnedModelLoader.error(sceneUrl, "Character parent scene node is disabled.");
            return new SkinnedModel(normalizedAssetName, root, characterNode.id, SkinnedModelLoader.requireText(characterNode.name, "character name", sceneUrl), characterNode.id, parts);
        }
        catch (error) {
            for (let index = parts.length - 1; index >= 0; index -= 1)
                parts[index].dispose();
            throw error;
        }
    }
    static skinning(document, meshData, path, canonical) {
        if (document.formatVersion !== CONFIG.formatVersion)
            throw SkinnedModelLoader.error(path, `Unsupported skinned-model format version ${document.formatVersion}; expected ${CONFIG.formatVersion}.`);
        if (document.vertexCount <= 0 || document.vertexCount !== meshData.vertices.length)
            throw SkinnedModelLoader.error(path, `vertexCount ${document.vertexCount} does not match mesh vertex count ${meshData.vertices.length}.`);
        if (document.boneCount <= 0 || document.boneCount > SkinningData.maximumBones)
            throw SkinnedModelLoader.error(path, `boneCount must be in [1, ${SkinningData.maximumBones}], found ${document.boneCount}.`);
        if (document.bones.length !== document.boneCount)
            throw SkinnedModelLoader.error(path, `bones length ${document.bones.length} does not match boneCount ${document.boneCount}.`);
        const bones = new Array(document.bones.length);
        const bonePaths = new Set();
        for (let index = 0; index < bones.length; index += 1) {
            const source = document.bones[index];
            if (source === undefined || source.index !== index)
                throw SkinnedModelLoader.error(path, `Bone array position ${index} does not declare its exact ordered index.`);
            if (source.parentIndex < -1 || source.parentIndex >= document.boneCount)
                throw SkinnedModelLoader.error(path, `Bone ${index} has invalid parentIndex ${source.parentIndex}.`);
            const name = SkinnedModelLoader.requireText(source.name, `bones[${index}].name`, path);
            const bonePath = SkinnedModelLoader.requireText(source.path, `bones[${index}].path`, path);
            if (bonePaths.has(bonePath))
                throw SkinnedModelLoader.error(path, `Duplicate bone path '${bonePath}'.`);
            bonePaths.add(bonePath);
            bones[index] = new AnimationBone(source.index, source.parentIndex, name, bonePath, SkinnedModelLoader.matrix(source.bindPose, path, `bones[${index}].bindPose`), SkinnedModelLoader.matrix(source.localBindTransform, path, `bones[${index}].localBindTransform`));
        }
        const weights = SkinnedModelLoader.vertexWeights(document, path);
        const result = new SkinningData(bones, weights, SkinnedModelLoader.animationClips(document, path));
        if (canonical === undefined)
            return result;
        SkinnedModelLoader.validateSkinningCompatibility(canonical, result, path);
        return result.shareAnimationClipsFrom(canonical);
    }
    static vertexWeights(document, path) {
        if (document.weightedVertexCount !== document.vertexCount ||
            document.vertexWeights.length !== document.weightedVertexCount)
            throw SkinnedModelLoader.error(path, `GPU skinning requires exactly one weight record for every vertex. vertexCount=${document.vertexCount}, weightedVertexCount=${document.weightedVertexCount}, records=${document.vertexWeights.length}.`);
        const result = new Array(document.vertexCount), assigned = new Array(document.vertexCount);
        for (let index = 0; index < assigned.length; index += 1)
            assigned[index] = false;
        for (let sourceIndex = 0; sourceIndex < document.vertexWeights.length; sourceIndex += 1) {
            const source = document.vertexWeights[sourceIndex];
            const vertexIndex = source.vertexIndex;
            if (vertexIndex < 0 || vertexIndex >= document.vertexCount)
                throw SkinnedModelLoader.error(path, `vertexWeights[${sourceIndex}] references invalid vertex ${vertexIndex}.`);
            if (assigned[vertexIndex] === true)
                throw SkinnedModelLoader.error(path, `Duplicate weight record for vertex ${vertexIndex}.`);
            const indices = [source.boneIndex0, source.boneIndex1, source.boneIndex2, source.boneIndex3];
            const weights = [source.weight0, source.weight1, source.weight2, source.weight3];
            let sum = 0;
            for (let influence = 0; influence < 4; influence += 1) {
                const bone = indices[influence], weight = weights[influence];
                if (bone < 0 || bone >= document.boneCount)
                    throw SkinnedModelLoader.error(path, `Vertex weight ${sourceIndex}, influence ${influence} references invalid bone ${bone}.`);
                if (!Number.isFinite(weight) || weight < 0 || weight > 1)
                    throw SkinnedModelLoader.error(path, `Vertex weight ${sourceIndex}, influence ${influence} contains invalid value ${weight}.`);
                sum = Math.fround(sum + weight);
            }
            if (!Number.isFinite(sum) || sum <= CONFIG.weightEpsilon)
                throw SkinnedModelLoader.error(path, `Vertex ${vertexIndex} has a zero or non-finite weight sum.`);
            const inverse = Math.fround(1 / sum);
            result[vertexIndex] = new SkinningVertexWeight(vertexIndex, indices, [Math.fround(weights[0] * inverse), Math.fround(weights[1] * inverse),
                Math.fround(weights[2] * inverse), Math.fround(weights[3] * inverse)]);
            assigned[vertexIndex] = true;
        }
        for (let index = 0; index < assigned.length; index += 1)
            if (assigned[index] !== true)
                throw SkinnedModelLoader.error(path, `Vertex ${index} has no weight record.`);
        return result;
    }
    static animationClips(document, path) {
        if (document.clips.length > CONFIG.maximumAnimationClips)
            throw SkinnedModelLoader.error(path, `Clip count must be in [0, ${CONFIG.maximumAnimationClips}], found ${document.clips.length}.`);
        const clips = new Array(document.clips.length);
        const ids = new Set(), names = new Set();
        let totalTransforms = 0;
        for (let clipIndex = 0; clipIndex < clips.length; clipIndex += 1) {
            const source = document.clips[clipIndex];
            const id = SkinnedModelLoader.requireText(source.id, `clips[${clipIndex}].id`, path);
            const name = SkinnedModelLoader.requireText(source.name, `clips[${clipIndex}].name`, path);
            const idKey = id.toLowerCase(), nameKey = name.toLowerCase();
            if (ids.has(idKey))
                throw SkinnedModelLoader.error(path, `Duplicate animation clip id '${id}'.`);
            if (names.has(nameKey))
                throw SkinnedModelLoader.error(path, `Duplicate animation clip name '${name}'.`);
            ids.add(idKey);
            names.add(nameKey);
            SkinnedModelLoader.requireFinitePositive(source.durationSeconds, `clips[${clipIndex}].durationSeconds`, path);
            SkinnedModelLoader.requireFinitePositive(source.frameRate, `clips[${clipIndex}].frameRate`, path);
            if (source.frames.length <= 0 || source.frames.length > CONFIG.maximumFramesPerClip)
                throw SkinnedModelLoader.error(path, `Clip '${name}' frame count must be in [1, ${CONFIG.maximumFramesPerClip}], found ${source.frames.length}.`);
            totalTransforms += source.frames.length * document.boneCount;
            if (!Number.isSafeInteger(totalTransforms) || totalTransforms > CONFIG.maximumTotalBoneTransforms)
                throw SkinnedModelLoader.error(path, `Animation data exceeds the ${CONFIG.maximumTotalBoneTransforms} bone-transform safety budget.`);
            const frames = new Array(source.frames.length);
            let previousTime = -1;
            for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
                const frame = source.frames[frameIndex], time = frame.timeSeconds;
                if (!Number.isFinite(time) || time < 0)
                    throw SkinnedModelLoader.error(path, `Clip '${name}' frame ${frameIndex} has invalid timeSeconds ${time}.`);
                if (frameIndex === 0 && Math.abs(time) > CONFIG.timeTolerance)
                    throw SkinnedModelLoader.error(path, `Clip '${name}' must start at time zero; found ${time}.`);
                if (frameIndex > 0 && time <= previousTime)
                    throw SkinnedModelLoader.error(path, `Clip '${name}' frame times are not strictly increasing at frame ${frameIndex}.`);
                if (time > source.durationSeconds + CONFIG.timeTolerance)
                    throw SkinnedModelLoader.error(path, `Clip '${name}' frame ${frameIndex} time ${time} exceeds duration ${source.durationSeconds}.`);
                if (frame.boneTransforms.length !== document.boneCount)
                    throw SkinnedModelLoader.error(path, `Clip '${name}' frame ${frameIndex} has ${frame.boneTransforms.length} transforms; expected ${document.boneCount}.`);
                const transforms = new Array(document.boneCount);
                for (let boneIndex = 0; boneIndex < document.boneCount; boneIndex += 1) {
                    transforms[boneIndex] = SkinnedModelLoader.matrix(frame.boneTransforms[boneIndex], path, `clips[${clipIndex}].frames[${frameIndex}].boneTransforms[${boneIndex}]`);
                }
                frames[frameIndex] = new AnimationFrame(time, transforms);
                previousTime = time;
            }
            const last = frames[frames.length - 1].timeSeconds;
            if (frames.length > 1 && Math.abs(last - source.durationSeconds) > CONFIG.timeTolerance)
                throw SkinnedModelLoader.error(path, `Clip '${name}' final frame time ${last} does not match duration ${source.durationSeconds}.`);
            clips[clipIndex] = new AnimationClip(id, name, source.durationSeconds, source.frameRate, source.looping, frames);
        }
        return clips;
    }
    static validateSkinningCompatibility(canonical, candidate, path) {
        if (candidate.bones.length !== canonical.bones.length)
            throw SkinnedModelLoader.error(path, `Skeleton contains ${candidate.bones.length} bones; the canonical part contains ${canonical.bones.length}.`);
        for (let index = 0; index < canonical.bones.length; index += 1) {
            const expected = canonical.bones[index], actual = candidate.bones[index];
            if (actual.index !== expected.index || actual.parentIndex !== expected.parentIndex || actual.name !== expected.name || actual.path !== expected.path) {
                throw SkinnedModelLoader.error(path, `Bone ${index} identity/hierarchy does not match the canonical multimesh skeleton.`);
            }
        }
        if (candidate.clips.length !== canonical.clips.length)
            throw SkinnedModelLoader.error(path, `Animation clip count ${candidate.clips.length} does not match canonical count ${canonical.clips.length}.`);
        for (let clipIndex = 0; clipIndex < canonical.clips.length; clipIndex += 1) {
            const expected = canonical.clips[clipIndex], actual = candidate.clips[clipIndex];
            if (actual.id !== expected.id || actual.name !== expected.name || actual.isLooping !== expected.isLooping ||
                !SkinnedModelLoader.nearlyEqual(actual.durationSeconds, expected.durationSeconds) ||
                !SkinnedModelLoader.nearlyEqual(actual.frameRate, expected.frameRate) || actual.frames.length !== expected.frames.length) {
                throw SkinnedModelLoader.error(path, `Animation clip ${clipIndex} ('${actual.name}') metadata does not match the canonical clip graph.`);
            }
            for (let frameIndex = 0; frameIndex < expected.frames.length; frameIndex += 1) {
                const ef = expected.frames[frameIndex], af = actual.frames[frameIndex];
                if (!SkinnedModelLoader.nearlyEqual(af.timeSeconds, ef.timeSeconds) || af.boneTransforms.length !== ef.boneTransforms.length) {
                    throw SkinnedModelLoader.error(path, `Clip '${actual.name}' frame ${frameIndex} timing or bone count differs from the canonical clip graph.`);
                }
                for (let boneIndex = 0; boneIndex < ef.boneTransforms.length; boneIndex += 1) {
                    const left = af.boneTransforms[boneIndex].toArray(), right = ef.boneTransforms[boneIndex].toArray();
                    for (let component = 0; component < 16; component += 1)
                        if (!SkinnedModelLoader.nearlyEqual(left[component], right[component]))
                            throw SkinnedModelLoader.error(path, `Clip '${actual.name}' frame ${frameIndex}, bone ${boneIndex} differs from the canonical model-space pose.`);
                }
            }
        }
    }
    static nearlyEqual(left, right) {
        return Math.abs(left - right) <= CONFIG.animationCompatibilityTolerance * Math.max(1, Math.abs(left), Math.abs(right));
    }
    static material(document, assetName, files, path) {
        if (document.formatVersion !== CONFIG.formatVersion)
            throw SkinnedModelLoader.error(path, `Unsupported material format version ${document.formatVersion}; expected ${CONFIG.formatVersion}.`);
        const id = SkinnedModelLoader.requireText(document.id, "id", path), name = SkinnedModelLoader.requireText(document.name, "name", path);
        const shaderName = SkinnedModelLoader.requireText(document.shaderName, "shaderName", path);
        const renderMode = SkinnedModelLoader.requireText(document.renderMode, "renderMode", path);
        const mode = renderMode.toLowerCase();
        if (mode !== CONFIG.opaqueRenderMode.toLowerCase() && mode !== CONFIG.alphaCutoutRenderMode.toLowerCase() &&
            mode !== CONFIG.transparentRenderMode.toLowerCase())
            throw SkinnedModelLoader.error(path, `Unsupported material renderMode '${renderMode}'.`);
        SkinnedModelLoader.requireRange(document.baseColor.x, 0, 1, "baseColor.x", path);
        SkinnedModelLoader.requireRange(document.baseColor.y, 0, 1, "baseColor.y", path);
        SkinnedModelLoader.requireRange(document.baseColor.z, 0, 1, "baseColor.z", path);
        SkinnedModelLoader.requireRange(document.baseColor.w, 0, 1, "baseColor.w", path);
        SkinnedModelLoader.requireRange(document.metallic, 0, 1, "metallic", path);
        SkinnedModelLoader.requireRange(document.roughness, 0, 1, "roughness", path);
        SkinnedModelLoader.requireRange(document.normalStrength, 0, 4, "normalStrength", path);
        SkinnedModelLoader.requireNonNegative(document.emissiveColor.x, "emissiveColor.x", path);
        SkinnedModelLoader.requireNonNegative(document.emissiveColor.y, "emissiveColor.y", path);
        SkinnedModelLoader.requireNonNegative(document.emissiveColor.z, "emissiveColor.z", path);
        SkinnedModelLoader.requireNonNegative(document.emissiveIntensity, "emissiveIntensity", path);
        const glow = document.glowIntensity ?? 0;
        SkinnedModelLoader.requireNonNegative(glow, "glowIntensity", path);
        SkinnedModelLoader.requireFinite(document.tiling.x, "tiling.x", path);
        SkinnedModelLoader.requireFinite(document.tiling.y, "tiling.y", path);
        SkinnedModelLoader.requireFinite(document.offset.x, "offset.x", path);
        SkinnedModelLoader.requireFinite(document.offset.y, "offset.y", path);
        SkinnedModelLoader.requireRange(document.alphaCutoff, 0, 1, "alphaCutoff", path);
        const custom = new Array(document.customTextures.length);
        const customProperties = new Set();
        for (let index = 0; index < custom.length; index += 1) {
            const item = document.customTextures[index];
            const property = SkinnedModelLoader.requireText(item.propertyName, `customTextures[${index}].propertyName`, path);
            const key = property.toLowerCase();
            if (customProperties.has(key))
                throw SkinnedModelLoader.error(path, `Duplicate custom texture property '${property}'.`);
            customProperties.add(key);
            custom[index] = new SkinnedModelCustomTexture(property, SkinnedModelLoader.requireText(item.displayName, `customTextures[${index}].displayName`, path), SkinnedModelLoader.textureAsset(assetName, files, item.path, `customTextures[${index}]`, true, path));
        }
        const albedo = SkinnedModelLoader.textureAsset(assetName, files, document.textures.albedo, "albedo", true, path);
        return new SkinnedModelMaterial(id, name, shaderName, renderMode, new Color(document.baseColor.x, document.baseColor.y, document.baseColor.z, document.baseColor.w), document.metallic, document.roughness, document.normalStrength, new Vector3(document.emissiveColor.x, document.emissiveColor.y, document.emissiveColor.z), document.emissiveIntensity, glow, new Vector2(document.tiling.x, document.tiling.y), new Vector2(document.offset.x, document.offset.y), document.alphaCutoff, document.doubleSided, albedo, SkinnedModelLoader.textureAsset(assetName, files, document.textures.normal, "normal", false, path), SkinnedModelLoader.textureAsset(assetName, files, document.textures.metallic, "metallic", false, path), SkinnedModelLoader.textureAsset(assetName, files, document.textures.roughness, "roughness", false, path), SkinnedModelLoader.textureAsset(assetName, files, document.textures.height, "height", false, path), SkinnedModelLoader.textureAsset(assetName, files, document.textures.emissive, "emissive", false, path), SkinnedModelLoader.textureAsset(assetName, files, document.textures.alpha, "alpha", false, path), custom);
    }
    static sceneMatrix(node) {
        const p = node.transform.localPosition, s = node.transform.localScale;
        const source = node.transform.localRotation;
        const length = Math.hypot(source.x, source.y, source.z, source.w);
        if (!Number.isFinite(length) || length <= CONFIG.affineTolerance) {
            throw new Error(`Scene node '${node.id}' has an invalid local rotation.`);
        }
        const q = { x: source.x / length, y: source.y / length, z: source.z / length, w: source.w / length };
        const xx = q.x * q.x, yy = q.y * q.y, zz = q.z * q.z;
        const xy = q.x * q.y, xz = q.x * q.z, yz = q.y * q.z;
        const wx = q.w * q.x, wy = q.w * q.y, wz = q.w * q.z;
        const rotation = new Matrix(1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy), 0, 2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx), 0, 2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy), 0, 0, 0, 0, 1);
        const unityRow = Matrix.multiply(Matrix.multiply(Matrix.createScale(s.x, s.y, s.z), rotation), Matrix.createTranslation(p.x, p.y, p.z));
        return Matrix.multiply(Matrix.multiply(CONFIG.coordinateReflection, unityRow), CONFIG.coordinateReflection);
    }
    static matrix(v, path, field) {
        const values = [v.m11, v.m12, v.m13, v.m14, v.m21, v.m22, v.m23, v.m24,
            v.m31, v.m32, v.m33, v.m34, v.m41, v.m42, v.m43, v.m44];
        for (let index = 0; index < values.length; index += 1)
            if (!Number.isFinite(values[index]))
                throw SkinnedModelLoader.error(path, `${field} contains a non-finite matrix component.`);
        if (Math.abs(v.m41) > CONFIG.affineTolerance || Math.abs(v.m42) > CONFIG.affineTolerance ||
            Math.abs(v.m43) > CONFIG.affineTolerance || Math.abs(v.m44 - 1) > CONFIG.affineTolerance) {
            throw SkinnedModelLoader.error(path, `${field} contains a non-affine Unity matrix.`);
        }
        const transposedUnity = new Matrix(v.m11, v.m21, v.m31, v.m41, v.m12, v.m22, v.m32, v.m42, v.m13, v.m23, v.m33, v.m43, v.m14, v.m24, v.m34, v.m44);
        return Matrix.multiply(Matrix.multiply(CONFIG.coordinateReflection, transposedUnity), CONFIG.coordinateReflection);
    }
    static validateScene(scene) {
        const path = CONFIG.sceneManifestFileName;
        if (scene.formatVersion !== CONFIG.formatVersion)
            throw SkinnedModelLoader.error(path, `Unsupported scene format version ${scene.formatVersion}; expected ${CONFIG.formatVersion}.`);
        SkinnedModelLoader.requireText(scene.exporterVersion, "exporterVersion", path);
        SkinnedModelLoader.requireText(scene.sceneName, "sceneName", path);
        if (scene.coordinateSystem !== CONFIG.sceneCoordinateSystem)
            throw SkinnedModelLoader.error(path, `Unsupported coordinateSystem '${scene.coordinateSystem}'; expected '${CONFIG.sceneCoordinateSystem}'.`);
        if (scene.unit !== CONFIG.sceneUnit)
            throw SkinnedModelLoader.error(path, `Unsupported unit '${scene.unit}'; expected '${CONFIG.sceneUnit}'.`);
        if (scene.nodes.length <= 0 || scene.nodes.length > CONFIG.maximumSceneNodes)
            throw SkinnedModelLoader.error(path, `Scene node count must be in [1, ${CONFIG.maximumSceneNodes}], found ${scene.nodes.length}.`);
        if (scene.meshes.length <= 0 || scene.meshes.length > CONFIG.maximumSceneAssets || scene.materials.length <= 0 ||
            scene.materials.length > CONFIG.maximumSceneAssets || scene.vertexBakedAnimations.length > CONFIG.maximumSceneAssets) {
            throw SkinnedModelLoader.error(path, "Scene asset counts are outside supported limits.");
        }
        const nodeIds = new Set(), nodeIdsExact = new Set();
        for (let index = 0; index < scene.nodes.length; index += 1) {
            const node = scene.nodes[index], id = SkinnedModelLoader.requirePortableId(node.id, `nodes[${index}].id`, path);
            const key = id.toLowerCase();
            if (nodeIds.has(key) || nodeIdsExact.has(id))
                throw SkinnedModelLoader.error(path, `Duplicate scene node id '${id}'.`);
            nodeIds.add(key);
            nodeIdsExact.add(id);
            SkinnedModelLoader.requireText(node.name, `nodes[${index}].name`, path);
            SkinnedModelLoader.validateSceneTransform(node.transform, path, `nodes[${index}].transform`);
            if (node.parentId === null)
                throw SkinnedModelLoader.error(path, `nodes[${index}].parentId is null.`);
            if (node.parentId.length > 0)
                SkinnedModelLoader.requirePortableId(node.parentId, `nodes[${index}].parentId`, path);
            if (node.meshId === null)
                throw SkinnedModelLoader.error(path, `nodes[${index}].meshId is null.`);
            if (node.meshId.length > 0)
                SkinnedModelLoader.requirePortableId(node.meshId, `nodes[${index}].meshId`, path);
            const materialIds = new Set();
            for (let materialIndex = 0; materialIndex < node.materialIds.length; materialIndex += 1) {
                const materialId = SkinnedModelLoader.requirePortableId(node.materialIds[materialIndex], `nodes[${index}].materialIds[${materialIndex}]`, path), materialKey = materialId.toLowerCase();
                if (materialIds.has(materialKey))
                    throw SkinnedModelLoader.error(path, `Node '${id}' contains duplicate material id '${materialId}'.`);
                materialIds.add(materialKey);
            }
            if (node.vertexBakedAnimationId === null)
                throw SkinnedModelLoader.error(path, `nodes[${index}].vertexBakedAnimationId is null.`);
            if (node.vertexBakedAnimationId.length > 0)
                SkinnedModelLoader.requirePortableId(node.vertexBakedAnimationId, `nodes[${index}].vertexBakedAnimationId`, path);
        }
        for (let index = 0; index < scene.nodes.length; index += 1) {
            const node = scene.nodes[index], parent = node.parentId;
            if (parent.length > 0 && (parent === node.id || !nodeIdsExact.has(parent)))
                throw SkinnedModelLoader.error(path, `Node '${node.id}' references invalid parent '${parent}'.`);
        }
        const meshIds = new Set(), meshPaths = new Set();
        for (let index = 0; index < scene.meshes.length; index += 1) {
            const mesh = scene.meshes[index], id = SkinnedModelLoader.requirePortableId(mesh.id, `meshes[${index}].id`, path), key = id.toLowerCase();
            if (meshIds.has(key))
                throw SkinnedModelLoader.error(path, `Duplicate scene mesh id '${id}'.`);
            meshIds.add(key);
            SkinnedModelLoader.requireText(mesh.name, `meshes[${index}].name`, path);
            if (mesh.vertexCount <= 0 || mesh.indexCount <= 0)
                throw SkinnedModelLoader.error(path, `Scene mesh '${id}' must declare positive counts.`);
            const assetPath = mesh.path.toLowerCase();
            if (meshPaths.has(assetPath))
                throw SkinnedModelLoader.error(path, `Duplicate scene mesh path '${mesh.path}'.`);
            meshPaths.add(assetPath);
        }
        const materialIds = new Set(), materialPaths = new Set();
        for (let index = 0; index < scene.materials.length; index += 1) {
            const material = scene.materials[index], id = SkinnedModelLoader.requirePortableId(material.id, `materials[${index}].id`, path), key = id.toLowerCase();
            if (materialIds.has(key))
                throw SkinnedModelLoader.error(path, `Duplicate scene material id '${id}'.`);
            materialIds.add(key);
            SkinnedModelLoader.requireText(material.name, `materials[${index}].name`, path);
            const assetPath = material.path.toLowerCase();
            if (materialPaths.has(assetPath))
                throw SkinnedModelLoader.error(path, `Duplicate scene material path '${material.path}'.`);
            materialPaths.add(assetPath);
        }
    }
    static findMesh(scene, id) {
        for (let index = 0; index < scene.meshes.length; index += 1) {
            const mesh = scene.meshes[index];
            if (mesh?.id === id)
                return mesh;
        }
        throw new Error(`Scene mesh '${id}' was not found.`);
    }
    static findNodeById(scene, nodeId) {
        for (let index = 0; index < scene.nodes.length; index += 1) {
            const node = scene.nodes[index];
            if (node?.id === nodeId)
                return node;
        }
        throw new Error(`Scene node '${nodeId}' was not found.`);
    }
    static resolvePackageFile(files, directory, exportedPath, extension, expectedId) {
        const normalized = exportedPath.trim().replaceAll("\\", "/");
        const separator = normalized.lastIndexOf("/");
        const fileName = separator >= 0 ? normalized.substring(separator + 1) : normalized;
        if (fileName.length === 0 || fileName === "." || fileName === ".." ||
            !fileName.toLowerCase().endsWith(extension.toLowerCase())) {
            throw new Error(`Exported package file path is invalid: '${exportedPath}'.`);
        }
        if (!SkinnedModelLoader.isPortableSegment(fileName))
            throw new Error(`Exported package file name is not portable: '${fileName}'.`);
        if (expectedId !== undefined && fileName !== `${expectedId}${extension}`)
            throw new Error(`Exported package file '${fileName}' does not match id '${expectedId}'.`);
        const expected = `${directory}/${fileName}`;
        let differentCase = false;
        for (let index = 0; index < files.length; index += 1) {
            const candidate = files[index];
            if (candidate === expected)
                return candidate;
            if (candidate?.toLowerCase() === expected.toLowerCase())
                differentCase = true;
        }
        if (differentCase)
            throw new Error(`Package file casing differs from export: '${expected}'.`);
        throw new Error(`Package-local file was not found: '${expected}'.`);
    }
    static join(root, path) {
        return `${root.replace(/\/$/, "")}/${path.replace(/^\.\//, "").replace(/^\//, "")}`;
    }
    static async loadLegacy(content, assetName, root, files) {
        const skinnedPath = SkinnedModelLoader.getSingleFile(files, CONFIG.skinnedDirectoryName, CONFIG.skinnedFileExtension, "skinned-model");
        const skinnedUrl = SkinnedModelLoader.join(root, skinnedPath), skinnedText = await content.readText(skinnedUrl);
        SkinnedModelLoader.validateJsonLength(skinnedText, CONFIG.maximumSkinnedJsonFileLength, skinnedUrl);
        const document = UseContentJson.parseSkinnedModel(skinnedText, skinnedUrl);
        const id = SkinnedModelLoader.requireText(document.id, "id", skinnedUrl);
        SkinnedModelLoader.requireMatchingFileName(skinnedPath, id, CONFIG.skinnedFileExtension, "skinned-model id");
        const meshId = SkinnedModelLoader.requirePortableId(document.meshId, "meshId", skinnedUrl);
        const meshPath = SkinnedModelLoader.getSingleFile(files, CONFIG.meshDirectoryName, CONFIG.meshFileExtension, "mesh");
        SkinnedModelLoader.requireMatchingFileName(meshPath, meshId, CONFIG.meshFileExtension, "mesh id");
        const meshUrl = SkinnedModelLoader.join(root, meshPath), meshData = UseMeshBinaryReader.read(await content.readBinary(meshUrl), meshUrl);
        const skinning = SkinnedModelLoader.skinning(document, meshData, skinnedUrl, undefined);
        const materialPath = SkinnedModelLoader.getSingleFile(files, CONFIG.materialDirectoryName, CONFIG.materialFileExtension, "material");
        const materialUrl = SkinnedModelLoader.join(root, materialPath), materialText = await content.readText(materialUrl);
        SkinnedModelLoader.validateJsonLength(materialText, CONFIG.maximumMaterialJsonFileLength, materialUrl);
        const material = SkinnedModelLoader.material(UseContentJson.parseMaterial(materialText, materialUrl), assetName, files, materialUrl);
        SkinnedModelLoader.requireMatchingFileName(materialPath, material.id, CONFIG.materialFileExtension, "material id");
        const part = new SkinnedModelPart(content.graphicsDevice, id, SkinnedModelLoader.requireText(document.name, "name", skinnedUrl), SkinnedModelLoader.requireText(document.rootNodeId, "rootNodeId", skinnedUrl), meshId, document.rootNodeId, Matrix.identity, meshData, skinning, [material]);
        try {
            return new SkinnedModel(assetName, root, id, document.name, document.rootNodeId, [part]);
        }
        catch (error) {
            part.dispose();
            throw error;
        }
    }
    static normalizePackageAssetName(assetName) {
        if (typeof assetName !== "string")
            throw new TypeError("assetName cannot be null.");
        const value = assetName.trim().replaceAll("\\", "/").replace(/^\.\//, "").replace(/\/$/, "");
        if (value.length === 0 || value.startsWith("/") || /^[A-Za-z]:/.test(value) || value.includes("://"))
            throw new Error("Package asset name is invalid.");
        const segments = value.split("/");
        for (let index = 0; index < segments.length; index += 1) {
            const segment = segments[index];
            if (segment === ".." || segment.length === 0)
                throw new Error("Package asset name must remain inside Content.");
        }
        return value;
    }
    static validateManifest(files) {
        if (files === undefined || files === null)
            throw new TypeError("Package manifest cannot be null.");
        const names = new Set();
        for (let index = 0; index < files.length; index += 1) {
            const file = files[index];
            if (file === undefined)
                throw new Error(`Package manifest entry ${index} is missing.`);
            if (file.length === 0 || file !== file.trim() || file.includes("\\") || file.startsWith("/") || file.startsWith("./") ||
                /^[A-Za-z]:/.test(file) || file.includes("://"))
                throw new Error(`Package manifest entry is invalid: '${file}'.`);
            const segments = file.split("/");
            for (let part = 0; part < segments.length; part += 1)
                if (!SkinnedModelLoader.isPortableSegment(segments[part])) {
                    throw new Error(`Package manifest entry is not portable: '${file}'.`);
                }
            const key = file.toLowerCase();
            if (names.has(key))
                throw new Error(`Package manifest contains duplicate path '${file}'.`);
            names.add(key);
        }
    }
    static findOptionalExact(files, name) {
        let found, differentCase = false;
        for (let index = 0; index < files.length; index += 1) {
            const file = files[index];
            if (file === name) {
                if (found !== undefined)
                    throw new Error(`More than one '${name}' file was found.`);
                found = file;
            }
            else if (file.toLowerCase() === name.toLowerCase())
                differentCase = true;
        }
        if (found === undefined && differentCase)
            throw new Error(`Package file casing differs from '${name}'.`);
        return found;
    }
    static getFiles(files, directory, extension) {
        const result = [], prefix = `${directory}/`, extensionKey = extension.toLowerCase();
        for (let index = 0; index < files.length; index += 1) {
            const file = files[index];
            if (file.startsWith(prefix) && file.indexOf("/", prefix.length) < 0 && file.toLowerCase().endsWith(extensionKey))
                result.push(file);
        }
        result.sort((left, right) => { const folded = left.toLowerCase().localeCompare(right.toLowerCase()); return folded !== 0 ? folded : left.localeCompare(right); });
        return result;
    }
    static getSingleFile(files, directory, extension, role) {
        const matches = SkinnedModelLoader.getFiles(files, directory, extension);
        if (matches.length !== 1)
            throw new Error(`Expected exactly one ${role} file in '${directory}', found ${matches.length}.`);
        return matches[0];
    }
    static requireMatchingFileName(path, id, extension, role) {
        const slash = path.lastIndexOf("/"), name = slash < 0 ? path : path.substring(slash + 1), expected = `${id}${extension}`;
        if (name !== expected)
            throw new Error(`${role} '${id}' requires exact file name '${expected}', found '${name}'.`);
    }
    static requirePortableId(value, field, path) {
        const result = SkinnedModelLoader.requireText(value, field, path);
        if (!SkinnedModelLoader.isPortableSegment(result))
            throw SkinnedModelLoader.error(path, `${field} '${result}' is not a portable asset id.`);
        return result;
    }
    static isPortableSegment(value) {
        return value.length > 0 && value !== "." && value !== ".." && value === value.trim() && !/[<>:"/\\|?*\u0000-\u001f]/.test(value) &&
            !value.endsWith(".") && !value.endsWith(" ");
    }
    static validateJsonLength(text, maximum, path) {
        let length = 0;
        for (let index = 0; index < text.length; index += 1) {
            const code = text.charCodeAt(index);
            if (code < 0x80)
                length += 1;
            else if (code < 0x800)
                length += 2;
            else if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length && text.charCodeAt(index + 1) >= 0xdc00 && text.charCodeAt(index + 1) <= 0xdfff) {
                length += 4;
                index += 1;
            }
            else
                length += 3;
        }
        if (length <= 0 || length > maximum)
            throw SkinnedModelLoader.error(path, `JSON file length must be in [1, ${maximum}], found ${length}.`);
    }
    static requireText(value, field, path) {
        if (typeof value !== "string" || value.trim().length === 0 || value.length > CONFIG.maximumTextLength)
            throw SkinnedModelLoader.error(path, `${field} must contain between 1 and ${CONFIG.maximumTextLength} characters.`);
        return value;
    }
    static requireFinite(value, field, path) {
        if (!Number.isFinite(value))
            throw SkinnedModelLoader.error(path, `${field} must be finite.`);
    }
    static requireFinitePositive(value, field, path) {
        if (!Number.isFinite(value) || value <= 0)
            throw SkinnedModelLoader.error(path, `${field} must be finite and positive.`);
    }
    static requireNonNegative(value, field, path) {
        if (!Number.isFinite(value) || value < 0)
            throw SkinnedModelLoader.error(path, `${field} must be finite and non-negative.`);
    }
    static requireRange(value, min, max, field, path) {
        if (!Number.isFinite(value) || value < min || value > max)
            throw SkinnedModelLoader.error(path, `${field} must be in [${min}, ${max}].`);
    }
    static textureAsset(assetName, files, value, slot, required, path) {
        if (value === null || value.trim().length === 0) {
            if (required)
                throw SkinnedModelLoader.error(path, `${slot} texture is required.`);
            return undefined;
        }
        const local = SkinnedModelLoader.resolvePackageFile(files, CONFIG.textureDirectoryName, value, CONFIG.textureFileExtension);
        return SkinnedModelLoader.join(assetName, local);
    }
    static validateSceneTransform(transform, path, field) {
        SkinnedModelLoader.validateVector(transform.localPosition, path, `${field}.localPosition`);
        SkinnedModelLoader.validateQuaternion(transform.localRotation, path, `${field}.localRotation`);
        SkinnedModelLoader.validateScale(transform.localScale, path, `${field}.localScale`);
        SkinnedModelLoader.validateVector(transform.worldPosition, path, `${field}.worldPosition`);
        SkinnedModelLoader.validateQuaternion(transform.worldRotation, path, `${field}.worldRotation`);
        SkinnedModelLoader.validateScale(transform.worldScale, path, `${field}.worldScale`);
    }
    static validateVector(value, path, field) {
        if (!Number.isFinite(value.x) || !Number.isFinite(value.y) || !Number.isFinite(value.z))
            throw SkinnedModelLoader.error(path, `${field} must be finite.`);
    }
    static validateScale(value, path, field) {
        SkinnedModelLoader.validateVector(value, path, field);
        if (Math.abs(value.x) <= CONFIG.affineTolerance || Math.abs(value.y) <= CONFIG.affineTolerance || Math.abs(value.z) <= CONFIG.affineTolerance) {
            throw SkinnedModelLoader.error(path, `${field} contains a degenerate scale.`);
        }
    }
    static validateQuaternion(value, path, field) {
        const length = value.x * value.x + value.y * value.y + value.z * value.z + value.w * value.w;
        if (!Number.isFinite(length) || length <= CONFIG.affineTolerance * CONFIG.affineTolerance)
            throw SkinnedModelLoader.error(path, `${field} is invalid.`);
    }
    static error(path, message) {
        return new Error(`Invalid USE content '${path}': ${message}`);
    }
}
