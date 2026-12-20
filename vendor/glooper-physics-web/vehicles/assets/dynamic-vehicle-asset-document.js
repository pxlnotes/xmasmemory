import { PhysicsValidation } from "../../core/physics-validation.js";
import { PhysicsVector3 } from "../../core/physics-vector3.js";
import { VehicleGeometryConfig, VehicleWheelConfig, VehicleWheelPosition } from "../vehicle-geometry-config.js";
import { VehiclePhysicsConfig } from "../vehicle-physics-config.js";
export const DYNAMIC_VEHICLE_ASSET_FORMAT = "DynamicPhysicsEngine.Vehicle";
export const DYNAMIC_VEHICLE_ASSET_FORMAT_VERSION = 1;
export class DynamicVehicleAssetDocument {
    static currentFormat = DYNAMIC_VEHICLE_ASSET_FORMAT;
    static currentFormatVersion = DYNAMIC_VEHICLE_ASSET_FORMAT_VERSION;
    format = DYNAMIC_VEHICLE_ASSET_FORMAT;
    formatVersion = DYNAMIC_VEHICLE_ASSET_FORMAT_VERSION;
    name = "";
    units = new DynamicVehicleUnitMetadata();
    coordinateSystem = new DynamicVehicleCoordinateSystem();
    physics = new VehiclePhysicsConfig();
    geometry = new VehicleGeometryConfig();
    visual = new DynamicVehicleVisualAsset();
    validate() {
        if (this.format !== DYNAMIC_VEHICLE_ASSET_FORMAT)
            throw new Error("Unsupported dynamic vehicle asset format.");
        if (this.formatVersion !== DYNAMIC_VEHICLE_ASSET_FORMAT_VERSION) {
            throw new Error(`Unsupported dynamic vehicle asset format version: ${this.formatVersion}.`);
        }
        if (this.name.trim() === "")
            throw new Error("Dynamic vehicle asset name is required.");
        if (this.units === null || this.units === undefined)
            throw new Error("Dynamic vehicle unit metadata is required.");
        if (this.coordinateSystem === null || this.coordinateSystem === undefined)
            throw new Error("Dynamic vehicle coordinate-system metadata is required.");
        if (this.physics === null || this.physics === undefined)
            throw new Error("Dynamic vehicle physics config is required.");
        if (this.geometry === null || this.geometry === undefined)
            throw new Error("Dynamic vehicle geometry config is required.");
        if (this.visual === null || this.visual === undefined)
            throw new Error("Dynamic vehicle visual binding is required.");
        this.units.validate();
        this.coordinateSystem.validate();
        this.physics.validate();
        this.geometry.validate();
        this.visual.validate(this.geometry.wheels);
        DynamicVehicleAssetDocument.requireMatchingAxis(this.coordinateSystem.rightAxis, this.geometry.localRightAxis, "right");
        DynamicVehicleAssetDocument.requireMatchingAxis(this.coordinateSystem.forwardAxis, this.geometry.localForwardAxis, "forward");
        DynamicVehicleAssetDocument.requireMatchingAxis(this.coordinateSystem.upAxis, this.geometry.localUpAxis, "up");
    }
    static requireMatchingAxis(metadataAxis, geometryAxis, label) {
        const left = PhysicsVector3.normalize(metadataAxis);
        const right = PhysicsVector3.normalize(geometryAxis);
        if (PhysicsVector3.dot(left, right) < 0.999) {
            throw new Error(`Coordinate metadata and vehicle geometry ${label} axes do not match.`);
        }
    }
}
export class DynamicVehicleUnitMetadata {
    length = "meter";
    mass = "kilogram";
    time = "second";
    angle = "radian";
    validate() {
        DynamicVehicleUnitMetadata.requireUnit(this.length, "length");
        DynamicVehicleUnitMetadata.requireUnit(this.mass, "mass");
        DynamicVehicleUnitMetadata.requireUnit(this.time, "time");
        DynamicVehicleUnitMetadata.requireUnit(this.angle, "angle");
    }
    static requireUnit(value, label) {
        if (value === null || value === undefined || value.trim() === "")
            throw new Error(`Vehicle ${label} unit is required.`);
    }
}
export class DynamicVehicleCoordinateSystem {
    handedness = "right-handed";
    textureVOrigin = "top";
    rightAxis = PhysicsVector3.unitX;
    forwardAxis = PhysicsVector3.unitZ;
    upAxis = PhysicsVector3.unitY;
    validate() {
        if (this.handedness !== "right-handed")
            throw new Error("Only right-handed vehicle assets are supported.");
        if (this.textureVOrigin !== "top")
            throw new Error("Only top-origin vehicle UV metadata is supported.");
        DynamicVehicleCoordinateSystem.validateAxis(this.rightAxis, "rightAxis");
        DynamicVehicleCoordinateSystem.validateAxis(this.forwardAxis, "forwardAxis");
        DynamicVehicleCoordinateSystem.validateAxis(this.upAxis, "upAxis");
        const right = PhysicsVector3.normalize(this.rightAxis);
        const forward = PhysicsVector3.normalize(this.forwardAxis);
        const up = PhysicsVector3.normalize(this.upAxis);
        const tolerance = 0.01;
        if (Math.abs(PhysicsVector3.dot(right, forward)) > tolerance ||
            Math.abs(PhysicsVector3.dot(right, up)) > tolerance ||
            Math.abs(PhysicsVector3.dot(forward, up)) > tolerance) {
            throw new Error("Dynamic vehicle coordinate axes must be orthogonal.");
        }
        if (PhysicsVector3.dot(PhysicsVector3.normalize(PhysicsVector3.cross(right, up)), forward) < 0.99) {
            throw new Error("Dynamic vehicle coordinate axes do not match the declared handedness.");
        }
    }
    static validateAxis(value, name) {
        if (!value.isFinite || value.lengthSquared() <= 0.0000001)
            throw new Error(`Invalid coordinate axis: ${name}.`);
    }
}
export class DynamicVehicleVisualAsset {
    bodyMesh = "";
    previewMesh = "";
    wheels = [];
    validate(geometryWheels) {
        if (geometryWheels === null || geometryWheels === undefined)
            throw new TypeError("geometryWheels is required.");
        DynamicVehicleVisualAsset.validateRelativeObjPath(this.bodyMesh, "bodyMesh");
        DynamicVehicleVisualAsset.validateRelativeObjPath(this.previewMesh, "previewMesh");
        if (this.bodyMesh.toLowerCase() === this.previewMesh.toLowerCase())
            throw new Error("Body and preview OBJ paths must differ.");
        if (!Array.isArray(this.wheels))
            throw new Error("Vehicle wheel visual bindings are required.");
        if (this.wheels.length !== geometryWheels.length)
            throw new Error("Visual and physical wheel counts do not match.");
        for (let index = 0; index < this.wheels.length; index += 1) {
            const binding = this.wheels[index];
            if (binding === undefined || binding === null)
                throw new Error("Wheel visual bindings cannot be null.");
            binding.validate();
            let physicalWheel = null;
            for (let wheelIndex = 0; wheelIndex < geometryWheels.length; wheelIndex += 1) {
                const candidate = geometryWheels[wheelIndex];
                if (candidate?.index === binding.wheelIndex) {
                    physicalWheel = candidate;
                    break;
                }
            }
            if (physicalWheel === null || physicalWheel.position !== binding.position ||
                physicalWheel.name.toLowerCase() !== binding.attachmentName.toLowerCase()) {
                throw new Error(`Wheel visual binding does not match physical wheel ${binding.wheelIndex}.`);
            }
            for (let previous = 0; previous < index; previous += 1) {
                const prior = this.wheels[previous];
                if (prior?.wheelIndex === binding.wheelIndex)
                    throw new Error("Wheel visual indices must be unique.");
                if (prior?.mesh.toLowerCase() === binding.mesh.toLowerCase())
                    throw new Error("Wheel OBJ paths must be unique.");
            }
        }
    }
    static validateRelativeObjPath(path, name) {
        const normalized = path?.replaceAll("\\", "/") ?? "";
        if (normalized.trim() === "" || normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) {
            throw new Error(`${name} must be a relative OBJ path.`);
        }
        const dot = normalized.lastIndexOf(".");
        if (dot < 0 || normalized.slice(dot).toLowerCase() !== ".obj")
            throw new Error(`${name} must reference an OBJ file.`);
        const segments = normalized.split("/");
        for (let index = 0; index < segments.length; index += 1) {
            if (segments[index] === "." || segments[index] === "..")
                throw new Error(`${name} cannot traverse directories.`);
        }
    }
}
export class DynamicVehicleWheelVisualBinding {
    wheelIndex = 0;
    position = VehicleWheelPosition.frontLeft;
    attachmentName = "";
    mesh = "";
    restTransform = new DynamicVehicleVisualTransform();
    spinAxis = PhysicsVector3.unitX;
    visualRadius = Math.fround(0.35);
    validate() {
        if (!Number.isInteger(this.wheelIndex) || this.wheelIndex < 0)
            throw new Error("Wheel visual index cannot be negative.");
        if (!Number.isInteger(this.position) || this.position < 0 || this.position > 4)
            throw new Error("Wheel visual position is invalid.");
        if (this.attachmentName.trim() === "")
            throw new Error("Wheel attachment name is required.");
        DynamicVehicleVisualAsset.validateRelativeObjPath(this.mesh, "mesh");
        if (this.restTransform === null || this.restTransform === undefined)
            throw new Error("Wheel rest transform is required.");
        this.restTransform.validate();
        if (!this.spinAxis.isFinite || this.spinAxis.lengthSquared() <= 0.0000001)
            throw new Error("Wheel spin axis is invalid.");
        PhysicsValidation.requirePositive(this.visualRadius, "visualRadius");
    }
}
export class DynamicVehicleVisualTransform {
    translation = PhysicsVector3.zero;
    rotation = new DynamicVehicleQuaternion();
    scale = PhysicsVector3.one;
    validate() {
        if (!this.translation.isFinite)
            throw new Error("Visual translation is invalid.");
        if (this.rotation === null || this.rotation === undefined)
            throw new Error("Visual rotation is required.");
        this.rotation.validate();
        if (!this.scale.isFinite || Math.abs(this.scale.x) <= 0.0000001 ||
            Math.abs(this.scale.y) <= 0.0000001 || Math.abs(this.scale.z) <= 0.0000001) {
            throw new Error("Visual scale is invalid.");
        }
    }
}
export class DynamicVehicleQuaternion {
    x = 0;
    y = 0;
    z = 0;
    w = 1;
    validate() {
        PhysicsValidation.requireFinite(this.x, "x");
        PhysicsValidation.requireFinite(this.y, "y");
        PhysicsValidation.requireFinite(this.z, "z");
        PhysicsValidation.requireFinite(this.w, "w");
        const lengthSquared = this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
        if (lengthSquared < 0.98 || lengthSquared > 1.02)
            throw new Error("Visual rotation quaternion is not normalized.");
    }
}
