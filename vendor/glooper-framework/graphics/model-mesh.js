import { ModelMeshPart } from "./model-mesh-part.js";
export class ModelMesh {
    name;
    meshParts;
    effectsValue = [];
    disposed = false;
    /** @internal */
    constructor(name, meshParts) {
        if (meshParts === undefined || meshParts === null)
            throw new TypeError("meshParts cannot be null.");
        if (meshParts.length === 0)
            throw new Error("ModelMesh requires a mesh part.");
        this.name = name.trim().length === 0 ? "Mesh" : name;
        this.meshParts = Object.freeze(meshParts.slice());
        this.refreshEffects();
    }
    get effects() {
        this.throwIfDisposed();
        this.refreshEffects();
        return this.effectsValue;
    }
    refreshEffects() {
        this.effectsValue.length = 0;
        for (let partIndex = 0; partIndex < this.meshParts.length; partIndex += 1) {
            const effect = this.meshParts[partIndex].effect;
            if (this.effectsValue.indexOf(effect) < 0)
                this.effectsValue.push(effect);
        }
    }
    draw(overrideEffect) {
        this.throwIfDisposed();
        if (arguments.length > 0 && (overrideEffect === undefined || overrideEffect === null)) {
            throw new TypeError("overrideEffect cannot be null.");
        }
        for (let index = 0; index < this.meshParts.length; index += 1) {
            this.meshParts[index].draw(overrideEffect);
        }
    }
    dispose() {
        if (this.disposed)
            return;
        for (let index = 0; index < this.meshParts.length; index += 1) {
            this.meshParts[index].dispose();
        }
        this.disposed = true;
    }
    throwIfDisposed() {
        if (this.disposed)
            throw new Error("ModelMesh has been disposed.");
    }
}
