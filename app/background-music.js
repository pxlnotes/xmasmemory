import { SoundEffect } from "@glooper/framework";
import { GAME_CONFIG } from "./game-config.js";
const music = GAME_CONFIG.backgroundMusic;
/** One music timeline, independent of room and renderer lifetimes. */
export class BackgroundMusic {
    createContent;
    content;
    theme;
    ending;
    current;
    request = 0;
    audible = true;
    disposed = false;
    constructor(createContent) {
        this.createContent = createContent;
    }
    get enabled() { return this.audible; }
    toggle() {
        this.audible = !this.audible;
        this.content?.setMasterVolume(this.audible ? 1 : 0, music.muteTimeConstant);
    }
    async start() {
        if (this.disposed || this.content)
            return;
        try {
            this.content = this.createContent();
            this.content.setMasterVolume(this.audible ? 1 : 0);
            this.theme = this.loadTrack(this.content, music.url);
            await this.playFromStart(this.theme, music.fadeInSeconds);
        }
        catch (error) {
            if (!this.disposed)
                console.warn("Background music unavailable; continuing without audio.", error);
            this.dispose();
        }
    }
    async loadTrack(content, name) {
        try {
            const sound = await content.load(SoundEffect, name);
            if (this.disposed)
                return undefined;
            const instance = sound.createInstance();
            instance.isLooped = true;
            instance.volume = music.volume;
            return instance;
        }
        catch (error) {
            if (!this.disposed)
                console.warn("Music unavailable: " + name, error);
            return undefined;
        }
    }
    restartForGame() {
        if (!this.content || !this.theme)
            return;
        this.ending ??= this.loadTrack(this.content, music.endingUrl);
        void this.playFromStart(this.theme, music.fadeInSeconds);
    }
    async playEnding() {
        if (this.ending)
            await this.playFromStart(this.ending, music.endingFadeInSeconds);
    }
    async playFromStart(track, fadeSeconds) {
        const request = ++this.request;
        const next = await track;
        if (!next || this.disposed || request !== this.request)
            return;
        try {
            const delay = this.current ? music.muteTimeConstant : 0;
            this.current?.stop(delay);
            next.play(fadeSeconds, delay);
            this.current = next;
        }
        catch (error) {
            console.warn("Music playback failed; continuing without audio.", error);
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.current = undefined;
        this.theme = undefined;
        this.ending = undefined;
        this.content?.dispose();
        this.content = undefined;
    }
}
