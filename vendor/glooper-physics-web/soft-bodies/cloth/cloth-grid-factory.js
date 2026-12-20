import { PhysicsVector3 } from "../../core/physics-vector3.js";
import { ClothAttachment } from "./cloth-attachment.js";
import { ClothConstraintKind } from "./cloth-constraint-kind.js";
import { ClothDistanceConstraint } from "./cloth-distance-constraint.js";
import { ClothGridEdge } from "./cloth-grid-edge.js";
import { ClothTriangle } from "./cloth-triangle.js";
import { DynamicCloth } from "./dynamic-cloth.js";
export class ClothGridFactory {
    constructor() { }
    static create(gridConfig, physicsConfig, attachedParticleIndices) {
        if (gridConfig === null || gridConfig === undefined)
            throw new TypeError("gridConfig is required.");
        if (physicsConfig === null || physicsConfig === undefined)
            throw new TypeError("physicsConfig is required.");
        if (attachedParticleIndices === null || attachedParticleIndices === undefined) {
            throw new TypeError("attachedParticleIndices is required.");
        }
        gridConfig.validate();
        physicsConfig.validate();
        const positions = buildPositions(gridConfig);
        const constraints = buildConstraints(gridConfig, physicsConfig, positions);
        const triangles = buildTriangles(gridConfig);
        const attachments = buildAttachments(positions, attachedParticleIndices);
        return DynamicCloth.create(physicsConfig, positions, constraints, triangles, attachments);
    }
    static createFourCornerAttachmentIndices(gridConfig) {
        if (gridConfig === null || gridConfig === undefined)
            throw new TypeError("gridConfig is required.");
        gridConfig.validate();
        return [
            gridConfig.getParticleIndex(0, 0),
            gridConfig.getParticleIndex(gridConfig.particleColumns - 1, 0),
            gridConfig.getParticleIndex(0, gridConfig.particleRows - 1),
            gridConfig.getParticleIndex(gridConfig.particleColumns - 1, gridConfig.particleRows - 1),
        ];
    }
    static createEdgeAttachmentIndices(gridConfig, edge) {
        if (gridConfig === null || gridConfig === undefined)
            throw new TypeError("gridConfig is required.");
        gridConfig.validate();
        if (edge === ClothGridEdge.firstColumn || edge === ClothGridEdge.lastColumn) {
            const column = edge === ClothGridEdge.firstColumn ? 0 : gridConfig.particleColumns - 1;
            const indices = new Array(gridConfig.particleRows);
            for (let row = 0; row < gridConfig.particleRows; row += 1) {
                indices[row] = gridConfig.getParticleIndex(column, row);
            }
            return indices;
        }
        if (edge === ClothGridEdge.firstRow || edge === ClothGridEdge.lastRow) {
            const row = edge === ClothGridEdge.firstRow ? 0 : gridConfig.particleRows - 1;
            const indices = new Array(gridConfig.particleColumns);
            for (let column = 0; column < gridConfig.particleColumns; column += 1) {
                indices[column] = gridConfig.getParticleIndex(column, row);
            }
            return indices;
        }
        throw new RangeError("edge is invalid.");
    }
}
function buildPositions(config) {
    const columnAxis = PhysicsVector3.normalize(config.columnDirection);
    const rawRowAxis = PhysicsVector3.subtract(config.rowDirection, PhysicsVector3.multiply(columnAxis, PhysicsVector3.dot(config.rowDirection, columnAxis)));
    const rowAxis = PhysicsVector3.normalize(rawRowAxis);
    const columnSpacing = config.width / (config.particleColumns - 1);
    const rowSpacing = config.length / (config.particleRows - 1);
    const positions = new Array(config.particleCount);
    for (let row = 0; row < config.particleRows; row += 1) {
        const rowOffset = PhysicsVector3.multiply(rowAxis, row * rowSpacing);
        for (let column = 0; column < config.particleColumns; column += 1) {
            positions[config.getParticleIndex(column, row)] = PhysicsVector3.add(config.origin, PhysicsVector3.add(PhysicsVector3.multiply(columnAxis, column * columnSpacing), rowOffset));
        }
    }
    return positions;
}
function buildConstraints(grid, physics, positions) {
    const structuralCount = (grid.particleColumns - 1) * grid.particleRows +
        (grid.particleRows - 1) * grid.particleColumns;
    const shearCount = 2 * (grid.particleColumns - 1) * (grid.particleRows - 1);
    const bendingCount = Math.max(0, grid.particleColumns - 2) * grid.particleRows +
        Math.max(0, grid.particleRows - 2) * grid.particleColumns;
    const constraints = new Array(structuralCount + shearCount + bendingCount);
    let next = 0;
    for (let row = 0; row < grid.particleRows; row += 1) {
        for (let column = 0; column < grid.particleColumns - 1; column += 1) {
            constraints[next] = createConstraint(positions, grid.getParticleIndex(column, row), grid.getParticleIndex(column + 1, row), physics.structuralCompliance, ClothConstraintKind.structural);
            next += 1;
        }
    }
    for (let row = 0; row < grid.particleRows - 1; row += 1) {
        for (let column = 0; column < grid.particleColumns; column += 1) {
            constraints[next] = createConstraint(positions, grid.getParticleIndex(column, row), grid.getParticleIndex(column, row + 1), physics.structuralCompliance, ClothConstraintKind.structural);
            next += 1;
        }
    }
    for (let row = 0; row < grid.particleRows - 1; row += 1) {
        for (let column = 0; column < grid.particleColumns - 1; column += 1) {
            constraints[next] = createConstraint(positions, grid.getParticleIndex(column, row), grid.getParticleIndex(column + 1, row + 1), physics.shearCompliance, ClothConstraintKind.shear);
            next += 1;
            constraints[next] = createConstraint(positions, grid.getParticleIndex(column + 1, row), grid.getParticleIndex(column, row + 1), physics.shearCompliance, ClothConstraintKind.shear);
            next += 1;
        }
    }
    for (let row = 0; row < grid.particleRows; row += 1) {
        for (let column = 0; column < grid.particleColumns - 2; column += 1) {
            constraints[next] = createConstraint(positions, grid.getParticleIndex(column, row), grid.getParticleIndex(column + 2, row), physics.bendingCompliance, ClothConstraintKind.bending);
            next += 1;
        }
    }
    for (let row = 0; row < grid.particleRows - 2; row += 1) {
        for (let column = 0; column < grid.particleColumns; column += 1) {
            constraints[next] = createConstraint(positions, grid.getParticleIndex(column, row), grid.getParticleIndex(column, row + 2), physics.bendingCompliance, ClothConstraintKind.bending);
            next += 1;
        }
    }
    if (next !== constraints.length)
        throw new Error("Cloth constraint topology size is inconsistent.");
    return constraints;
}
function buildTriangles(grid) {
    const quadCount = (grid.particleColumns - 1) * (grid.particleRows - 1);
    const triangles = new Array(quadCount * 2);
    let next = 0;
    for (let row = 0; row < grid.particleRows - 1; row += 1) {
        for (let column = 0; column < grid.particleColumns - 1; column += 1) {
            const topLeft = grid.getParticleIndex(column, row);
            const topRight = grid.getParticleIndex(column + 1, row);
            const bottomLeft = grid.getParticleIndex(column, row + 1);
            const bottomRight = grid.getParticleIndex(column + 1, row + 1);
            triangles[next] = new ClothTriangle(topLeft, bottomLeft, bottomRight);
            next += 1;
            triangles[next] = new ClothTriangle(topLeft, bottomRight, topRight);
            next += 1;
        }
    }
    return triangles;
}
function buildAttachments(positions, attachedParticleIndices) {
    const assigned = new Array(positions.length).fill(false);
    const attachments = new Array(attachedParticleIndices.length);
    for (let index = 0; index < attachedParticleIndices.length; index += 1) {
        const particleIndex = attachedParticleIndices[index];
        if (particleIndex === undefined || particleIndex < 0 || particleIndex >= positions.length) {
            throw new RangeError("attachedParticleIndices is invalid.");
        }
        if (assigned[particleIndex] === true) {
            throw new RangeError("A cloth particle cannot have duplicate attachments.");
        }
        const position = positions[particleIndex];
        if (position === undefined)
            throw new Error("Cloth position storage is inconsistent.");
        assigned[particleIndex] = true;
        attachments[index] = ClothAttachment.create(particleIndex, position);
    }
    return attachments;
}
function createConstraint(positions, first, second, compliance, kind) {
    const firstPosition = positions[first];
    const secondPosition = positions[second];
    if (firstPosition === undefined || secondPosition === undefined) {
        throw new Error("Cloth position storage is inconsistent.");
    }
    return new ClothDistanceConstraint(first, second, PhysicsVector3.subtract(secondPosition, firstPosition).length(), compliance, kind);
}
