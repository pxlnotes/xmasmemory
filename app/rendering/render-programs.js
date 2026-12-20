import { ShaderContent } from "./shader-content.js";
import { SHADER_CONFIG as CONFIG } from "./shader-config.js";
/** Mutable parameters belong to one render owner; source text may be shared by the two blocks. */
export class RenderPrograms {
    lighting = [];
    forward = [];
    sky;
    present;
    linearCopy;
    owned = [];
    constructor() { }
    static async create(source) {
        const result = new RenderPrograms();
        try {
            for (let i = 0; i < 2; i += 1) {
                const shader = await source.create(CONFIG.lighting, i !== 0);
                result.owned.push(shader);
                result.lighting.push(shader);
            }
            for (let i = 0; i < 4; i += 1) {
                const shader = await source.create(CONFIG.forward, (i & 1) !== 0, false, false, i >= 2);
                result.owned.push(shader);
                result.forward.push(shader);
            }
            result.sky = await source.create(CONFIG.sky);
            result.owned.push(result.sky);
            result.present = await source.create(CONFIG.present);
            result.owned.push(result.present);
            result.linearCopy = await source.create(CONFIG.linearCopy);
            result.owned.push(result.linearCopy);
            return result;
        }
        catch (error) {
            result.dispose();
            throw error;
        }
    }
    dispose() {
        for (let i = this.owned.length - 1; i >= 0; i -= 1)
            this.owned[i].dispose();
        this.owned.length = 0;
        this.lighting.length = 0;
        this.forward.length = 0;
        this.sky = undefined;
        this.present = undefined;
        this.linearCopy = undefined;
    }
}
