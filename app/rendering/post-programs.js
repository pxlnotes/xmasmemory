import { ShaderContent } from "./shader-content.js";
import { SHADER_CONFIG as CONFIG } from "./shader-config.js";
/** One render owner's mutable programs; immutable text is shared through ShaderContent. */
export class PostPrograms {
    programs = new Map();
    owned = [];
    water = [];
    constructor() { }
    static async create(source) {
        const result = new PostPrograms();
        try {
            for (let i = 0; i < CONFIG.postPrograms.length; i += 1) {
                const name = CONFIG.postPrograms[i];
                const shader = await source.create(name);
                result.owned.push(shader);
                result.programs.set(name, shader);
            }
            for (let i = 0; i < CONFIG.interiorPrograms.length; i += 1) {
                const name = CONFIG.interiorPrograms[i];
                const shader = await source.create(name, true, false, true);
                result.owned.push(shader);
                result.programs.set(name, shader);
            }
            for (let i = 0; i < 2; i += 1) {
                const water = await source.create(CONFIG.water, i !== 0);
                result.owned.push(water);
                result.water.push(water);
            }
            return result;
        }
        catch (error) {
            result.dispose();
            throw error;
        }
    }
    get(name) {
        const shader = this.programs.get(name);
        if (shader === undefined)
            throw new Error(`Unknown or disposed post/effect program: ${name}.`);
        return shader;
    }
    dispose() {
        for (let i = this.owned.length - 1; i >= 0; i -= 1)
            this.owned[i].dispose();
        this.owned.length = 0;
        this.programs.clear();
        this.water.length = 0;
    }
}
