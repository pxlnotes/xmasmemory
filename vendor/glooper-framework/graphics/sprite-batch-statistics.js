export class SpriteBatchStatistics {
    spriteCount;
    drawCount;
    uploadCount;
    uploadedBytes;
    fenceWaitCount;
    static empty = new SpriteBatchStatistics(0, 0, 0, 0, 0);
    constructor(spriteCount, drawCount, uploadCount, uploadedBytes, fenceWaitCount) {
        this.spriteCount = spriteCount;
        this.drawCount = drawCount;
        this.uploadCount = uploadCount;
        this.uploadedBytes = uploadedBytes;
        this.fenceWaitCount = fenceWaitCount;
        if (!Number.isSafeInteger(spriteCount) || spriteCount < 0 || !Number.isSafeInteger(drawCount) || drawCount < 0 ||
            !Number.isSafeInteger(uploadCount) || uploadCount < 0 || !Number.isSafeInteger(uploadedBytes) || uploadedBytes < 0 ||
            !Number.isSafeInteger(fenceWaitCount) || fenceWaitCount < 0)
            throw new RangeError("Invalid sprite submission counters.");
        Object.freeze(this);
    }
    add(other) {
        return new SpriteBatchStatistics(this.spriteCount + other.spriteCount, this.drawCount + other.drawCount, this.uploadCount + other.uploadCount, this.uploadedBytes + other.uploadedBytes, this.fenceWaitCount + other.fenceWaitCount);
    }
}
