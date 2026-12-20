import { WEBGPU_DEVICE_REQUIREMENTS_CONFIG as CONFIG } from "./webgpu-device-requirements-config.js";
/** Optional, application-owned device requirements. Existing callers retain their defaults. */
export class WebGpuDeviceRequirements {
    limits;
    features;
    constructor(limits, features = []) {
        const snapshot = Object.create(null);
        const names = Object.keys(limits);
        for (let index = 0; index < names.length; index += 1) {
            const name = names[index];
            const value = limits[name];
            if (!name.startsWith(CONFIG.maximumLimitPrefix) || value === undefined ||
                !Number.isSafeInteger(value) || value <= 0) {
                throw new RangeError(`Invalid maximum device limit requirement: ${name}=${value}.`);
            }
            snapshot[name] = value;
        }
        this.limits = Object.freeze(snapshot);
        const featureSnapshot = [];
        for (let index = 0; index < features.length; index += 1) {
            const feature = features[index];
            if (!featureSnapshot.includes(feature))
                featureSnapshot.push(feature);
        }
        this.features = Object.freeze(featureSnapshot);
        Object.freeze(this);
    }
    validateAdapter(adapter) {
        const names = Object.keys(this.limits);
        const failures = [];
        for (let index = 0; index < names.length; index += 1) {
            const name = names[index];
            const required = this.limits[name];
            const available = this.readLimit(adapter.limits, name);
            if (available === undefined || available < required) {
                failures.push(`${name}: required ${required}, available ${available ?? "not exposed"}`);
            }
        }
        for (let index = 0; index < this.features.length; index += 1) {
            const feature = this.features[index];
            if (!adapter.features.has(feature))
                failures.push(`${feature}: required, unavailable`);
        }
        if (failures.length > 0) {
            throw new Error(`WebGPU device requirements not met (no fallback):\n${failures.join("\n")}`);
        }
    }
    createReport(adapter, device) {
        const lines = ["WEBGPU DEVICE REQUIREMENTS: PASS", "Limit: required / adapter / device"];
        const names = Object.keys(this.limits);
        for (let index = 0; index < names.length; index += 1) {
            const name = names[index];
            const required = this.limits[name];
            const actual = this.readLimit(device.limits, name);
            if (actual === undefined || actual < required) {
                throw new Error(`WebGPU device limit ${name}: required ${required}, created device ${actual ?? "not exposed"}.`);
            }
            lines.push(`${name}: ${required} / ${this.readLimit(adapter.limits, name)} / ${actual}`);
        }
        for (let index = 0; index < this.features.length; index += 1) {
            const feature = this.features[index];
            if (!device.features.has(feature))
                throw new Error(`Required WebGPU feature not enabled: ${feature}.`);
            lines.push(`${feature}: enabled`);
        }
        return lines.join("\n");
    }
    readLimit(limits, name) {
        const value = limits[name];
        return typeof value === "number" && Number.isFinite(value) ? value : undefined;
    }
}
