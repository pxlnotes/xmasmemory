import { checkedSeconds, checkedVolume, SoundEffect } from "../audio/sound-effect.js";
import { ContentManager } from "./content-manager.js";
import { UseAudioBinaryReader } from "./use-audio-binary-reader.js";
/** Owns audio independently of the graphics device and scene content. */
export class AudioContentManager extends ContentManager {
    backend;
    constructor(reader, backend) {
        super();
        this.backend = backend;
        this.setContentReader(reader);
        this.registerLoader(SoundEffect, {
            load: async (content, name) => {
                const extension = UseAudioBinaryReader.extension;
                const url = content.resolveAssetUrl(name, name.endsWith(extension) ? "" : extension);
                const data = UseAudioBinaryReader.read(await content.readBinary(url), url);
                return new SoundEffect(backend.createBuffer(data), data.frameCount / data.sampleRate);
            },
        });
    }
    setMasterVolume(volume, timeConstant = 0) {
        this.backend.setMasterVolume(checkedVolume(volume), checkedSeconds(timeConstant));
    }
    dispose() {
        try {
            super.dispose();
        }
        finally {
            this.backend.dispose();
        }
    }
}
