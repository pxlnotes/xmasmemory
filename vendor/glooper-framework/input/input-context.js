export class InputContext {
    static backendValue;
    static get backend() {
        if (InputContext.backendValue === undefined) {
            throw new Error("Input is not available before the game platform is initialized.");
        }
        return InputContext.backendValue;
    }
    static attach(backend) {
        if (backend === undefined || backend === null) {
            throw new TypeError("backend cannot be null.");
        }
        InputContext.backendValue = backend;
    }
    static detach(backend) {
        if (InputContext.backendValue === backend) {
            InputContext.backendValue = undefined;
        }
    }
}
