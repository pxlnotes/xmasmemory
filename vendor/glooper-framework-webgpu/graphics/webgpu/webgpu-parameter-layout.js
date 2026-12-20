import { ShaderParameterInfo, ShaderParameterType } from "@glooper/framework";
import { WEBGPU_EXTENDED_CONFIG as CONFIG } from "./webgpu-extended-config.js";
const types = Object.freeze({
    float: { type: ShaderParameterType.float, wgsl: "f32", alignment: 4, components: 1 },
    int: { type: ShaderParameterType.int, wgsl: "i32", alignment: 4, components: 1 },
    vector2: { type: ShaderParameterType.vector2, wgsl: "vec2<f32>", alignment: 8, components: 2 },
    vector3: { type: ShaderParameterType.vector3, wgsl: "vec3<f32>", alignment: 16, components: 3 },
    vector4: { type: ShaderParameterType.vector4, wgsl: "vec4<f32>", alignment: 16, components: 4 },
    matrix: { type: ShaderParameterType.matrix, wgsl: "mat4x4<f32>", alignment: 16, components: 16 },
});
/** One declaration drives both WGSL structure and CPU offsets. Legacy metadata never enters this parser. */
export class WebGpuParameterLayout {
    parameters = [];
    resources = [];
    byName = new Map();
    resourcesByName = new Map();
    byteSize;
    uniformVisibility;
    declarations;
    static isExtended(source) {
        return source.includes(CONFIG.layoutMarker);
    }
    constructor(vertex, fragment, maximumBytes) {
        if (!WebGpuParameterLayout.isExtended(vertex) || !WebGpuParameterLayout.isExtended(fragment)) {
            throw new Error("Both shader stages must opt into GLOOPER_WEBGPU_LAYOUT_V1.");
        }
        const lines = (vertex + "\n" + fragment).split(/\r?\n/);
        let offsetBytes = 0, uniformVisibility = 0, wrappers = "", fields = "";
        for (let i = 0; i < lines.length; i += 1) {
            const line = lines[i].trim();
            if (line.startsWith(CONFIG.parameterDirective)) {
                const match = /^\/\/\s*@parameter\s+([A-Za-z_][A-Za-z0-9_]*)\s+(float|int|vector2|vector3|vector4|matrix)\s+(\d+)\s+(vertex|fragment|both)$/.exec(line);
                if (match === null)
                    throw new Error("Invalid V1 parameter declaration: " + line);
                const name = match[1], type = types[match[2]], count = Number(match[3]), visibility = stage(match[4]);
                if (!Number.isSafeInteger(count) || count <= 0 || count > maximumBytes / 4)
                    throw new RangeError("Invalid uniform array length.");
                const existing = this.byName.get(name);
                if (existing !== undefined) {
                    if (existing.info.type !== type.type || existing.info.elementCount !== count || existing.visibility !== visibility) {
                        throw new Error("Conflicting V1 parameter: " + name);
                    }
                    continue;
                }
                if (this.resourcesByName.has(name))
                    throw new Error("Parameter/resource name collision: " + name);
                const strideBytes = count > 1 ? align(type.components * 4, 16) : type.components * 4;
                offsetBytes = align(offsetBytes, count > 1 ? 16 : type.alignment);
                let wgslType = type.wgsl;
                if (count > 1) {
                    if (type.components < 4) {
                        const wrapper = "GlooperElement_" + name;
                        wrappers += `struct ${wrapper} { @size(16) value: ${type.wgsl}, }\n`;
                        wgslType = `array<${wrapper}, ${count}>`;
                    }
                    else
                        wgslType = `array<${type.wgsl}, ${count}>`;
                }
                const entry = Object.freeze({ name, info: new ShaderParameterInfo(type.type, count),
                    offset: offsetBytes / 4, stride: strideBytes / 4, components: type.components, visibility, wgslType });
                this.byName.set(name, entry);
                this.parameters.push(entry);
                fields += `  @align(${count > 1 ? 16 : type.alignment}) ${name}: ${wgslType},\n`;
                offsetBytes += strideBytes * count;
                uniformVisibility |= visibility;
            }
            else if (line.startsWith(CONFIG.resourceDirective)) {
                const match = /^\/\/\s*@resource\s+([A-Za-z_][A-Za-z0-9_]*)\s+(2d|cube|depth)\s+(\d+)\s+(float|unfilterable-float|depth)\s+(vertex|fragment|both)$/.exec(line);
                if (match === null)
                    throw new Error("Invalid V1 resource declaration: " + line);
                const name = match[1], kind = match[2], slot = Number(match[3]), sampleType = match[4];
                const visibility = stage(match[5]);
                if (!Number.isInteger(slot) || slot < 0 || slot >= CONFIG.maximumLogicalTextureSlots)
                    throw new RangeError("Invalid logical texture slot.");
                if ((kind === "depth") !== (sampleType === "depth"))
                    throw new Error("Depth resource and sample type must agree.");
                const dimension = kind === "cube" ? "cube" : "2d";
                const existing = this.resourcesByName.get(name);
                if (existing !== undefined) {
                    if (existing.dimension !== dimension || existing.defaultSlot !== slot || existing.sampleType !== sampleType || existing.visibility !== visibility) {
                        throw new Error("Conflicting V1 resource: " + name);
                    }
                    continue;
                }
                if (this.byName.has(name))
                    throw new Error("Parameter/resource name collision: " + name);
                if (this.resources.length >= CONFIG.maximumLogicalTextureSlots)
                    throw new Error("V1 texture count exceeds the supported shader contract.");
                const index = this.resources.length;
                const entry = Object.freeze({ name, dimension, sampleType, visibility,
                    defaultSlot: slot, textureBinding: 1 + index * 2, samplerBinding: 2 + index * 2 });
                this.resources.push(entry);
                this.resourcesByName.set(name, entry);
            }
            else if (/^\/\/\s*@(uniform|texture)\b/.test(line)) {
                throw new Error("V1 layouts cannot mix legacy offset metadata.");
            }
        }
        this.byteSize = align(offsetBytes, CONFIG.uniformAlignmentBytes);
        this.uniformVisibility = uniformVisibility;
        if (this.byteSize > maximumBytes)
            throw new RangeError("V1 uniform structure exceeds the device limit.");
        let declarations = wrappers;
        if (fields.length > 0)
            declarations += `struct ${CONFIG.uniformStruct} {\n${fields}}\n@group(0) @binding(0) var<uniform> ${CONFIG.uniformInstance}: ${CONFIG.uniformStruct};\n`;
        for (let i = 0; i < this.resources.length; i += 1) {
            const r = this.resources[i];
            const type = r.sampleType === "depth" ? "texture_depth_2d" : r.dimension === "cube" ? "texture_cube<f32>" : "texture_2d<f32>";
            declarations += `@group(0) @binding(${r.textureBinding}) var ${r.name}: ${type};\n`;
            declarations += `@group(0) @binding(${r.samplerBinding}) var ${r.name}Sampler: sampler;\n`;
        }
        this.declarations = declarations;
    }
    generate(source) {
        if (source.indexOf(CONFIG.declarationMarker) < 0 ||
            source.indexOf(CONFIG.declarationMarker) !== source.lastIndexOf(CONFIG.declarationMarker)) {
            throw new Error("V1 shader requires exactly one @glooper-declarations marker.");
        }
        return source.replace(CONFIG.declarationMarker, this.declarations);
    }
}
function align(value, alignment) { return Math.ceil(value / alignment) * alignment; }
function stage(value) { return value === "vertex" ? 1 : value === "fragment" ? 2 : 3; }
