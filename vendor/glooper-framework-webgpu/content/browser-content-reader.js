import { BROWSER_CONTENT_READER_CONFIG as CONFIG } from "./browser-content-reader-config.js";
export class BrowserContentReader {
    signal;
    requestCache;
    constructor(signal, requestCache = CONFIG.requestCache) {
        this.signal = signal;
        this.requestCache = requestCache;
    }
    async readText(assetUrl) {
        const response = await this.fetchRequired(assetUrl);
        return response.text();
    }
    async readBinary(assetUrl) {
        const response = await this.fetchRequired(assetUrl);
        return response.arrayBuffer();
    }
    async exists(assetUrl) {
        const response = await fetch(assetUrl, { cache: this.requestCache, signal: this.signal ?? null });
        if (response.ok)
            return true;
        if (response.status === 404)
            return false;
        throw new Error(`Content availability could not be checked: '${assetUrl}' (${response.status}).`);
    }
    async listFiles(rootUrl) {
        const root = rootUrl.replace(/\/$/, "");
        const manifestUrl = `${root}/${CONFIG.directoryManifestFileName}`;
        const response = await this.fetchRequired(manifestUrl);
        const parsed = JSON.parse(await response.text());
        if (!Array.isArray(parsed))
            throw new Error(`Content manifest is not an array: '${manifestUrl}'.`);
        const files = [];
        for (let index = 0; index < parsed.length; index += 1) {
            const value = parsed[index];
            if (typeof value !== "string" || value.trim().length === 0 || value.includes("..")) {
                throw new Error(`Content manifest contains an invalid path: '${manifestUrl}'.`);
            }
            files.push(value.replaceAll("\\", "/"));
        }
        return files;
    }
    async fetchRequired(url) {
        const response = await fetch(url, { cache: this.requestCache, signal: this.signal ?? null });
        if (!response.ok)
            throw new Error(`Content could not be loaded: '${url}' (${response.status}).`);
        return response;
    }
}
