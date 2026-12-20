import { StaticTriangleCollisionWorld } from "./static-triangle-collision-world.js";
export class StaticCollisionWorld extends StaticTriangleCollisionWorld {
    constructor(triangles, spheres = [], cellSize) {
        super(triangles, spheres, cellSize);
    }
}
