export var ClearOptions;
(function (ClearOptions) {
    ClearOptions[ClearOptions["none"] = 0] = "none";
    ClearOptions[ClearOptions["target"] = 1] = "target";
    ClearOptions[ClearOptions["depthBuffer"] = 2] = "depthBuffer";
    ClearOptions[ClearOptions["stencil"] = 4] = "stencil";
})(ClearOptions || (ClearOptions = {}));
