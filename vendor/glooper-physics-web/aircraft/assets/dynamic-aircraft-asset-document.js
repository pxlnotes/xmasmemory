import { PhysicsVector3 as V } from "../../core/physics-vector3.js";
import { PhysicsAssetConfig as C } from "../../core/physics-asset-config.js";
import { AircraftPhysicsConfig } from "../aircraft-physics-config.js";
import { AircraftGeometryConfig } from "../aircraft-geometry-config.js";
export var AircraftPartKind;
(function (AircraftPartKind) {
    AircraftPartKind[AircraftPartKind["body"] = 0] = "body";
    AircraftPartKind[AircraftPartKind["wheel"] = 1] = "wheel";
    AircraftPartKind[AircraftPartKind["landingGear"] = 2] = "landingGear";
    AircraftPartKind[AircraftPartKind["propeller"] = 3] = "propeller";
    AircraftPartKind[AircraftPartKind["controlSurface"] = 4] = "controlSurface";
    AircraftPartKind[AircraftPartKind["attachment"] = 5] = "attachment";
})(AircraftPartKind || (AircraftPartKind = {}));
export class AircraftVisualPart {
    name = "";
    kind = AircraftPartKind.body;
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
        if (this.name == null || this.name.trim().length === 0 || !Number.isInteger(this.kind) || this.kind < 0 || this.kind > AircraftPartKind.attachment)
            throw new Error("Aircraft part name and kind are required.");
        if (!Number.isInteger(this.parentIndex) || this.parentIndex < -1 || this.parentIndex >= index)
            throw new Error("Aircraft parents must precede their children (no cycles).");
        if (this.mesh == null)
            throw new Error("Aircraft part mesh path cannot be null.");
        if (this.mesh.length > 0 || this.kind === AircraftPartKind.body)
            DynamicAircraftAssetDocument.validateObjPath(this.mesh);
        if (!this.localPosition.isFinite || !this.pivot.isFinite || !this.localScale.isFinite ||
            Math.abs(this.localScale.x) < Math.fround(0.000001) || Math.abs(this.localScale.y) < Math.fround(0.000001) || Math.abs(this.localScale.z) < Math.fround(0.000001))
            throw new Error("Aircraft part transform is invalid.");
        AircraftVisualPart.requireUnitAxis(this.localRight);
        AircraftVisualPart.requireUnitAxis(this.localUp);
        AircraftVisualPart.requireUnitAxis(this.localForward);
        AircraftVisualPart.requireUnitAxis(this.rotationAxis);
        if (Math.abs(V.dot(this.localRight, this.localUp)) > Math.fround(0.001) || V.dot(V.cross(this.localRight, this.localUp), this.localForward) < Math.fround(0.999))
            throw new Error("Aircraft part rotation must be an orthonormal right-handed basis.");
        if (this.kind === AircraftPartKind.wheel) {
            if (!Number.isInteger(this.wheelIndex) || this.wheelIndex < 0 || this.wheelIndex >= wheelCount)
                throw new Error("Aircraft wheel visual has no matching physical wheel.");
        }
        else if (this.wheelIndex !== -1)
            throw new Error("Only wheel parts may bind to a physical wheel.");
    }
    static requireUnitAxis(value) {
        if (!value.isFinite || Math.abs(Math.fround(value.lengthSquared() - 1)) > Math.fround(0.001))
            throw new Error("Aircraft part axes must be unit vectors.");
    }
}
export class DynamicAircraftAssetDocument {
    static fileExtension = C.aircraftFileExtension;
    static currentFormat = C.aircraftFormat;
    static currentFormatVersion = C.aircraftFormatVersion;
    static currentCoordinateSystem = C.coordinateSystem;
    static currentUnits = C.units;
    format = DynamicAircraftAssetDocument.currentFormat;
    formatVersion = DynamicAircraftAssetDocument.currentFormatVersion;
    name = "";
    units = C.units;
    coordinateSystem = C.coordinateSystem;
    previewMesh = "";
    physics = new AircraftPhysicsConfig();
    geometry = new AircraftGeometryConfig();
    parts = [];
    validate() {
        if (this.format !== DynamicAircraftAssetDocument.currentFormat || this.formatVersion !== DynamicAircraftAssetDocument.currentFormatVersion)
            throw new Error("Unsupported aircraft document format/version.");
        if (this.units !== C.units || this.coordinateSystem !== C.coordinateSystem)
            throw new Error("Unsupported aircraft units/coordinate system.");
        if (this.name == null || this.name.trim().length === 0 || this.physics == null || this.geometry == null || this.parts == null || this.parts.length === 0)
            throw new Error("Aircraft name, physics, geometry and visual parts are required.");
        this.physics.validate();
        this.geometry.validate();
        DynamicAircraftAssetDocument.validateObjPath(this.previewMesh);
        if (V.subtract(this.physics.body.centerOfMass, this.geometry.centerOfMass).lengthSquared() > Math.fround(0.00000001) ||
            V.subtract(this.physics.body.colliderCenter, this.geometry.boundsCenter).lengthSquared() > Math.fround(0.00000001) ||
            V.subtract(this.physics.body.colliderHalfExtents, this.geometry.boundsHalfExtents).lengthSquared() > Math.fround(0.00000001))
            throw new Error("Aircraft body bounds/center of mass disagree with geometry.");
        let hasBody = false;
        for (let i = 0; i < this.parts.length; i++) {
            const part = this.parts[i];
            if (part == null)
                throw new Error("Aircraft visual parts cannot be null.");
            part.validate(i, this.geometry.wheels.length);
            hasBody = hasBody || part.kind === AircraftPartKind.body;
            for (let j = 0; j < i; j++) {
                if (part.name.toUpperCase() === this.parts[j].name.toUpperCase())
                    throw new Error("Aircraft part names must be unique.");
                if (part.wheelIndex >= 0 && part.wheelIndex === this.parts[j].wheelIndex)
                    throw new Error("A physical wheel must have only one wheel visual binding.");
            }
        }
        if (!hasBody)
            throw new Error("A aircraft must have a body mesh.");
        for (let wheel = 0; wheel < this.geometry.wheels.length; wheel++) {
            let found = false;
            for (let i = 0; i < this.parts.length; i++)
                found = found || this.parts[i].wheelIndex === wheel;
            if (!found)
                throw new Error("Missing aircraft wheel visual binding.");
        }
    }
    static validateObjPath(value) {
        if (value == null || value.trim().length === 0 || value.startsWith("/") || value.includes(":") || value.includes("\\") ||
            value.includes("\0") || !value.toLowerCase().endsWith(C.meshFileExtension))
            throw new Error("Aircraft OBJ paths must be relative, slash-separated .obj paths.");
        const segments = value.split("/");
        for (let i = 0; i < segments.length; i++) {
            if (segments[i].length === 0 || segments[i] === "." || segments[i] === "..")
                throw new Error("Aircraft OBJ path cannot escape the export directory.");
        }
    }
}
