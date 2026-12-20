import { XmasMemoryPhase } from "../gameplay/xmas-memory-game-state.js";
import { BlendState, DepthStencilState, Matrix, RasterizerState, SamplerState, Vector2, Vector3, Vector4, Viewport } from "@glooper/framework";
import { InteriorRenderScene } from "../scene/interior/interior-render-scene.js";
import { InteriorBlockState } from "../scene/interior/interior-block-state.js";
import { INTERIOR_CONFIG } from "../scene/interior/interior-config.js";
import { INTERACTION_CONFIG } from "../interaction/interior-interaction-config.js";
import { HORROR_CONFIG as C, DUST_CONFIG } from "./horror-config.js";
import { FLASHLIGHT_CONFIG as F, LIGHTING_CONFIG as L } from "./lighting-config.js";
import { InteriorDust } from "./interior-dust.js";
import { INTERIOR_PORTAL_CONFIG } from "../scene/interior/interior-portal-config.js";
import { InteriorPortalClip } from "./interior-portal-clip.js";
import { PostPrograms } from "./post-programs.js";
import { SceneLightingState } from "./scene-lighting-state.js";
/** P overlay owns transient flicker only. Authoring/switch/probe lighting is never overwritten. */
export class InteriorHorrorMode {
    device;
    programs;
    scene;
    lights;
    memory;
    home;
    amount = 1;
    flickers = [];
    portalClip = new InteriorPortalClip();
    dust;
    active = false;
    applied = false;
    indices = [];
    emitters = [];
    saved = [];
    levels = [];
    desired = [];
    emission;
    randomState = C.seed;
    timer = 0;
    time = 0;
    zero = new Vector4(0);
    camera = Vector3.zero;
    cone = new Vector2(Math.cos(F.innerAngle), Math.cos(F.outerAngle));
    constructor(device, programs, scene, lights, memory, home) {
        this.device = device;
        this.programs = programs;
        this.scene = scene;
        this.lights = lights;
        this.memory = memory;
        this.home = home;
        const interior = scene.interior;
        for (let i = 0; i < interior.lights.length; i += 1) {
            const id = interior.lights[i].id;
            let shadow = false;
            for (let j = 0; j < INTERIOR_CONFIG.shadowIds.length; j += 1)
                if (id === INTERIOR_CONFIG.shadowIds[j])
                    shadow = true;
            this.flickers.push(!shadow);
            let emitter = -1;
            for (let g = 0; g < INTERACTION_CONFIG.lightIds.length; g += 1)
                for (let l = 0; l < INTERACTION_CONFIG.lightIds[g].length; l += 1)
                    if (INTERACTION_CONFIG.lightIds[g][l] === id)
                        for (let p = 0; p < interior.parts.length; p += 1)
                            if (interior.parts[p].mesh.name === INTERACTION_CONFIG.emitterMeshes[g][l] && !interior.parts[p].name.startsWith(INTERIOR_PORTAL_CONFIG.transferredPrefix))
                                emitter = p;
            if (emitter < 0)
                throw new Error(`Missing horror lamp emitter: ${id}.`);
            this.indices.push(i);
            this.emitters.push(emitter);
            this.saved.push(new Vector4(0));
            this.levels.push(1);
            this.desired.push(1);
        }
        this.emission = new Float32Array(interior.parts.length);
        this.emission.fill(1);
        this.dust = new InteriorDust(device, programs);
    }
    get enabled() { return this.active; }
    set enabled(value) { if (value === this.active)
        return; this.endMainView(); this.active = value; this.dust.enabled = value; if (!value) {
        this.levels.fill(1);
        this.desired.fill(1);
        this.timer = this.time = 0;
    } }
    toggle() { this.enabled = !this.enabled; }
    save(state) { state.horrorTime = this.time; state.flickerTimer = this.timer; state.flickerRandomState = this.randomState; state.flickerLevels = this.levels.slice(); state.flickerTargets = this.desired.slice(); }
    restore(state) {
        this.time = state.horrorTime;
        this.timer = state.flickerTimer;
        if (state.flickerRandomState !== 0)
            this.randomState = state.flickerRandomState;
        if (state.flickerLevels.length === this.levels.length)
            for (let i = 0; i < this.levels.length; i += 1) {
                this.levels[i] = state.flickerLevels[i];
                this.desired[i] = state.flickerTargets[i];
            }
    }
    random() { this.randomState = (Math.imul(this.randomState, DUST_CONFIG.randomMultiplier) + DUST_CONFIG.randomIncrement) >>> 0; return this.randomState / DUST_CONFIG.randomDivisor; }
    update(seconds, running) {
        if (!this.active || !running || !Number.isFinite(seconds) || seconds <= 0)
            return;
        const dt = Math.min(seconds, C.maxDelta);
        this.time += dt;
        this.timer -= dt;
        if (this.timer <= 0) {
            this.timer = C.flickerInterval * (C.flickerMinimum + this.random());
            for (let i = 0; i < this.desired.length; i += 1)
                this.desired[i] = this.flickers[i] ? (this.random() < C.flickerChance ? C.flickerLow : C.flickerNormal + C.flickerVariation * this.random()) : 1;
        }
        const blend = 1 - Math.exp(-C.flickerResponse * dt);
        for (let i = 0; i < this.levels.length; i += 1)
            this.levels[i] = this.levels[i] + (this.desired[i] - this.levels[i]) * blend;
        this.dust.update(seconds, true);
    }
    beginMainView() {
        if (!this.active || this.applied)
            return;
        this.applied = true;
        if (this.emission.length < this.scene.interior.parts.length) {
            const next = new Float32Array(this.scene.interior.parts.length);
            next.fill(1);
            next.set(this.emission);
            this.emission = next;
        }
        for (let i = 0; i < this.indices.length; i += 1) {
            const color = this.lights.colors[this.indices[i]], saved = this.saved[i];
            saved.x = color.x;
            saved.y = color.y;
            saved.z = color.z;
            saved.w = color.w;
            const level = this.home && this.memory.phase === XmasMemoryPhase.Celebrating ? this.memory.celebrationLight(i) : 1 + (this.levels[i] - 1) * this.amount;
            color.w *= level;
            this.emission[this.emitters[i]] = level;
        }
        this.scene.transientEmission = this.emission;
        this.lights.invalidateTransientLighting();
    }
    endMainView() {
        if (!this.applied)
            return;
        for (let i = 0; i < this.indices.length; i += 1) {
            const color = this.lights.colors[this.indices[i]], saved = this.saved[i];
            color.x = saved.x;
            color.y = saved.y;
            color.z = saved.z;
            color.w = saved.w;
        }
        this.scene.transientEmission = undefined;
        this.lights.invalidateTransientLighting();
        this.applied = false;
    }
    draw(source, destination, position, view, projection, quad, grade) {
        const d = this.device, s = this.programs.get(C.program), lights = this.lights;
        d.setRenderTarget(destination);
        d.viewport = new Viewport(0, 0, destination.width, destination.height);
        d.depthStencilState = DepthStencilState.none;
        d.blendState = BlendState.opaque;
        d.rasterizerState = RasterizerState.cullNone;
        s.use();
        s.setInt(C.source, 0);
        s.setInt(C.position, 1);
        this.portalClip.apply(s);
        s.setInt(C.stage, grade ? 1 : 0);
        s.setFloat(C.amount, this.amount);
        s.setFloat(C.time, this.time);
        s.setFloat(C.viewportHeight, destination.height);
        s.setVector4(C.grade, C.grading);
        s.setVector4(C.fogControls, C.fog);
        s.setVector3(C.fogSky, C.fogTint);
        s.setMatrix(C.inverseViewProjection, Matrix.invert(Matrix.multiply(view, projection)));
        const camera = Matrix.invert(view);
        this.camera.x = camera.m41;
        this.camera.y = camera.m42;
        this.camera.z = camera.m43;
        s.setVector3(L.cameraPosition, this.camera);
        s.setVector4Array(C.rooms, C.centers);
        s.setVector4Array(C.extents, C.extentsValue);
        s.setInt(L.pointCount, lights.pointCount);
        s.setVector4Array(L.pointData, lights.points);
        s.setVector4Array(L.pointColor, lights.colors);
        const flash = lights.spotCount > F.slot;
        s.setVector4(C.flash, flash ? lights.spots[F.slot] : this.zero);
        s.setVector3(C.flashDirection, flash ? lights.spotDirections[F.slot] : Vector3.unitZ);
        s.setVector4(C.flashColor, flash ? lights.spotColors[F.slot] : this.zero);
        s.setVector2(L.spotCone, this.cone);
        d.samplerStates.set(0, SamplerState.linearClamp);
        d.samplerStates.set(1, SamplerState.pointClamp);
        try {
            source.colorTexture.bind(0);
            position.bind(1);
            quad.draw();
        }
        finally {
            d.unbindTexture(0);
            d.unbindTexture(1);
        }
    }
    dispose() { this.endMainView(); this.dust.dispose(); }
}
