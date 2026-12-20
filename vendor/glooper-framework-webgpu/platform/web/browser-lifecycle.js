export class BrowserLifecycle {
    running = false;
    runGameLoop(window, frame, verticalSynchronizationEnabled, activeFrameSleepMilliseconds, hasFrameCapacity) {
        if (window === undefined || window === null) {
            throw new TypeError("window cannot be null.");
        }
        if (frame === undefined || frame === null) {
            throw new TypeError("frame cannot be null.");
        }
        if (!Number.isInteger(activeFrameSleepMilliseconds) ||
            activeFrameSleepMilliseconds < 0) {
            throw new RangeError("activeFrameSleepMilliseconds must be a non-negative integer.");
        }
        if (this.running)
            throw new Error("The browser game loop is already running.");
        this.running = true;
        return new Promise((resolve, reject) => {
            let animationFrameId = 0;
            let timeoutId;
            let previousTimestamp;
            let clock = 0;
            // Discard the paused wall-clock interval, including when RAF delivered no inactive frame.
            const resetClock = () => { previousTimestamp = undefined; };
            globalThis.addEventListener("blur", resetClock);
            globalThis.addEventListener("focus", resetClock);
            document.addEventListener("visibilitychange", resetClock);
            const removeClockListeners = () => {
                globalThis.removeEventListener("blur", resetClock);
                globalThis.removeEventListener("focus", resetClock);
                document.removeEventListener("visibilitychange", resetClock);
            };
            const finish = () => {
                if (!this.running)
                    return;
                if (animationFrameId !== 0)
                    cancelAnimationFrame(animationFrameId);
                if (timeoutId !== undefined)
                    globalThis.clearTimeout(timeoutId);
                animationFrameId = 0;
                timeoutId = undefined;
                this.running = false;
                removeClockListeners();
                resolve();
            };
            const runFrame = (timestampMs) => {
                if (!window.isOpen) {
                    finish();
                    return;
                }
                try {
                    if (window.isActive) {
                        if (previousTimestamp !== undefined)
                            clock += Math.max(0, timestampMs - previousTimestamp);
                        previousTimestamp = timestampMs;
                    }
                    else
                        previousTimestamp = undefined;
                    // Keep the existing browser pacing, but do not run update/draw while
                    // the GPU already owns the maximum number of pending submissions.
                    if (hasFrameCapacity !== undefined && !hasFrameCapacity()) {
                        scheduleNextFrame();
                        return;
                    }
                    if (!frame(clock)) {
                        finish();
                        return;
                    }
                    scheduleNextFrame();
                }
                catch (error) {
                    if (animationFrameId !== 0)
                        cancelAnimationFrame(animationFrameId);
                    if (timeoutId !== undefined)
                        globalThis.clearTimeout(timeoutId);
                    animationFrameId = 0;
                    timeoutId = undefined;
                    this.running = false;
                    removeClockListeners();
                    reject(error instanceof Error ? error : new Error(String(error)));
                }
            };
            const scheduleNextFrame = () => {
                if (verticalSynchronizationEnabled) {
                    if (activeFrameSleepMilliseconds === 0) {
                        animationFrameId = requestAnimationFrame(runFrame);
                    }
                    else {
                        timeoutId = globalThis.setTimeout(() => {
                            timeoutId = undefined;
                            animationFrameId = requestAnimationFrame(runFrame);
                        }, activeFrameSleepMilliseconds);
                    }
                }
                else {
                    timeoutId = globalThis.setTimeout(() => {
                        timeoutId = undefined;
                        runFrame(performance.now());
                    }, activeFrameSleepMilliseconds);
                }
            };
            scheduleNextFrame();
        });
    }
}
