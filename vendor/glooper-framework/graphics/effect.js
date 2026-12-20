import { Matrix } from "../math/matrix.js";
export class Effect {
    worldValue = Matrix.identity;
    viewValue = Matrix.identity;
    projectionValue = Matrix.identity;
    get world() { return this.worldValue.clone(); }
    set world(value) { this.worldValue = value.clone(); }
    get view() { return this.viewValue.clone(); }
    set view(value) { this.viewValue = value.clone(); }
    get projection() { return this.projectionValue.clone(); }
    set projection(value) { this.projectionValue = value.clone(); }
}
