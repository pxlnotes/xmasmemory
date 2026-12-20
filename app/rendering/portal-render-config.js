export const PORTAL_RENDER_CONFIG = Object.freeze({
    composite: "portal-composite", hdr: "portal-hdr", halfWidth: .5, height: 2.15, blockModulo: 65535n,
    sourceBuffers: ["A0", "A1", "A2", "A3", "A4", "A5"], neighbourBuffers: ["B0", "B1", "B2", "B3", "B4", "B5"], sourceHdr: "SourceHdr", neighbourHdr: "NeighbourHdr", blockIds: "PortalBlockIds", plane: "PortalPlane", eye: "PortalEye", opening: "PortalOpening", inverseViewProjection: "PortalInverseViewProjection", offset: "PortalOffset", view: "View", projection: "Projection", source: "Source",
});
export function blockKey(id) { const m = PORTAL_RENDER_CONFIG.blockModulo; return Number((id % m + m) % m + 1n); }
