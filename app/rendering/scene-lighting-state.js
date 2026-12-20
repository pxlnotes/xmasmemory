import { Matrix, Vector2, Vector3, Vector4 } from "@glooper/framework";
import { LIGHTING_CONFIG as C, FLASHLIGHT_CONFIG as F, range, StylizedLightingSettings } from "./lighting-config.js";
export class SpotLightDescription {
    position;
    direction;
    radius;
    color;
    innerAngle;
    outerAngle;
    constructor(position = Vector3.zero, direction = Vector3.unitZ, radius = 0, color = new Vector4(0), innerAngle = 0, outerAngle = 0) {
        this.position = position;
        this.direction = direction;
        this.radius = radius;
        this.color = color;
        this.innerAngle = innerAngle;
        this.outerAngle = outerAngle;
    }
    clone() { return new SpotLightDescription(this.position.clone(), this.direction.clone(), this.radius, this.color.clone(), this.innerAngle, this.outerAngle); }
}
function vectors4(count) { const values = []; for (let i = 0; i < count; i += 1)
    values.push(new Vector4(0)); return values; }
function vectors3(count) { const values = []; for (let i = 0; i < count; i += 1)
    values.push(Vector3.zero); return values; }
function contributions(count) { const values = []; for (let i = 0; i < count; i += 1)
    values.push(new Vector2(1, 1)); return values; }
