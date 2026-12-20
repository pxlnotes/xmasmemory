import { PhysicsVector3 as V } from "../../core/physics-vector3.js";
import { PhysicsAssetConfig as C } from "../../core/physics-asset-config.js";
import { MotorcyclePhysicsConfig } from "../motorcycle-physics-config.js";
import { MotorcycleGeometryConfig } from "../motorcycle-geometry-config.js";
export var MotorcyclePartKind;
(function (MotorcyclePartKind) {
    MotorcyclePartKind[MotorcyclePartKind["body"] = 0] = "body";
    MotorcyclePartKind[MotorcyclePartKind["wheel"] = 1] = "wheel";
    MotorcyclePartKind[MotorcyclePartKind["frontFork"] = 2] = "frontFork";
    MotorcyclePartKind[MotorcyclePartKind["rearSwingarm"] = 3] = "rearSwingarm";
    MotorcyclePartKind[MotorcyclePartKind["handlebar"] = 4] = "handlebar";
    MotorcyclePartKind[MotorcyclePartKind["mudguard"] = 5] = "mudguard";
    MotorcyclePartKind[MotorcyclePartKind["attachment"] = 6] = "attachment";
})(MotorcyclePartKind || (MotorcyclePartKind = {}));
export class MotorcycleVisualPart {
    name = "";
    kind = MotorcyclePartKind.body;
    parentIndex = -1;
    mesh = "";
    localPosition = V.zero;
    localRight = V.unitX;
    localUp = V.unitY;
    localForward = V.unitZ;
    localScale = V.one;
    pivot = V.zero;
    rotationAxis = V.unitX;
    wheelIndex = -1;
    validate(index, wheelCount) {
        if (this.name == null || this.name.trim().length === 0 || !Number.isInteger(this.kind) || this.kind < 0 || this.kind > MotorcyclePartKind.attachment)
            throw new Error("Motorcycle part name and kind are required.");
        if (!Number.isInteger(this.parentIndex) || this.parentIndex < -1 || this.parentIndex >= index)
            throw new Error("Motorcycle parents must precede their children (no cycles).");
        if (this.mesh == null)
            throw new Error("Motorcycle part mesh path cannot be null.");
        if (this.mesh.length > 0 || this.kind === MotorcyclePartKind.body)
            DynamicMotorcycleAssetDocument.validateObjPath(this.mesh);
        if (!this.localPosition.isFinite || !this.pivot.isFinite || !this.localScale.isFinite ||
            Math.abs(this.localScale.x) < Math.fround(0.000001) || Math.abs(this.localScale.y) < Math.fround(0.000001) || Math.abs(this.localScale.z) < Math.fround(0.000001))
            throw new Error("Motorcycle part transform is invalid.");
        MotorcycleVisualPart.requireUnitAxis(this.localRight);
        MotorcycleVisualPart.requireUnitAxis(this.localUp);
        MotorcycleVisualPart.requireUnitAxis(this.localForward);
        MotorcycleVisualPart.requireUnitAxis(this.rotationAxis);
        if (Math.abs(V.dot(this.localRight, this.localUp)) > Math.fround(0.001) || V.dot(V.cross(this.localRight, this.localUp), this.localForward) < Math.fround(0.999))
            throw new Error("Motorcycle part rotation must be an orthonormal right-handed basis.");
        if (this.kind === MotorcyclePartKind.wheel) {
            if (!Number.isInteger(this.wheelIndex) || this.wheelIndex < 0 || this.wheelIndex >= wheelCount)
                throw new Error("Motorcycle wheel visual has no matching physical wheel.");
        }
        else if (this.wheelIndex !== -1)
            throw new Error("Only wheel parts may bind to a physical wheel.");
    }
    static requireUnitAxis(value) {
        if (!value.isFinite || Math.abs(Math.fround(value.lengthSquared() - 1)) > Math.fround(0.001))
            throw new Error("Motorcycle part axes must be unit vectors.");
    }
}
export class DynamicMotorcycleAssetDocument {
    static fileExtension = C.motorcycleFileExtension;
    static currentFormat = C.motorcycleFormat;
    static currentFormatVersion = C.motorcycleFormatVersion;
    static currentCoordinateSystem = C.coordinateSystem;
    static currentUnits = C.units;
    format = DynamicMotorcycleAssetDocument.currentFormat;
    formatVersion = DynamicMotorcycleAssetDocument.currentFormatVersion;
    name = "";
    units = C.units;
    coordinateSystem = C.coordinateSystem;
    previewMesh = "";
    physics = new MotorcyclePhysicsConfig();
    geometry = new MotorcycleGeometryConfig();
    parts = [];
    validate() {
        if (this.format !== DynamicMotorcycleAssetDocument.currentFormat || this.formatVersion !== DynamicMotorcycleAssetDocument.currentFormatVersion)
            throw new Error("Unsupported motorcycle document format/version.");
        if (this.units !== C.units || this.coordinateSystem !== C.coordinateSystem)
            throw new Error("Unsupported motorcycle units/coordinate system.");
        if (this.name == null || this.name.trim().length === 0 || this.physics == null || this.geometry == null || this.parts == null || this.parts.length === 0)
            throw new Error("Motorcycle name, physics, geometry and visual parts are required.");
        this.physics.validate();
        this.geometry.validate();
        if (this.physics.driving === null)
            throw new Error("A drivable motorcycle requires its driving profile.");
        DynamicMotorcycleAssetDocument.validateObjPath(this.previewMesh);
        if (V.subtract(this.physics.body.colliderCenter, this.geometry.collision.boundsCenter).lengthSquared() > Math.fround(0.00000001) ||
            V.subtract(this.physics.body.colliderHalfExtents, this.geometry.collision.boundsHalfExtents).lengthSquared() > Math.fround(0.00000001))
            throw new Error("Motorcycle body bounds disagree with geometry.");
        let hasBody = false;
        for (let i = 0; i < this.parts.length; i++) {
            const part = this.parts[i];
            if (part == null)
                throw new Error("Motorcycle visual parts cannot be null.");
            part.validate(i, this.geometry.wheels.length);
            hasBody = hasBody || part.kind === MotorcyclePartKind.body;
            for (let j = 0; j < i; j++) {
                if (part.name.toUpperCase() === this.parts[j].name.toUpperCase())
                    throw new Error("Motorcycle part names must be unique.");
                if (part.wheelIndex >= 0 && part.wheelIndex === this.parts[j].wheelIndex)
                    throw new Error("A physical wheel must have only one wheel visual binding.");
            }
        }
        if (!hasBody)
            throw new Error("A motorcycle must have a body mesh.");
        for (let wheel = 0; wheel < this.geometry.wheels.length; wheel++) {
            let found = false;
            for (let i = 0; i < this.parts.length; i++)
                found = found || this.parts[i].wheelIndex === wheel;
            if (!found)
                throw new Error("Missing motorcycle wheel visual binding.");
        }
    }
    static validateObjPath(value) {
        if (value == null || value.trim().length === 0 || value.startsWith("/") || value.includes(":") || value.includes("\\") ||
            value.includes("\0") || !value.toLowerCase().endsWith(C.meshFileExtension))
            throw new Error("Motorcycle OBJ paths must be relative, slash-separated .obj paths.");
        const segments = value.split("/");
        for (let i = 0; i < segments.length; i++) {
            if (segments[i].length === 0 || segments[i] === "." || segments[i] === "..")
                throw new Error("Motorcycle OBJ path cannot escape the export directory.");
        }
    }
}
