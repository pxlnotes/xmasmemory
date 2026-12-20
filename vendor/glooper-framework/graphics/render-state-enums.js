// EPIC75: native Framework render-state semantics, independent of a GPU API.
export var Blend;
(function (Blend) {
    Blend[Blend["zero"] = 0] = "zero";
    Blend[Blend["one"] = 1] = "one";
    Blend[Blend["sourceColor"] = 2] = "sourceColor";
    Blend[Blend["inverseSourceColor"] = 3] = "inverseSourceColor";
    Blend[Blend["sourceAlpha"] = 4] = "sourceAlpha";
    Blend[Blend["inverseSourceAlpha"] = 5] = "inverseSourceAlpha";
    Blend[Blend["destinationColor"] = 6] = "destinationColor";
    Blend[Blend["inverseDestinationColor"] = 7] = "inverseDestinationColor";
    Blend[Blend["destinationAlpha"] = 8] = "destinationAlpha";
    Blend[Blend["inverseDestinationAlpha"] = 9] = "inverseDestinationAlpha";
    Blend[Blend["sourceAlphaSaturation"] = 10] = "sourceAlphaSaturation";
})(Blend || (Blend = {}));
export var BlendFunction;
(function (BlendFunction) {
    BlendFunction[BlendFunction["add"] = 0] = "add";
    BlendFunction[BlendFunction["subtract"] = 1] = "subtract";
    BlendFunction[BlendFunction["reverseSubtract"] = 2] = "reverseSubtract";
    BlendFunction[BlendFunction["min"] = 3] = "min";
    BlendFunction[BlendFunction["max"] = 4] = "max";
})(BlendFunction || (BlendFunction = {}));
export var ColorWriteChannels;
(function (ColorWriteChannels) {
    ColorWriteChannels[ColorWriteChannels["none"] = 0] = "none";
    ColorWriteChannels[ColorWriteChannels["red"] = 1] = "red";
    ColorWriteChannels[ColorWriteChannels["green"] = 2] = "green";
    ColorWriteChannels[ColorWriteChannels["blue"] = 4] = "blue";
    ColorWriteChannels[ColorWriteChannels["alpha"] = 8] = "alpha";
    ColorWriteChannels[ColorWriteChannels["all"] = 15] = "all";
})(ColorWriteChannels || (ColorWriteChannels = {}));
export var CompareFunction;
(function (CompareFunction) {
    CompareFunction[CompareFunction["always"] = 0] = "always";
    CompareFunction[CompareFunction["never"] = 1] = "never";
    CompareFunction[CompareFunction["less"] = 2] = "less";
    CompareFunction[CompareFunction["lessEqual"] = 3] = "lessEqual";
    CompareFunction[CompareFunction["equal"] = 4] = "equal";
    CompareFunction[CompareFunction["greaterEqual"] = 5] = "greaterEqual";
    CompareFunction[CompareFunction["greater"] = 6] = "greater";
    CompareFunction[CompareFunction["notEqual"] = 7] = "notEqual";
})(CompareFunction || (CompareFunction = {}));
export var CullMode;
(function (CullMode) {
    CullMode[CullMode["none"] = 0] = "none";
    CullMode[CullMode["cullClockwiseFace"] = 1] = "cullClockwiseFace";
    CullMode[CullMode["cullCounterClockwiseFace"] = 2] = "cullCounterClockwiseFace";
})(CullMode || (CullMode = {}));
export var TextureAddressMode;
(function (TextureAddressMode) {
    TextureAddressMode[TextureAddressMode["wrap"] = 0] = "wrap";
    TextureAddressMode[TextureAddressMode["clamp"] = 1] = "clamp";
})(TextureAddressMode || (TextureAddressMode = {}));
export var TextureFilter;
(function (TextureFilter) {
    TextureFilter[TextureFilter["point"] = 0] = "point";
    TextureFilter[TextureFilter["linear"] = 1] = "linear";
    TextureFilter[TextureFilter["minLinearMagPointMipPoint"] = 2] = "minLinearMagPointMipPoint";
    TextureFilter[TextureFilter["minLinearMagPointMipLinear"] = 3] = "minLinearMagPointMipLinear";
    TextureFilter[TextureFilter["minPointMagLinearMipPoint"] = 4] = "minPointMagLinearMipPoint";
    TextureFilter[TextureFilter["minPointMagLinearMipLinear"] = 5] = "minPointMagLinearMipLinear";
    TextureFilter[TextureFilter["linearMipPoint"] = 6] = "linearMipPoint";
    TextureFilter[TextureFilter["pointMipLinear"] = 7] = "pointMipLinear";
})(TextureFilter || (TextureFilter = {}));
