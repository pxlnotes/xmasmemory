var QueryState;
(function (QueryState) {
    QueryState[QueryState["created"] = 0] = "created";
    QueryState[QueryState["active"] = 1] = "active";
    QueryState[QueryState["pending"] = 2] = "pending";
    QueryState[QueryState["complete"] = 3] = "complete";
    QueryState[QueryState["disposed"] = 4] = "disposed";
})(QueryState || (QueryState = {}));
export class OcclusionQuery {
    graphicsDevice;
    state = QueryState.created;
    result = 0;
    resource;
    constructor(graphicsDevice) {
        this.graphicsDevice = graphicsDevice;
        graphicsDevice.validateResourceCreation();
        if (!graphicsDevice.graphicsCapabilities.supportsOcclusionQueries)
            throw new Error("Occlusion queries are not supported.");
        const resource = graphicsDevice.createOcclusionQueryResource();
        try {
            graphicsDevice.registerOcclusionQuery(this);
            this.resource = resource;
        }
        catch (error) {
            resource.dispose();
            throw error;
        }
    }
    get isComplete() {
        this.validateAccess();
        if (this.state === QueryState.pending && this.resource.isComplete) {
            const result = this.resource.pixelCount;
            if (!Number.isFinite(result) || !Number.isInteger(result) || result < 0) {
                throw new Error("Backend returned an invalid occlusion result.");
            }
            this.result = Math.min(2147483647, result);
            this.state = QueryState.complete;
        }
        return this.state === QueryState.complete;
    }
    get pixelCount() {
        if (!this.isComplete)
            throw new Error("The occlusion query result is not ready.");
        return this.result;
    }
    begin() {
        this.validateAccess();
        if (this.state !== QueryState.created && this.state !== QueryState.complete) {
            throw new Error("An active or pending query cannot be restarted.");
        }
        this.graphicsDevice.acquireOcclusionQuery(this);
        try {
            this.resource.begin();
        }
        catch (error) {
            this.graphicsDevice.releaseOcclusionQuery(this);
            throw error;
        }
        this.result = 0;
        this.state = QueryState.active;
    }
    end() {
        this.validateAccess();
        if (this.state !== QueryState.active)
            throw new Error("The occlusion query is not active.");
        this.resource.end();
        this.graphicsDevice.releaseOcclusionQuery(this);
        this.state = QueryState.pending;
    }
    dispose() {
        if (this.state === QueryState.disposed)
            return;
        this.graphicsDevice.validateResourceAccess();
        const errors = [];
        try {
            if (this.state === QueryState.active) {
                try {
                    this.resource.end();
                }
                catch (error) {
                    errors.push(error);
                }
                finally {
                    this.graphicsDevice.releaseOcclusionQuery(this);
                }
            }
            try {
                this.resource.dispose();
            }
            catch (error) {
                errors.push(error);
            }
        }
        finally {
            this.state = QueryState.disposed;
            this.graphicsDevice.unregisterOcclusionQuery(this);
        }
        if (errors.length > 0)
            throw new AggregateError(errors, "Occlusion query cleanup failed.");
    }
    validateAccess() {
        this.graphicsDevice.validateResourceAccess();
        if (this.state === QueryState.disposed)
            throw new Error("OcclusionQuery has been disposed.");
    }
}
