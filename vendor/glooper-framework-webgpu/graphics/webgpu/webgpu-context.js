import { WEBGPU_PLATFORM_CONFIG } from "../../webgpu-platform-config.js";
import { WEBGPU_CAPABILITIES_CONFIG as CONFIG } from "./webgpu-capabilities-config.js";
import { WebGpuCapabilities } from "./webgpu-capabilities.js";
export class WebGpuContext {
    canvas;
    adapter;
    device;
    context;
    format;
    capabilities;
    deviceRequirementsReport;
    deviceLostMessage;
    uncapturedErrorMessages = [];
    droppedUncapturedErrorCount = 0;
    disposed = false;
    constructor(canvas, adapter, device, context, format, capabilities, deviceRequirementsReport) {
        this.canvas = canvas;
        this.adapter = adapter;
        this.device = device;
        this.context = context;
        this.format = format;
        this.capabilities = capabilities;
        this.deviceRequirementsReport = deviceRequirementsReport;
        void device.lost.then((info) => {
            this.deviceLostMessage =
                `WebGPU device lost (${info.reason}): ${info.message}`;
        });
        device.addEventListener("uncapturederror", this.handleUncapturedError);
    }
    static async createAsync(canvas, requirements) {
        if (navigator.gpu === undefined) {
            throw new Error("WebGPU is not available in this browser. Use a WebGPU-capable browser in a secure context.");
        }
        const adapter = await navigator.gpu.requestAdapter({
            powerPreference: WEBGPU_PLATFORM_CONFIG.powerPreference,
        });
        if (adapter === null) {
            throw new Error("No compatible WebGPU adapter was found.");
        }
        WebGpuContext.validateAdapter(adapter);
        requirements?.validateAdapter(adapter);
        const enabledFeatures = [];
        for (let index = 0; index < CONFIG.optionalFeatures.length; index += 1) {
            const feature = CONFIG.optionalFeatures[index];
            if (feature !== undefined && adapter.features.has(feature))
                enabledFeatures.push(feature);
        }
        // EPIC75: opt-in additions; unspecified requirements retain the legacy request.
        const requiredLimits = {
            maxVertexAttributes: CONFIG.minimumVertexAttributes,
            maxVertexBuffers: CONFIG.minimumVertexBuffers,
            maxUniformBufferBindingSize: CONFIG.minimumUniformBufferBindingSize,
        };
        if (requirements !== undefined) {
            const names = Object.keys(requirements.limits);
            for (let index = 0; index < names.length; index += 1) {
                const name = names[index];
                requiredLimits[name] = Math.max(requiredLimits[name] ?? 0, requirements.limits[name]);
            }
            for (let index = 0; index < requirements.features.length; index += 1) {
                const feature = requirements.features[index];
                if (!enabledFeatures.includes(feature))
                    enabledFeatures.push(feature);
            }
        }
        const device = await adapter.requestDevice({
            label: CONFIG.deviceLabel,
            requiredFeatures: enabledFeatures,
            requiredLimits,
        });
        let deviceRequirementsReport;
        try {
            deviceRequirementsReport = requirements?.createReport(adapter, device);
        }
        catch (error) {
            device.destroy();
            throw error;
        }
        const context = canvas.getContext("webgpu");
        if (context === null) {
            device.destroy();
            throw new Error("The canvas could not create a WebGPU context.");
        }
        const format = navigator.gpu.getPreferredCanvasFormat();
        const capabilities = new WebGpuCapabilities(device.limits.maxVertexAttributes, device.limits.maxVertexBuffers, device.limits.maxUniformBufferBindingSize, device.limits.maxTextureDimension2D, device.limits.maxBindGroups, device.limits.maxBufferSize, device.limits.maxVertexBufferArrayStride, device.features.has("timestamp-query"), device.features.has("float32-filterable"), format);
        const result = new WebGpuContext(canvas, adapter, device, context, format, capabilities, deviceRequirementsReport);
        try {
            result.configure();
            return result;
        }
        catch (error) {
            result.dispose();
            throw error;
        }
    }
    configure() {
        this.throwIfDeviceLost();
        if (this.disposed)
            throw new Error("WebGpuContext has been disposed.");
        this.context.configure({
            device: this.device,
            format: this.format,
            alphaMode: WEBGPU_PLATFORM_CONFIG.alphaMode,
        });
    }
    throwIfDeviceLost() {
        if (this.disposed)
            throw new Error("WebGpuContext has been disposed.");
        if (this.deviceLostMessage !== undefined) {
            throw new Error(this.deviceLostMessage);
        }
        if (this.uncapturedErrorMessages.length > 0) {
            let message = `${CONFIG.uncapturedErrorPrefix}(s):`;
            for (let index = 0; index < this.uncapturedErrorMessages.length; index += 1) {
                message += `\n\n[${index + 1}] ${this.uncapturedErrorMessages[index] ?? "Unknown WebGPU error."}`;
            }
            if (this.droppedUncapturedErrorCount > 0) {
                message += `\n\n${this.droppedUncapturedErrorCount} additional WebGPU error(s) were omitted.`;
            }
            this.uncapturedErrorMessages.length = 0;
            this.droppedUncapturedErrorCount = 0;
            throw new Error(message);
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.device.removeEventListener("uncapturederror", this.handleUncapturedError);
        this.context.unconfigure();
        this.device.destroy();
        this.uncapturedErrorMessages.length = 0;
        this.disposed = true;
    }
    handleUncapturedError = (event) => {
        event.preventDefault();
        if (this.disposed)
            return;
        if (this.uncapturedErrorMessages.length < CONFIG.maximumQueuedUncapturedErrors) {
            this.uncapturedErrorMessages.push(event.error.message);
        }
        else
            this.droppedUncapturedErrorCount += 1;
    };
    static validateAdapter(adapter) {
        const limits = adapter.limits;
        if (limits.maxVertexAttributes < CONFIG.minimumVertexAttributes ||
            limits.maxVertexBuffers < CONFIG.minimumVertexBuffers ||
            limits.maxUniformBufferBindingSize < CONFIG.minimumUniformBufferBindingSize) {
            throw new Error("The WebGPU adapter does not satisfy the GLooper minimum limits.");
        }
    }
}
