export function validateStateEnum(value, values) {
    if (!Number.isInteger(value) || typeof values[value] !== "string") {
        throw new RangeError("Invalid render-state enum value.");
    }
}
export function validateStateNumber(value) {
    if (!Number.isFinite(value))
        throw new RangeError("Render-state value must be finite.");
}