function copy4(to, from) { to.x = from.x; to.y = from.y; to.z = from.z; to.w = from.w; }
function copy3(to, from) { to.x = from.x; to.y = from.y; to.z = from.z; }
function equal4(a, b) { return a.x === b.x && a.y === b.y && a.z === b.z && a.w === b.w; }
function equal3(a, b) { return a.x === b.x && a.y === b.y && a.z === b.z; }
function equal2(a, b) { return a.x === b.x && a.y === b.y; }
function copy2(to, from) { to.x = from.x; to.y = from.y; }
/** Block-owned authoring and frame snapshots. Flashlight/flicker never dirty static probe captures. */
export class SceneLightingState {
    block;
    pointSource = vectors4(C.maximumPoint);
    colorSource = vectors4(C.maximumPoint);
    directionSource = vectors3(C.maximumDirectional);
    directionColorSource = vectors4(C.maximumDirectional);
    pointContributionSource = contributions(C.maximumPoint);
    directionContributionSource = contributions(C.maximumDirectional);
    spotContributionSource = contributions(C.maximumSpot);
    spotSource = [];
    initialized = false;
    sourcePointCount = 0;
    sourceSpotCount = 0;
    sourceDirectionCount = 0;
    points = vectors4(C.maximumPoint);
    colors = vectors4(C.maximumPoint);
    previousPoints = vectors4(C.maximumPoint);
    directions = vectors3(C.maximumDirectional);
    directionColors = vectors4(C.maximumDirectional);
    spots = vectors4(C.maximumSpot);
    spotColors = vectors4(C.maximumSpot);
    previousSpots = vectors4(C.maximumSpot);
    spotDirections = vectors3(C.maximumSpot);
    spotCones = contributions(C.maximumSpot);
    spotDescriptions = [];
    pointContribution = contributions(C.maximumPoint);
    directionContribution = contributions(C.maximumDirectional);
    spotContribution = contributions(C.maximumSpot);
    pointVersions = new Int32Array(C.maximumPoint);
    pointShadowVersions = new Int32Array(C.maximumPoint);
    changedPoints = new Uint8Array(C.maximumPoint);
    spotVersions = new Int32Array(C.maximumSpot);
    spotShadowVersions = new Int32Array(C.maximumSpot);
    changedSpots = new Uint8Array(C.maximumSpot);
    pointCount = 0;
    directionCount = 0;
    spotCount = 0;
    version = 0;
    renderVersion = 0;
    sunVersion = 0;
    directionChanged = false;
    hasStaticChanges = false;
    flashlightEnabled = F.initiallyEnabled;
    style = new StylizedLightingSettings();
    styleVersion = 0;
    uploads = new Map();
    constructor(block) {
        this.block = block;
        const lights = block.scene.interior.lights;
        for (let i = 0; i < lights.length; i += 1) {
            const light = lights[i];
            this.setPoint(i, light.positionRadius, light.color, new Vector2(1, 1));
        }
        for (let i = 0; i < C.maximumSpot; i += 1) {
            this.spotSource.push(new SpotLightDescription());
            this.spotDescriptions.push(new SpotLightDescription());
        }
    }
    setPoint(index, position, color, contribution) {
        this.index(index, C.maximumPoint);
        this.point(position);
        this.color(color);
        this.contribution(contribution);
        copy4(this.pointSource[index], position);
        copy4(this.colorSource[index], color);
        copy2(this.pointContributionSource[index], contribution);
        this.sourcePointCount = Math.max(this.sourcePointCount, index + 1);
    }
    setDirection(index, direction, color, contribution) {
        this.index(index, C.maximumDirectional);
        this.direction(direction);
        this.color(color);
        this.contribution(contribution);
        copy3(this.directionSource[index], Vector3.normalize(direction));
        copy4(this.directionColorSource[index], color);
        copy2(this.directionContributionSource[index], contribution);
        this.sourceDirectionCount = Math.max(this.sourceDirectionCount, index + 1);
    }
    setSpot(index, light, contribution) {
        this.index(index, C.maximumSpot);
        this.point(new Vector4(light.position.x, light.position.y, light.position.z, light.radius));
        this.direction(light.direction);
        this.color(light.color);
        this.contribution(contribution);
        range(light.innerAngle, 0, C.maximumSpotAngle, "Inner cone");
        range(light.outerAngle, C.minimumSpotAngle, C.maximumSpotAngle, "Outer cone");
        if (light.innerAngle >= light.outerAngle)
            throw new RangeError("Invalid spot cone.");
        this.spotSource[index] = new SpotLightDescription(light.position.clone(), Vector3.normalize(light.direction), light.radius, light.color.clone(), light.innerAngle, light.outerAngle);
        copy2(this.spotContributionSource[index], contribution);
        this.sourceSpotCount = Math.max(this.sourceSpotCount, index + 1);
    }
    updateFlashlight(view) {
        if (!this.flashlightEnabled) {
            this.sourceSpotCount = Math.min(this.sourceSpotCount, F.slot);
            return;
        }
        const pose = Matrix.invert(view), forward = Vector3.normalize(new Vector3(-pose.m31, -pose.m32, -pose.m33));
        const position = Vector3.add(new Vector3(pose.m41, pose.m42 + F.verticalOffset, pose.m43), Vector3.multiply(forward, F.forwardOffset));
        this.setSpot(F.slot, new SpotLightDescription(position, forward, F.range, new Vector4(F.color.x, F.color.y, F.color.z, F.intensity), F.innerAngle, F.outerAngle), new Vector2(1, 1));
    }
    synchronize() {
        let changed = !this.initialized || this.pointCount !== this.sourcePointCount || this.spotCount !== this.sourceSpotCount || this.directionCount !== this.sourceDirectionCount;
        this.directionChanged = false;
        for (let i = 0; i < C.maximumDirectional; i += 1) {
            const direction = this.directionSource[i], color = this.directionColorSource[i], contribution = this.directionContributionSource[i];
            if (!this.initialized || !equal3(this.directions[i], direction) || !equal4(this.directionColors[i], color) || !equal2(this.directionContribution[i], contribution) || (i < this.directionCount) !== (i < this.sourceDirectionCount))
                this.directionChanged = true;
            if (i === 0 && (!this.initialized || !equal3(this.directions[i], direction)))
                this.sunVersion += 1;
            copy3(this.directions[i], direction);
            copy4(this.directionColors[i], color);
            copy2(this.directionContribution[i], contribution);
        }
        changed ||= this.directionChanged;
        this.hasStaticChanges = this.directionChanged;
        for (let i = 0; i < C.maximumPoint; i += 1) {
            const point = this.pointSource[i], sourceColor = this.colorSource[i], color = this.colors[i], contribution = this.pointContributionSource[i], enabled = this.block.lights.pointEnabled[i] ?? true, intensity = enabled ? sourceColor.w : 0;
            copy4(this.previousPoints[i], this.points[i]);
            const positionChanged = !equal4(this.points[i], point), membershipChanged = (i < this.pointCount) !== (i < this.sourcePointCount);
            if (!this.initialized || positionChanged || membershipChanged || (color.w > 0) !== (intensity > 0))
                this.pointShadowVersions[i] = this.pointShadowVersions[i] + 1;
            const dirty = !this.initialized || positionChanged || membershipChanged || color.x !== sourceColor.x || color.y !== sourceColor.y || color.z !== sourceColor.z || color.w !== intensity || !equal2(this.pointContribution[i], contribution);
            this.changedPoints[i] = dirty ? 1 : 0;
            if (dirty)
                this.pointVersions[i] = this.pointVersions[i] + 1;
            this.hasStaticChanges ||= dirty;
            changed ||= dirty;
            copy4(this.points[i], point);
            copy4(color, sourceColor);
            color.w = intensity;
            copy2(this.pointContribution[i], contribution);
        }
        for (let i = 0; i < C.maximumSpot; i += 1) {
            const source = this.spotSource[i], previous = this.spotDescriptions[i];
            copy4(this.previousSpots[i], this.spots[i]);
            const shadowChanged = !this.initialized || !equal3(source.position, previous.position) || !equal3(source.direction, previous.direction) || source.radius !== previous.radius || source.outerAngle !== previous.outerAngle || (i < this.spotCount) !== (i < this.sourceSpotCount);
            if (shadowChanged)
                this.spotShadowVersions[i] = this.spotShadowVersions[i] + 1;
            const dirty = shadowChanged || !equal4(source.color, previous.color) || source.innerAngle !== previous.innerAngle || !equal2(this.spotContribution[i], this.spotContributionSource[i]);
            this.changedSpots[i] = dirty ? 1 : 0;
            if (dirty)
                this.spotVersions[i] = this.spotVersions[i] + 1;
            this.hasStaticChanges ||= dirty && i !== F.slot;
            changed ||= dirty;
            this.spotDescriptions[i] = source;
            const point = this.spots[i];
            point.x = source.position.x;
            point.y = source.position.y;
            point.z = source.position.z;
            point.w = source.radius;
            copy4(this.spotColors[i], source.color);
            copy3(this.spotDirections[i], source.direction);
            this.spotCones[i].x = Math.cos(source.innerAngle);
            this.spotCones[i].y = Math.cos(source.outerAngle);
            copy2(this.spotContribution[i], this.spotContributionSource[i]);
        }
        this.pointCount = this.sourcePointCount;
        this.spotCount = this.sourceSpotCount;
        this.directionCount = this.sourceDirectionCount;
        this.initialized = true;
        if (changed) {
            this.version += 1;
            this.renderVersion += 1;
        }
        return changed;
    }
    invalidateTransientLighting() { this.renderVersion += 1; }
    get pointStrength() { return this.pointContributionSource[0].clone(); }
    set pointStrength(value) { this.contribution(value); for (let i = 0; i < this.sourcePointCount; i += 1)
        copy2(this.pointContributionSource[i], value); }
    apply(shader, camera, capture) {
        let uploaded = this.uploads.get(shader);
        if (uploaded === undefined) {
            uploaded = { lights: -1, style: -1, camera: new Vector3(Number.NaN) };
            this.uploads.set(shader, uploaded);
        }
        if (!equal3(uploaded.camera, camera)) {
            shader.setVector3(C.cameraPosition, camera);
            copy3(uploaded.camera, camera);
        }
        if (uploaded.lights !== this.renderVersion) {
            shader.setVector4Array(C.pointData, this.points);
            shader.setVector4Array(C.pointColor, this.colors);
            shader.setInt(C.pointCount, this.pointCount);
            shader.setVector3Array(C.directionData, this.directions);
            shader.setVector4Array(C.directionColor, this.directionColors);
            shader.setInt(C.directionCount, this.directionCount);
            shader.setVector4Array(C.spotData, this.spots);
            shader.setVector4Array(C.spotColor, this.spotColors);
            shader.setVector3Array(C.spotDirection, this.spotDirections);
            shader.setVector2Array(C.spotCone, this.spotCones);
            shader.setVector2Array(C.directionContribution, this.directionContribution);
            shader.setVector2Array(C.pointContribution, this.pointContribution);
            shader.setVector2Array(C.spotContribution, this.spotContribution);
            uploaded.lights = this.renderVersion;
        }
        shader.setInt(C.spotCount, capture ? Math.min(this.spotCount, F.slot) : this.spotCount);
        if (uploaded.style === this.styleVersion)
            return;
        const s = this.style;
        shader.setInt(C.styleEnabled, s.enabled ? 1 : 0);
        shader.setVector4(C.diffuseStyle, s.diffuse);
        shader.setVector3(C.diffuseLow, s.low);
        shader.setVector3(C.diffuseMiddle, s.middle);
        shader.setVector3(C.diffuseHigh, s.high);
        shader.setVector4(C.specularStyle, s.specular);
        shader.setVector3(C.specularTint, s.specularTint);
        shader.setVector4(C.rimStyle, s.rim);
        shader.setVector3(C.rimColor, s.rimColor);
        shader.setVector2(C.environmentStyle, s.environment);
        uploaded.style = this.styleVersion;
    }
    index(index, capacity) { if (!Number.isInteger(index) || index < 0 || index >= capacity)
        throw new RangeError("Invalid light slot."); }
    point(p) { if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z))
        throw new RangeError("Invalid light position."); range(p.w, C.minimumRadius, C.maximumRadius, "Radius"); }
    color(c) { range(c.x, 0, C.maximumIntensity, "Light color"); range(c.y, 0, C.maximumIntensity, "Light color"); range(c.z, 0, C.maximumIntensity, "Light color"); range(c.w, 0, C.maximumIntensity, "Light intensity"); }
    direction(d) { if (!Number.isFinite(d.x) || !Number.isFinite(d.y) || !Number.isFinite(d.z) || d.lengthSquared() < C.directionEpsilon)
        throw new RangeError("Invalid light direction."); }
    contribution(v) { range(v.x, 0, C.maximumContribution, "Diffuse contribution"); range(v.y, 0, C.maximumContribution, "Specular contribution"); }
}
