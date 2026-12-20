import { requireSafeInteger } from "../../math/numeric.js";
export class GraphicsFrameStatistics {
    frameNumber;
    submittedDrawCallCount;
    submittedTriangleCount;
    submittedLineCount;
    constructor(frameNumber, submittedDrawCallCount, submittedTriangleCount, submittedLineCount) {
        this.frameNumber = frameNumber;
        this.submittedDrawCallCount = submittedDrawCallCount;
        this.submittedTriangleCount = submittedTriangleCount;
        this.submittedLineCount = submittedLineCount;
        this.frameNumber = requireSafeInteger(frameNumber, "frameNumber");
        this.submittedDrawCallCount = requireSafeInteger(submittedDrawCallCount, "submittedDrawCallCount");
        this.submittedTriangleCount = requireSafeInteger(submittedTriangleCount, "submittedTriangleCount");
        this.submittedLineCount = requireSafeInteger(submittedLineCount, "submittedLineCount");
    }
}
