import { PhysicsVector3 as V } from "../../core/physics-vector3.js";
import { PhysicsAssetConfig as C } from "../../core/physics-asset-config.js";
import { HelicopterPhysicsConfig } from "../helicopter-physics-config.js";
import { HelicopterGeometryConfig } from "../helicopter-geometry-config.js";
export var HelicopterPartKind;
(function (HelicopterPartKind) {
    HelicopterPartKind[HelicopterPartKind["body"] = 0] = "body";
    HelicopterPartKind[HelicopterPartKind["mainRotor"] = 1] = "mainRotor";
    HelicopterPartKind[HelicopterPartKind["secondaryRotor"] = 2] = "secondaryRotor";
    HelicopterPartKind[HelicopterPartKind["wheel"] = 3] = "wheel";
    HelicopterPartKind[HelicopterPartKind["skid"] = 4] = "skid";
    HelicopterPartKind[HelicopterPartKind["attachment"] = 5] = "attachment";
})(HelicopterPartKind || (HelicopterPartKind = {}));
export class HelicopterVisualPart {
    name = "";
    kind = HelicopterPartKind.body;
    parentIndex = -1;
    mesh = "";
    localPosition = V.zero;
    localRight = V.unitX;
    localUp = V.unitY;
    localForward = V.unitZ;
    localScale = V.one;
    pivot = V.zero;
    rotationAxis = V.unitX;
    supportIndex = -1;
    validate(index, supports) {
        if (this.name == null || this.name.trim().length === 0 || !Number.isInteger(this.kind) || this.kind < 0 || this.kind > HelicopterPartKind.attachment)
            throw new Error("Helicopter part name and kind are required.");
        if (!Number.isInteger(this.parentIndex) || this.parentIndex < -1 || this.parentIndex >= index)
            throw new Error("Helicopter parents must precede their children (no cycles).");
        if (this.mesh == null)
            throw new Error("Helicopter part mesh path cannot be null.");
        if (this.mesh.length > 0 || this.kind === HelicopterPartKind.body)
            DynamicHelicopterAssetDocument.validateObjPath(this.mesh);
        if (!this.localPosition.isFinite || !this.pivot.isFinite || !this.localScale.isFinite ||
            Math.abs(this.localScale.x) < Math.fround(0.000001) || Math.abs(this.localScale.y) < Math.fround(0.000001) || Math.abs(this.localScale.z) < Math.fround(0.000001))
            throw new Error("Helicopter part transform is invalid.");
        HelicopterVisualPart.requireUnitAxis(this.localRight);
        HelicopterVisualPart.requireUnitAxis(this.localUp);
        HelicopterVisualPart.requireUnitAxis(this.localForward);
        HelicopterVisualPart.requireUnitAxis(this.rotationAxis);
        if (Math.abs(V.dot(this.localRight, this.localUp)) > Math.fround(0.001) || V.dot(V.cross(this.localRight, this.localUp), this.localForward) < Math.fround(0.999))
            throw new Error("Helicopter part rotation must be an orthonormal right-handed basis.");
        if (this.kind === HelicopterPartKind.wheel || this.kind === HelicopterPartKind.skid) {
            if (!Number.isInteger(this.supportIndex) || this.supportIndex < 0 || this.supportIndex >= supports.length || supports[this.supportIndex].isWheel !== (this.kind === HelicopterPartKind.wheel))
                throw new Error("Helicopter landing support has no matching physical support.");
        }
        else if (this.supportIndex !== -1)
            throw new Error("Only wheel parts may bind to a physical support.");
    }
    static requireUnitAxis(value) {
        if (!value.isFinite || Math.abs(Math.fround(value.lengthSquared() - 1)) > Math.fround(0.001))
            throw new Error("Helicopter part axes must be unit vectors.");
    }
}
export class DynamicHelicopterAssetDocument {
    static fileExtension = C.helicopterFileExtension;
    static currentFormat = C.helicopterFormat;
    static currentFormatVersion = C.helicopterFormatVersion;
    static currentCoordinateSystem = C.coordinateSystem;
    static currentUnits = C.units;
    format = DynamicHelicopterAssetDocument.currentFormat;
    formatVersion = DynamicHelicopterAssetDocument.currentFormatVersion;
    name = "";
    units = C.units;
    coordinateSystem = C.coordinateSystem;
    previewMesh = "";
    physics = new HelicopterPhysicsConfig();
    geometry = new HelicopterGeometryConfig();
    parts = [];
    releasedCollective = 0;
    validate() {
        if (this.format !== DynamicHelicopterAssetDocument.currentFormat || this.formatVersion !== DynamicHelicopterAssetDocument.currentFormatVersion)
            throw new Error("Unsupported helicopter document format/version.");
        if (this.units !== C.units || this.coordinateSystem !== C.coordinateSystem)
            throw new Error("Unsupported helicopter units/coordinate system.");
        if (this.name == null || this.name.trim().length === 0 || this.physics == null || this.geometry == null || this.parts == null || this.parts.length === 0)
            throw new Error("Helicopter name, physics, geometry and visual parts are required.");
        this.physics.validate();
        this.geometry.validate();
        if (this.physics.flight === null)
            throw new Error("A flyable helicopter requires its flight configuration.");
        if (!Number.isFinite(this.releasedCollective) || Math.abs(this.releasedCollective) > 1)
            throw new Error("Released collective must be in [-1,1].");
        DynamicHelicopterAssetDocument.validateObjPath(this.previewMesh);
        if (V.subtract(this.physics.body.colliderCenter, this.geometry.boundsCenter).lengthSquared() > Math.fround(0.00000001) ||
            V.subtract(this.physics.body.colliderHalfExtents, this.geometry.boundsHalfExtents).lengthSquared() > Math.fround(0.00000001))
            throw new Error("Helicopter body bounds/center of mass disagree with geometry.");
        let hasBody = false;
        let hasRotor = false;
        for (let i = 0; i < this.parts.length; i++) {
            const part = this.parts[i];
            if (part == null)
                throw new Error("Helicopter visual parts cannot be null.");
            part.validate(i, this.geometry.supports);
            hasBody = hasBody || part.kind === HelicopterPartKind.body;
            hasRotor = hasRotor || part.kind === HelicopterPartKind.mainRotor;
            for (let j = 0; j < i; j++) {
                if (part.name.toUpperCase() === this.parts[j].name.toUpperCase())
                    throw new Error("Helicopter part names must be unique.");
                if (part.supportIndex >= 0 && part.supportIndex === this.parts[j].supportIndex)
                    throw new Error("A physical support must have only one landing support binding.");
            }
        }
        if (!hasBody || !hasRotor)
            throw new Error("Helicopter requires a body mesh and main rotor binding.");
        for (let wheel = 0; wheel < this.geometry.supports.length; wheel++) {
            let found = false;
            for (let i = 0; i < this.parts.length; i++)
                found = found || this.parts[i].supportIndex === wheel;
            if (!found)
                throw new Error("Missing helicopter landing support binding.");
        }
    }
    static validateObjPath(value) {
        if (value == null || value.trim().length === 0 || value.startsWith("/") || value.includes(":") || value.includes("\\") ||
            value.includes("\0") || !value.toLowerCase().endsWith(C.meshFileExtension))
            throw new Error("Helicopter OBJ paths must be relative, slash-separated .obj paths.");
        const segments = value.split("/");
        for (let i = 0; i < segments.length; i++) {
            if (segments[i].length === 0 || segments[i] === "." || segments[i] === "..")
                throw new Error("Helicopter OBJ path cannot escape the export directory.");
        }
    }
}
