export class WebGpuDeviceDiagnostics {
    capabilities;
    adapterVendor;
    adapterArchitecture;
    adapterDevice;
    adapterDescription;
    frameNumber;
    cpuFrameDurationMilliseconds;
    pipelineCount;
    constructor(capabilities, adapterVendor, adapterArchitecture, adapterDevice, adapterDescription, frameNumber, cpuFrameDurationMilliseconds, pipelineCount) {
        this.capabilities = capabilities;
        this.adapterVendor = adapterVendor;
        this.adapterArchitecture = adapterArchitecture;
        this.adapterDevice = adapterDevice;
        this.adapterDescription = adapterDescription;
        this.frameNumber = frameNumber;
        this.cpuFrameDurationMilliseconds = cpuFrameDurationMilliseconds;
        this.pipelineCount = pipelineCount;
    }
}
