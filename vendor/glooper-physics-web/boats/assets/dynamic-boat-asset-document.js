import { PhysicsAssetConfig } from "../../core/physics-asset-config.js";
import { PhysicsVector3 as V } from "../../core/physics-vector3.js";
import { BoatPhysicsConfig } from "../boat-physics-config.js";
import { BoatVisualMotionBinding, BoatVisualMotionConfig } from "./boat-visual-motion-config.js";
export var BoatPartKind;
(function (BoatPartKind) {
    BoatPartKind[BoatPartKind["hull"] = 0] = "hull";
    BoatPartKind[BoatPartKind["attachment"] = 1] = "attachment";
})(BoatPartKind || (BoatPartKind = {}));
export class BoatVisualPart {
    name = "";
    kind = BoatPartKind.hull;
    parentIndex = -1;
    mesh = "";
    localPosition = V.zero;
    localRight = V.unitX;
    localUp = V.unitY;
    localForward = V.unitZ;
    localScale = V.one;
    validate(index) {
        if (this.name == null || this.name.trim().length === 0 || (this.kind !== BoatPartKind.hull && this.kind !== BoatPartKind.attachment))
            throw new Error("Boat part name and kind are required.");
        if (!Number.isInteger(this.parentIndex) || this.parentIndex < -1 || this.parentIndex >= index)
            throw new Error("Boat parents must precede children (no cycles).");
        if (this.mesh == null)
            throw new Error("Boat mesh path cannot be null.");
        if (this.mesh.length > 0 || this.kind === BoatPartKind.hull)
            DynamicBoatAssetDocument.validateObjPath(this.mesh);
        if (!this.localPosition.isFinite || !this.localScale.isFinite || Math.abs(this.localScale.x) < Math.fround(0.000001) ||
            Math.abs(this.localScale.y) < Math.fround(0.000001) || Math.abs(this.localScale.z) < Math.fround(0.000001))
            throw new Error("Boat part transform is invalid.");
        BoatVisualPart.requireUnitAxis(this.localRight);
        BoatVisualPart.requireUnitAxis(this.localUp);
        BoatVisualPart.requireUnitAxis(this.localForward);
        if (Math.abs(V.dot(this.localRight, this.localUp)) > Math.fround(0.001) ||
            V.dot(V.cross(this.localRight, this.localUp), this.localForward) < Math.fround(0.999))
            throw new Error("Boat part rotation must be an orthonormal right-handed basis.");
    }
    static requireUnitAxis(value) {
        if (!value.isFinite || Math.abs(Math.fround(value.lengthSquared() - 1)) > Math.fround(0.001))
            throw new Error("Boat part axes must be finite unit vectors.");
    }
}
export class DynamicBoatAssetDocument {
    static fileExtension = PhysicsAssetConfig.boatFileExtension;
    static currentFormat = PhysicsAssetConfig.boatFormat;
    static currentFormatVersion = PhysicsAssetConfig.boatFormatVersion;
    static currentCoordinateSystem = PhysicsAssetConfig.coordinateSystem;
    static currentUnits = PhysicsAssetConfig.units;
    format = DynamicBoatAssetDocument.currentFormat;
    formatVersion = DynamicBoatAssetDocument.currentFormatVersion;
    name = "";
    units = DynamicBoatAssetDocument.currentUnits;
    coordinateSystem = DynamicBoatAssetDocument.currentCoordinateSystem;
    previewMesh = "";
    physics = new BoatPhysicsConfig();
    parts = [];
    visualMotion = new BoatVisualMotionConfig();
    motionBindings = [];
    validate() {
        if (this.format !== DynamicBoatAssetDocument.currentFormat || !Number.isInteger(this.formatVersion) ||
            this.formatVersion < 1 || this.formatVersion > DynamicBoatAssetDocument.currentFormatVersion)
            throw new Error("Unsupported boat document format/version.");
        if (this.units !== DynamicBoatAssetDocument.currentUnits || this.coordinateSystem !== DynamicBoatAssetDocument.currentCoordinateSystem)
            throw new Error("Unsupported boat units/coordinate system.");
        if (this.name == null || this.name.trim().length === 0 || this.physics == null || this.parts == null || this.parts.length === 0)
            throw new Error("Boat name, physics and visual parts are required.");
        this.physics.validate();
        if (this.physics.propulsion === null)
            throw new Error("A controllable boat package requires its propulsion configuration.");
        DynamicBoatAssetDocument.validateObjPath(this.previewMesh);
        const body = this.physics.body;
        const geometry = this.physics.geometry;
        if (V.subtract(body.colliderCenter, geometry.boundsCenter).lengthSquared() > Math.fround(0.00000001) ||
            V.subtract(body.colliderHalfExtents, geometry.boundsHalfExtents).lengthSquared() > Math.fround(0.00000001) ||
            V.subtract(body.centerOfMass, geometry.centerOfMass).lengthSquared() > Math.fround(0.00000001))
            throw new Error("Boat body bounds/centre of mass disagree with geometry.");
        let hasHull = false;
        for (let i = 0; i < this.parts.length; i++) {
            const part = this.parts[i];
            if (part == null)
                throw new Error("Boat visual part cannot be null.");
            part.validate(i);
            hasHull = hasHull || part.kind === BoatPartKind.hull;
            for (let j = 0; j < i; j++) {
                if (part.name.toUpperCase() === this.parts[j].name.toUpperCase())
                    throw new Error("Boat part names must be unique.");
            }
        }
        if (!hasHull)
            throw new Error("Boat requires a hull mesh.");
        if (this.visualMotion == null || this.motionBindings == null)
            throw new Error("Boat visual motion settings cannot be null.");
        this.visualMotion.validate();
        for (let i = 0; i < this.motionBindings.length; i++) {
            const binding = this.motionBindings[i];
            if (binding == null)
                throw new Error("Boat motion binding cannot be null.");
            binding.validate(this.parts.length);
            for (let j = 0; j < i; j++) {
                if (binding.partIndex === this.motionBindings[j].partIndex)
                    throw new Error("A boat part must have only one motion binding.");
            }
        }
    }
    static validateObjPath(value) {
        if (value == null || value.trim().length === 0 || value.startsWith("/") || value.includes(":") ||
            value.includes("\\") || value.includes("\0") || !value.toLowerCase().endsWith(PhysicsAssetConfig.meshFileExtension))
            throw new Error("Boat OBJ paths must be relative slash-separated .obj paths.");
        const segments = value.split("/");
        for (let i = 0; i < segments.length; i++) {
            if (segments[i].length === 0 || segments[i] === "." || segments[i] === "..")
                throw new Error("Boat OBJ path cannot escape the export directory.");
        }
    }
}
