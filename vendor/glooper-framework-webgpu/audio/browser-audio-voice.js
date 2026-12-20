import { SoundState } from "@glooper/framework";
export class BrowserAudioVoice {
    context;
    level;
    pending = new Set();
    active;
    loop = false;
    pausedFrame;
    startFrame = 0;
    buffer;
    constructor(context, output, buffer) {
        this.context = context;
        this.buffer = buffer;
        this.level = context.createGain();
        this.level.connect(output);
    }
    get state() {
        if (this.active)
            return SoundState.Playing;
        return this.pausedFrame === undefined ? SoundState.Stopped : SoundState.Paused;
    }
    get volume() { return this.level.gain.value; }
    set volume(value) { this.level.gain.value = value; }
    get isLooped() { return this.loop; }
    set isLooped(value) {
        this.loop = value;
        if (this.active)
            this.active.source.loop = value;
    }
    play(fadeInSeconds, delaySeconds) {
        this.stop(0);
        this.start(0, fadeInSeconds, delaySeconds);
    }
    start(frame, fadeSeconds, delaySeconds) {
        const buffer = this.buffer;
        if (!buffer)
            throw new Error("Audio voice has been disposed.");
        const start = this.context.currentTime + delaySeconds;
        // Buffer sources are single-use. The envelope belongs to this play, not to each loop.
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        source.loop = this.loop;
        const fade = this.context.createGain();
        if (fadeSeconds > 0) {
            fade.gain.setValueAtTime(0, start);
            fade.gain.linearRampToValueAtTime(1, start + fadeSeconds);
        }
        source.connect(fade).connect(this.level);
        const playback = { source, fade, start };
        source.onended = () => this.release(playback);
        source.start(start, frame / buffer.sampleRate);
        this.startFrame = frame;
        this.pausedFrame = undefined;
        this.active = playback;
        this.pending.add(playback);
    }
    pause() {
        if (!this.active || !this.buffer)
            return;
        const elapsed = Math.max(0, this.context.currentTime - this.active.start);
        const position = this.startFrame + Math.floor(elapsed * this.buffer.sampleRate);
        this.stop(0);
        if (this.loop || position < this.buffer.length)
            this.pausedFrame = position % this.buffer.length;
    }
    resume() {
        if (this.pausedFrame !== undefined)
            this.start(this.pausedFrame, 0, 0);
    }
    stop(fadeOutSeconds) {
        this.pausedFrame = undefined;
        const playback = this.active;
        if (!playback)
            return;
        this.active = undefined;
        const now = this.context.currentTime;
        if (fadeOutSeconds === 0 || now <= playback.start) {
            playback.source.stop();
            this.release(playback);
            return;
        }
        const gain = playback.fade.gain;
        const current = gain.value;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(current, now);
        gain.linearRampToValueAtTime(0, now + fadeOutSeconds);
        playback.source.stop(now + fadeOutSeconds);
    }
    release(playback) {
        if (this.active === playback)
            this.active = undefined;
        this.pending.delete(playback);
        playback.source.onended = null;
        playback.source.disconnect();
        playback.fade.disconnect();
    }
    dispose() {
        const pending = Array.from(this.pending);
        for (let i = 0; i < pending.length; i++) {
            const playback = pending[i];
            playback.source.stop();
            this.release(playback);
        }
        this.level.disconnect();
        this.buffer = undefined;
        this.pausedFrame = undefined;
    }
}
