export class GameWindow {
    resizedHandlers = [];
    addResizedHandler(handler) {
        this.resizedHandlers.push(handler);
    }
    removeResizedHandler(handler) {
        const index = this.resizedHandlers.indexOf(handler);
        if (index >= 0) {
            this.resizedHandlers.splice(index, 1);
        }
    }
    async executeLoadingStep(step, _presentFrame) {
        await step();
    }
    dispose() {
        this.close();
    }
    onResized(width, height) {
        for (let handlerIndex = 0; handlerIndex < this.resizedHandlers.length; handlerIndex += 1) {
            this.resizedHandlers[handlerIndex]?.(width, height);
        }
    }
}
