export class LoadingSequence {
    steps = [];
    get count() {
        return this.steps.length;
    }
    add(step) {
        this.steps.push(step);
    }
    getStep(index) {
        const step = this.steps[index];
        if (step === undefined) {
            throw new RangeError("Loading step index is out of range.");
        }
        return step;
    }
}
