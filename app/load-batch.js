// Keep each texture's dimension check and upload within the loader's four-entry cache.
const batchSize = 4;
/** Run lazy loads in bounded groups, preserving input order and draining each group on failure. */
export async function loadBatch(tasks) {
    const values = [];
    for (let start = 0; start < tasks.length; start += batchSize) {
        const group = tasks.slice(start, start + batchSize);
        const results = await Promise.allSettled(group.map(async (load) => load()));
        for (const result of results) {
            if (result.status === "rejected")
                throw result.reason;
            values.push(result.value);
        }
    }
    return values;
}
