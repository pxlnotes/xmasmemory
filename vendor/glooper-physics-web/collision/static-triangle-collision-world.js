import { PhysicsValidation } from "../core/physics-validation.js";
import { PhysicsVector3 } from "../core/physics-vector3.js";
import { PhysicsAabb } from "./physics-aabb.js";
import { PhysicsSphereConfig, PhysicsTriangleConfig, } from "./physics-collision-geometry.js";
const DEFAULT_CELL_SIZE = 32;
const RAY_INTERSECTION_EPSILON = 0.00001;
const MAXIMUM_DENSE_GRID_CELL_COUNT = 1_048_576;
const MAXIMUM_VISIT_STAMP = 2_147_483_647;
export var PhysicsStaticPrimitiveKind;
(function (PhysicsStaticPrimitiveKind) {
    PhysicsStaticPrimitiveKind[PhysicsStaticPrimitiveKind["triangle"] = 0] = "triangle";
    PhysicsStaticPrimitiveKind[PhysicsStaticPrimitiveKind["sphere"] = 1] = "sphere";
})(PhysicsStaticPrimitiveKind || (PhysicsStaticPrimitiveKind = {}));
export class PhysicsRaycastHit {
    primitiveKind;
    primitiveIndex;
    surfaceId;
    point;
    normal;
    distance;
    constructor(first, second, third, fourth, fifth, sixth) {
        if (sixth === undefined) {
            this.primitiveKind = PhysicsStaticPrimitiveKind.triangle;
            this.primitiveIndex = first;
            this.surfaceId = second;
            this.point = third;
            this.normal = fourth;
            this.distance = fifth;
            return;
        }
        this.primitiveKind = first;
        this.primitiveIndex = second;
        this.surfaceId = third;
        this.point = fourth;
        this.normal = fifth;
        this.distance = sixth;
    }
    get triangleIndex() {
        return this.primitiveKind === PhysicsStaticPrimitiveKind.triangle
            ? this.primitiveIndex
            : -1;
    }
    get sphereIndex() {
        return this.primitiveKind === PhysicsStaticPrimitiveKind.sphere
            ? this.primitiveIndex
            : -1;
    }
}
class StaticSpatialGrid {
    cellSize;
    minimumCellX;
    minimumCellZ;
    width;
    height;
    cellOffsets;
    primitiveIndices;
    constructor(cellSize, minimumCellX, minimumCellZ, width, height, cellOffsets, primitiveIndices) {
        this.cellSize = cellSize;
        this.minimumCellX = minimumCellX;
        this.minimumCellZ = minimumCellZ;
        this.width = width;
        this.height = height;
        this.cellOffsets = cellOffsets;
        this.primitiveIndices = primitiveIndices;
    }
    get isEnabled() {
        return this.cellOffsets.length > 0;
    }
    static build(bounds, cellSize, maximumCellCount) {
        if (bounds.length === 0) {
            return StaticSpatialGrid.empty();
        }
        let minimumX = Number.POSITIVE_INFINITY;
        let minimumZ = Number.POSITIVE_INFINITY;
        let maximumX = Number.NEGATIVE_INFINITY;
        let maximumZ = Number.NEGATIVE_INFINITY;
        for (let index = 0; index < bounds.length; index += 1) {
            const primitiveBounds = getAt(bounds, index);
            minimumX = Math.min(minimumX, primitiveBounds.minimum.x);
            minimumZ = Math.min(minimumZ, primitiveBounds.minimum.z);
            maximumX = Math.max(maximumX, primitiveBounds.maximum.x);
            maximumZ = Math.max(maximumZ, primitiveBounds.maximum.z);
        }
        const minimumCellX = StaticSpatialGrid.toCell(minimumX, cellSize);
        const minimumCellZ = StaticSpatialGrid.toCell(minimumZ, cellSize);
        const maximumCellX = StaticSpatialGrid.toCell(maximumX, cellSize);
        const maximumCellZ = StaticSpatialGrid.toCell(maximumZ, cellSize);
        const width = maximumCellX - minimumCellX + 1;
        const height = maximumCellZ - minimumCellZ + 1;
        const cellCount = width * height;
        const adaptiveMaximum = Math.max(4_096, bounds.length * 64);
        if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
            !Number.isSafeInteger(cellCount) || width <= 0 || height <= 0 ||
            cellCount <= 0 || cellCount > maximumCellCount || cellCount > adaptiveMaximum) {
            return StaticSpatialGrid.empty();
        }
        const counts = new Int32Array(cellCount);
        for (let primitiveIndex = 0; primitiveIndex < bounds.length; primitiveIndex += 1) {
            const range = StaticSpatialGrid.getCellRange(getAt(bounds, primitiveIndex), cellSize, minimumCellX, minimumCellZ, width, height);
            for (let z = range.firstZ; z <= range.lastZ; z += 1) {
                const row = z * width;
                for (let x = range.firstX; x <= range.lastX; x += 1) {
                    counts[row + x] = getIntAt(counts, row + x) + 1;
                }
            }
        }
        const cellOffsets = new Int32Array(cellCount + 1);
        for (let index = 0; index < cellCount; index += 1) {
            const next = getIntAt(cellOffsets, index) + getIntAt(counts, index);
            if (next > 2_147_483_647) {
                throw new RangeError("Static spatial grid entry count exceeds Int32 capacity.");
            }
            cellOffsets[index + 1] = next;
        }
        const primitiveIndices = new Int32Array(getIntAt(cellOffsets, cellCount));
        const writeOffsets = new Int32Array(cellCount);
        writeOffsets.set(cellOffsets.subarray(0, cellCount));
        for (let primitiveIndex = 0; primitiveIndex < bounds.length; primitiveIndex += 1) {
            const range = StaticSpatialGrid.getCellRange(getAt(bounds, primitiveIndex), cellSize, minimumCellX, minimumCellZ, width, height);
            for (let z = range.firstZ; z <= range.lastZ; z += 1) {
                const row = z * width;
                for (let x = range.firstX; x <= range.lastX; x += 1) {
                    const cellIndex = row + x;
                    const writeIndex = getIntAt(writeOffsets, cellIndex);
                    primitiveIndices[writeIndex] = primitiveIndex;
                    writeOffsets[cellIndex] = writeIndex + 1;
                }
            }
        }
        return new StaticSpatialGrid(cellSize, minimumCellX, minimumCellZ, width, height, cellOffsets, primitiveIndices);
    }
    tryGetBoundsCellRange(bounds) {
        const firstX = Math.max(0, StaticSpatialGrid.toCell(bounds.minimum.x, this.cellSize) - this.minimumCellX);
        const firstZ = Math.max(0, StaticSpatialGrid.toCell(bounds.minimum.z, this.cellSize) - this.minimumCellZ);
        const lastX = Math.min(this.width - 1, StaticSpatialGrid.toCell(bounds.maximum.x, this.cellSize) - this.minimumCellX);
        const lastZ = Math.min(this.height - 1, StaticSpatialGrid.toCell(bounds.maximum.z, this.cellSize) - this.minimumCellZ);
        return firstX <= lastX && firstZ <= lastZ
            ? { firstX, firstZ, lastX, lastZ }
            : null;
    }
    getCellStart(x, z) {
        return getIntAt(this.cellOffsets, z * this.width + x);
    }
    getCellEnd(x, z) {
        return getIntAt(this.cellOffsets, z * this.width + x + 1);
    }
    getPrimitiveIndex(index) {
        return getIntAt(this.primitiveIndices, index);
    }
    static empty() {
        return new StaticSpatialGrid(0, 0, 0, 0, 0, new Int32Array(0), new Int32Array(0));
    }
    static getCellRange(bounds, cellSize, minimumCellX, minimumCellZ, width, height) {
        return {
            firstX: StaticSpatialGrid.clamp(StaticSpatialGrid.toCell(bounds.minimum.x, cellSize) - minimumCellX, 0, width - 1),
            firstZ: StaticSpatialGrid.clamp(StaticSpatialGrid.toCell(bounds.minimum.z, cellSize) - minimumCellZ, 0, height - 1),
            lastX: StaticSpatialGrid.clamp(StaticSpatialGrid.toCell(bounds.maximum.x, cellSize) - minimumCellX, 0, width - 1),
            lastZ: StaticSpatialGrid.clamp(StaticSpatialGrid.toCell(bounds.maximum.z, cellSize) - minimumCellZ, 0, height - 1),
        };
    }
    static toCell(value, cellSize) {
        return Math.floor(value / cellSize);
    }
    static clamp(value, minimum, maximum) {
        return Math.max(minimum, Math.min(maximum, value));
    }
}
export class StaticTriangleCollisionWorld {
    cellSize;
    triangleEntries;
    sphereEntries;
    sphereActive;
    triangleBounds;
    sphereBounds;
    triangleSpatialGrid;
    sphereSpatialGrid;
    triangleVisitStamps;
    sphereVisitStamps;
    collectedTriangleIndices;
    collectedSphereIndices;
    triangleVisitStamp = 0;
    sphereVisitStamp = 0;
    lastCollectedTriangleCount = 0;
    lastCollectedSphereCount = 0;
    activeSpheres;
    constructor(triangles, spheres = [], cellSize = DEFAULT_CELL_SIZE) {
        this.cellSize = cellSize;
        if (triangles === null || triangles === undefined) {
            throw new TypeError("triangles is required.");
        }
        if (spheres === null || spheres === undefined) {
            throw new TypeError("spheres is required.");
        }
        PhysicsValidation.requirePositive(cellSize, "cellSize");
        this.triangleEntries = new Array(triangles.length);
        this.triangleBounds = new Array(triangles.length);
        for (let index = 0; index < triangles.length; index += 1) {
            const triangle = getAt(triangles, index);
            triangle.validate();
            const bounds = PhysicsAabb.fromTriangle(triangle);
            this.triangleEntries[index] = { triangle, bounds };
            this.triangleBounds[index] = bounds;
        }
        this.sphereEntries = new Array(spheres.length);
        this.sphereActive = new Array(spheres.length);
        this.sphereBounds = new Array(spheres.length);
        for (let index = 0; index < spheres.length; index += 1) {
            const sphere = getAt(spheres, index);
            sphere.validate();
            const bounds = PhysicsAabb.fromSphere(sphere);
            this.sphereEntries[index] = { sphere, bounds };
            this.sphereActive[index] = true;
            this.sphereBounds[index] = bounds;
        }
        this.activeSpheres = spheres.length;
        this.triangleSpatialGrid = StaticSpatialGrid.build(this.triangleBounds, cellSize, MAXIMUM_DENSE_GRID_CELL_COUNT);
        this.sphereSpatialGrid = StaticSpatialGrid.build(this.sphereBounds, cellSize, MAXIMUM_DENSE_GRID_CELL_COUNT);
        this.triangleVisitStamps = new Int32Array(this.triangleEntries.length);
        this.sphereVisitStamps = new Int32Array(this.sphereEntries.length);
        this.collectedTriangleIndices = new Int32Array(this.triangleEntries.length);
        this.collectedSphereIndices = new Int32Array(this.sphereEntries.length);
    }
    get triangleCount() { return this.triangleEntries.length; }
    get sphereCount() { return this.sphereEntries.length; }
    get activeSphereCount() { return this.activeSpheres; }
    get triangleSpatialIndexEnabled() { return this.triangleSpatialGrid.isEnabled; }
    get sphereSpatialIndexEnabled() { return this.sphereSpatialGrid.isEnabled; }
    getTriangle(index) {
        return this.getTriangleEntry(index).triangle;
    }
    getSphere(index) {
        return this.getSphereEntryByIndex(index).sphere;
    }
    isSphereActive(index) {
        this.requireSphereIndex(index);
        return this.sphereActive[index];
    }
    setSphereActive(index, active) {
        this.requireSphereIndex(index);
        if (this.sphereActive[index] === active)
            return;
        this.sphereActive[index] = active;
        this.activeSpheres += active ? 1 : -1;
    }
    setSphereRangeActive(startIndex, count, active) {
        if (!Number.isInteger(startIndex) || !Number.isInteger(count) ||
            startIndex < 0 || count < 0 || startIndex > this.sphereEntries.length - count) {
            throw new RangeError("startIndex is outside the sphere range.");
        }
        const endIndex = startIndex + count;
        for (let index = startIndex; index < endIndex; index += 1) {
            if (this.sphereActive[index] === active)
                continue;
            this.sphereActive[index] = active;
            this.activeSpheres += active ? 1 : -1;
        }
    }
    collectTriangles(minimum, maximum) {
        return this.collectTriangleEntries(createQueryBounds(minimum, maximum), 0);
    }
    collectSpheres(minimum, maximum) {
        return this.collectSphereEntries(createQueryBounds(minimum, maximum), 0);
    }
    getCollectedTriangleIndex(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.lastCollectedTriangleCount) {
            throw new RangeError("index is outside the collected triangle range.");
        }
        return getIntAt(this.collectedTriangleIndices, index);
    }
    getCollectedSphereIndex(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.lastCollectedSphereCount) {
            throw new RangeError("index is outside the collected sphere range.");
        }
        return getIntAt(this.collectedSphereIndices, index);
    }
    getCollectedTriangle(index) {
        return this.getTriangle(this.getCollectedTriangleIndex(index));
    }
    getCollectedSphere(index) {
        return this.getSphere(this.getCollectedSphereIndex(index));
    }
    raycast(origin, direction, maximumDistance) {
        if (!origin.isFinite)
            throw new RangeError("origin is invalid.");
        if (!direction.isFinite || direction.lengthSquared() <= 0.0000001) {
            throw new RangeError("direction is invalid.");
        }
        PhysicsValidation.requirePositive(maximumDistance, "maximumDistance");
        const rayDirection = PhysicsVector3.normalize(direction);
        const end = PhysicsVector3.add(origin, PhysicsVector3.multiply(rayDirection, maximumDistance));
        const queryBounds = PhysicsAabb.fromPoints(origin, end);
        let nearestDistance = maximumDistance + RAY_INTERSECTION_EPSILON;
        let nearestPrimitive = -1;
        let nearestKind = PhysicsStaticPrimitiveKind.triangle;
        let nearestNormal = PhysicsVector3.zero;
        let nearestSurface = 0;
        const triangleCount = this.collectTriangleEntries(queryBounds, 0);
        for (let index = 0; index < triangleCount; index += 1) {
            const triangleIndex = getIntAt(this.collectedTriangleIndices, index);
            const result = this.testTriangle(triangleIndex, origin, rayDirection, maximumDistance, nearestDistance);
            if (result === null)
                continue;
            nearestDistance = result.distance;
            nearestPrimitive = triangleIndex;
            nearestKind = PhysicsStaticPrimitiveKind.triangle;
            nearestNormal = result.normal;
            nearestSurface = result.surfaceId;
        }
        const sphereCount = this.collectSphereEntries(queryBounds, 0);
        for (let index = 0; index < sphereCount; index += 1) {
            const sphereIndex = getIntAt(this.collectedSphereIndices, index);
            const result = this.testSphere(sphereIndex, origin, rayDirection, maximumDistance, nearestDistance);
            if (result === null)
                continue;
            nearestDistance = result.distance;
            nearestPrimitive = sphereIndex;
            nearestKind = PhysicsStaticPrimitiveKind.sphere;
            nearestNormal = result.normal;
            nearestSurface = result.surfaceId;
        }
        return nearestPrimitive < 0
            ? null
            : new PhysicsRaycastHit(nearestKind, nearestPrimitive, nearestSurface, PhysicsVector3.add(origin, PhysicsVector3.multiply(rayDirection, nearestDistance)), nearestNormal, nearestDistance);
    }
    collectTriangleEntries(bounds, tolerance) {
        this.lastCollectedTriangleCount = this.collectEntries(this.triangleBounds, this.triangleSpatialGrid, this.triangleVisitStamps, true, this.collectedTriangleIndices, bounds.expanded(tolerance));
        return this.lastCollectedTriangleCount;
    }
    collectSphereEntries(bounds, tolerance) {
        const collectedCount = this.collectEntries(this.sphereBounds, this.sphereSpatialGrid, this.sphereVisitStamps, false, this.collectedSphereIndices, bounds.expanded(tolerance));
        let activeCount = 0;
        for (let index = 0; index < collectedCount; index += 1) {
            const sphereIndex = getIntAt(this.collectedSphereIndices, index);
            if (this.sphereActive[sphereIndex] === true) {
                this.collectedSphereIndices[activeCount] = sphereIndex;
                activeCount += 1;
            }
        }
        this.lastCollectedSphereCount = activeCount;
        return activeCount;
    }
    getCollectedTriangleEntry(index) {
        return this.getTriangleEntry(getIntAt(this.collectedTriangleIndices, index));
    }
    getCollectedSphereEntry(index) {
        return this.getSphereEntryByIndex(getIntAt(this.collectedSphereIndices, index));
    }
    getEntry(index) {
        return this.getTriangleEntry(index);
    }
    getSphereEntry(index) {
        return this.getSphereEntryByIndex(index);
    }
    collectEntries(entryBounds, spatialGrid, visitStamps, triangleEntries, collectedIndices, queryBounds) {
        if (entryBounds.length === 0)
            return 0;
        let count = 0;
        if (!spatialGrid.isEnabled) {
            for (let index = 0; index < entryBounds.length; index += 1) {
                if (getAt(entryBounds, index).intersects(queryBounds, 0)) {
                    collectedIndices[count] = index;
                    count += 1;
                }
            }
            return count;
        }
        const range = spatialGrid.tryGetBoundsCellRange(queryBounds);
        if (range === null)
            return 0;
        const currentStamp = this.beginVisit(visitStamps, triangleEntries);
        for (let z = range.firstZ; z <= range.lastZ; z += 1) {
            for (let x = range.firstX; x <= range.lastX; x += 1) {
                const first = spatialGrid.getCellStart(x, z);
                const last = spatialGrid.getCellEnd(x, z);
                for (let index = first; index < last; index += 1) {
                    const primitiveIndex = spatialGrid.getPrimitiveIndex(index);
                    if (getIntAt(visitStamps, primitiveIndex) === currentStamp)
                        continue;
                    visitStamps[primitiveIndex] = currentStamp;
                    if (getAt(entryBounds, primitiveIndex).intersects(queryBounds, 0)) {
                        collectedIndices[count] = primitiveIndex;
                        count += 1;
                    }
                }
            }
        }
        return count;
    }
    testTriangle(triangleIndex, origin, rayDirection, maximumDistance, nearestDistance) {
        const triangle = this.getTriangleEntry(triangleIndex).triangle;
        const edgeAB = PhysicsVector3.subtract(triangle.b, triangle.a);
        const edgeAC = PhysicsVector3.subtract(triangle.c, triangle.a);
        const perpendicular = PhysicsVector3.cross(rayDirection, edgeAC);
        const determinant = PhysicsVector3.dot(edgeAB, perpendicular);
        if (Math.abs(determinant) < RAY_INTERSECTION_EPSILON)
            return null;
        const inverseDeterminant = 1 / determinant;
        const fromA = PhysicsVector3.subtract(origin, triangle.a);
        const u = PhysicsVector3.dot(fromA, perpendicular) * inverseDeterminant;
        if (u < 0 || u > 1)
            return null;
        const cross = PhysicsVector3.cross(fromA, edgeAB);
        const v = PhysicsVector3.dot(rayDirection, cross) * inverseDeterminant;
        if (v < 0 || u + v > 1)
            return null;
        const distance = PhysicsVector3.dot(edgeAC, cross) * inverseDeterminant;
        if (distance < 0 || distance > maximumDistance || distance >= nearestDistance)
            return null;
        let normal = PhysicsVector3.normalize(PhysicsVector3.cross(edgeAB, edgeAC));
        if (PhysicsVector3.dot(normal, rayDirection) > 0)
            normal = PhysicsVector3.negate(normal);
        return { distance, normal, surfaceId: triangle.surfaceId };
    }
    testSphere(sphereIndex, origin, rayDirection, maximumDistance, nearestDistance) {
        const sphere = this.getSphereEntryByIndex(sphereIndex).sphere;
        const fromCenter = PhysicsVector3.subtract(origin, sphere.center);
        const projected = PhysicsVector3.dot(fromCenter, rayDirection);
        const offsetSquared = fromCenter.lengthSquared() - sphere.radius * sphere.radius;
        if (offsetSquared > 0 && projected > 0)
            return null;
        const discriminant = projected * projected - offsetSquared;
        if (discriminant < 0)
            return null;
        let distance = -projected - Math.sqrt(discriminant);
        if (distance < 0)
            distance = 0;
        if (distance > maximumDistance || distance >= nearestDistance)
            return null;
        const point = PhysicsVector3.add(origin, PhysicsVector3.multiply(rayDirection, distance));
        let normal = PhysicsVector3.normalize(PhysicsVector3.subtract(point, sphere.center));
        if (normal.lengthSquared() <= RAY_INTERSECTION_EPSILON) {
            normal = PhysicsVector3.negate(rayDirection);
        }
        return { distance, normal, surfaceId: sphere.surfaceId };
    }
    beginVisit(visitStamps, triangleEntries) {
        let visitStamp = triangleEntries ? this.triangleVisitStamp : this.sphereVisitStamp;
        if (visitStamp === MAXIMUM_VISIT_STAMP) {
            visitStamps.fill(0);
            visitStamp = 1;
        }
        else {
            visitStamp += 1;
        }
        if (triangleEntries)
            this.triangleVisitStamp = visitStamp;
        else
            this.sphereVisitStamp = visitStamp;
        return visitStamp;
    }
    getTriangleEntry(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.triangleEntries.length) {
            throw new RangeError("index is outside the triangle range.");
        }
        return getAt(this.triangleEntries, index);
    }
    getSphereEntryByIndex(index) {
        this.requireSphereIndex(index);
        return getAt(this.sphereEntries, index);
    }
    requireSphereIndex(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.sphereEntries.length) {
            throw new RangeError("index is outside the sphere range.");
        }
    }
}
function createQueryBounds(minimum, maximum) {
    if (!minimum.isFinite || !maximum.isFinite ||
        minimum.x > maximum.x || minimum.y > maximum.y || minimum.z > maximum.z) {
        throw new RangeError("minimum and maximum do not form a valid query bounds.");
    }
    return new PhysicsAabb(minimum, maximum);
}
function getAt(values, index) {
    const value = values[index];
    if (value === undefined)
        throw new RangeError("Collection index is invalid.");
    return value;
}
function getIntAt(values, index) {
    const value = values[index];
    if (value === undefined)
        throw new RangeError("Integer buffer index is invalid.");
    return value;
}
