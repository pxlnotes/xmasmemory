export var SoundState;
(function (SoundState) {
    SoundState[SoundState["Playing"] = 0] = "Playing";
    SoundState[SoundState["Paused"] = 1] = "Paused";
    SoundState[SoundState["Stopped"] = 2] = "Stopped";
})(SoundState || (SoundState = {}));
export function checkedVolume(value) {
    if (!Number.isFinite(value) || value < 0 || value > 1)
        throw new RangeError("Volume must be between 0 and 1.");
    return value;
}
export function checkedSeconds(value) {
    if (!Number.isFinite(value) || value < 0)
        throw new RangeError("Audio time must be finite and non-negative.");
    return value;
}
export class SoundEffect {
    buffer;
    duration;
    instances = new Set();
    disposed = false;
    constructor(buffer, duration) {
        this.buffer = buffer;
        this.duration = duration;
    }
    createInstance() {
        if (this.disposed)
            throw new Error("SoundEffect has been disposed.");
        const instance = new SoundEffectInstance(this.buffer.createVoice(), item => this.instances.delete(item));
        this.instances.add(instance);
        return instance;
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        const instances = Array.from(this.instances);
        for (let i = 0; i < instances.length; i++)
            instances[i].dispose();
        this.buffer.dispose();
    }
}
export class SoundEffectInstance {
    resource;
    release;
    disposed = false;
    constructor(resource, release) {
        this.resource = resource;
        this.release = release;
    }
    get voice() {
        if (this.disposed)
            throw new Error("SoundEffectInstance has been disposed.");
        return this.resource;
    }
    get state() { return this.voice.state; }
    get isLooped() { return this.voice.isLooped; }
    set isLooped(value) { this.voice.isLooped = value; }
    get volume() { return this.voice.volume; }
    set volume(value) { this.voice.volume = checkedVolume(value); }
    play(fadeInSeconds = 0, delaySeconds = 0) {
        this.voice.play(checkedSeconds(fadeInSeconds), checkedSeconds(delaySeconds));
    }
    pause() { this.voice.pause(); }
    resume() { this.voice.resume(); }
    stop(fadeOutSeconds = 0) { this.voice.stop(checkedSeconds(fadeOutSeconds)); }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.release(this);
        this.resource.dispose();
    }
}
