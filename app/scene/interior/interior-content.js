import { InteriorExport } from "./interior-export.js";
import { InteriorMaterials } from "./interior-materials.js";
import { INTERIOR_CONFIG as CONFIG } from "./interior-config.js";
import { appendInteriorSupports } from "./interior-support.js";
import { preparePortalGeometry } from "./interior-portal-geometry.js";
import { appendChristmasPreview } from "./interior-christmas.js";
import { appendChristmasGifts } from "./interior-christmas-gifts.js";
import { InteriorCollisionWorld } from "../../collision/interior-collision-world.js";
import { InteriorRigidBodyRegistry } from "../../interaction/interior-rigid-body-registry.js";
import { INTERIOR_CHRISTMAS_CONFIG as TREE } from "./interior-christmas-config.js";
import { XMAS_CONFIG as X, XMAS_QUESTS } from "../../gameplay/xmas-memory-config.js";
/** One asset owner; live blocks borrow geometry/textures and clone mutable pose/material state. */
export class InteriorContent {
    scene;
    materialAssets;
    definitions = [];
    backroomsMaterials;
    giftMaterialsByLevel = new Map();
    firstLevel = X.home;
    lastLevel = X.home;
    constructor() {
        for (let i = 0; i < XMAS_QUESTS.length; i += 1) {
            const { level } = XMAS_QUESTS[i];
            if (level < this.firstLevel)
                this.firstLevel = level;
            if (level > this.lastLevel)
                this.lastLevel = level;
        }
    }
    materialsForBlock(id) {
        if (this.materialAssets === undefined)
            throw new Error("Interior materials are not loaded.");
        // Clone each trim variant only after the shared ORM textures have been baked.
        if (id < this.firstLevel || id > this.lastLevel) {
            return this.backroomsMaterials ??= this.materialAssets.createWallMaterials(CONFIG.backroomsWall, CONFIG.backroomsMoldingTint);
        }
        const cached = this.giftMaterialsByLevel.get(id);
        if (cached !== undefined)
            return cached;
        const quest = XMAS_QUESTS.find(entry => entry.level === id);
        if (quest === undefined)
            return this.materialAssets.materials;
        const wall = CONFIG.giftWalls.find(entry => entry.colorIndex === quest.colorIndex);
        if (wall === undefined)
            return this.materialAssets.materials;
        const materials = this.materialAssets.createWallMaterials(wall.name, wall.moldingTint);
        this.giftMaterialsByLevel.set(id, materials);
        return materials;
    }
    createBlock(id) {
        if (this.scene === undefined)
            throw new Error("Interior content is not loaded.");
        return this.scene.createInstance(name => {
            if (name.startsWith(TREE.partPrefix))
                return id === X.home;
            if (!name.startsWith(X.giftPrefix))
                return true;
            for (let i = 0; i < XMAS_QUESTS.length; i += 1) {
                const q = XMAS_QUESTS[i];
                if (name === X.giftPrefix + X.giftNames[q.colorIndex])
                    return id === q.level;
            }
            return false;
        });
    }
    async loadGeometry(content) {
        const scene = await InteriorExport.load(content);
        appendInteriorSupports(scene);
        await preparePortalGeometry(content, scene);
        this.scene = scene;
    }
    async loadMaterials(content) {
        if (this.scene === undefined)
            throw new Error("Interior geometry must be loaded before materials.");
        this.materialAssets = await InteriorMaterials.load(content, this.scene.materials);
        await appendChristmasPreview(content, this.scene, this.materialAssets);
        await appendChristmasGifts(content, this.scene, this.materialAssets);
        this.backroomsMaterials = undefined;
        this.giftMaterialsByLevel.clear();
        const collision = new InteriorCollisionWorld(this.scene.colliders, []);
        this.definitions = new InteriorRigidBodyRegistry(collision, this.scene).objects;
    }
    dispose() { this.materialAssets?.dispose(); this.materialAssets = undefined; this.backroomsMaterials = undefined; this.giftMaterialsByLevel.clear(); this.scene = undefined; this.definitions = []; }
}
