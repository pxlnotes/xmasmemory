import { BrowserAudioVoice } from "./browser-audio-voice.js";
export class BrowserAudioBackend {
    lifetime = new AbortController();
    unlock = new AbortController();
    context = new AudioContext();
    output = this.context.createGain();
    get signal() { return this.lifetime.signal; }
    constructor() {
        this.output.connect(this.context.destination);
        if (this.context.state === "running")
            return;
        const resume = () => {
            void this.context.resume().then(() => this.unlock.abort(), () => { });
        };
        const options = { capture: true, signal: this.unlock.signal };
        window.addEventListener("pointerdown", resume, options);
        window.addEventListener("keydown", resume, options);
        window.addEventListener("click", resume, options);
    }
    setMasterVolume(volume, timeConstant) {
        const now = this.context.currentTime;
        const gain = this.output.gain;
        const current = gain.value;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(current, now);
        if (timeConstant > 0)
            gain.setTargetAtTime(volume, now, timeConstant);
        else
            gain.setValueAtTime(volume, now);
    }
    createBuffer(data) {
        if (this.signal.aborted)
            throw new Error("Audio output has been disposed.");
        const buffer = this.context.createBuffer(data.channels, data.frameCount, data.sampleRate);
        const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
        for (let frame = 0, offset = 0; frame < data.frameCount; frame++, offset += 4) {
            left[frame] = data.pcm.getInt16(offset, true) / 32768;
            right[frame] = data.pcm.getInt16(offset + 2, true) / 32768;
        }
        return new BrowserAudioBuffer(this.context, this.output, buffer);
    }
    dispose() {
        if (this.signal.aborted)
            return;
        this.lifetime.abort();
        this.unlock.abort();
        this.output.disconnect();
        void this.context.close().catch(() => { });
    }
}
class BrowserAudioBuffer {
    context;
    output;
    buffer;
    constructor(context, output, buffer) {
        this.context = context;
        this.output = output;
        this.buffer = buffer;
    }
    createVoice() {
        if (!this.buffer)
            throw new Error("Audio buffer has been disposed.");
        return new BrowserAudioVoice(this.context, this.output, this.buffer);
    }
    dispose() { this.buffer = undefined; }
}
