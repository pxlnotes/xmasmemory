import { SHORE_MATERIAL_CONFIG as CONFIG } from "./shore-material-config.js";
export function bindShoreMaterial(shader, material, shore) {
    const active = shore !== undefined && shore.active && shore.material === material;
    shader.setInt(CONFIG.enabled, active ? 1 : 0);
    if (active) {
        shore.history.bind(CONFIG.wetSlot);
        shore.foam.bind(CONFIG.foamSlot);
        shader.setVector4(CONFIG.bounds, shore.bounds);
        shader.setVector4(CONFIG.shape, shore.shape);
        shader.setVector4(CONFIG.surface, shore.surface);
        shader.setVector4(CONFIG.residue, shore.residue);
        shader.setVector4(CONFIG.pattern, shore.pattern);
        shader.setFloat(CONFIG.edge, shore.edgeDepth);
        shader.setVector3(CONFIG.tint, shore.tint);
    }
    else {
        // WebGPU requires valid bindings even for disabled branches; these textures are not sampled.
        material.mask.bind(CONFIG.wetSlot);
        material.mask.bind(CONFIG.foamSlot);
    }
}
