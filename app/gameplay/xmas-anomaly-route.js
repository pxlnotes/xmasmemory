import { neighbourLevel } from "../scene/interior/interior-portal-config.js";
import { ANOMALIES, chooseAnomaly } from "./xmas-anomaly-config.js";
/** One attempt, independent of the lifetime of the two rendered blocks. */
export class XmasAnomalyRoute {
    rooms = new Map();
    previous = 0n;
    entrance = -1;
    penalty = false;
    constructor() { this.startAttempt(); }
    startAttempt() {
        this.previous = 0n;
        this.entrance = -1;
        this.penalty = false;
        for (const level of ANOMALIES.levels) {
            const anomaly = Math.random() < ANOMALIES.chance ? chooseAnomaly(() => true) : undefined;
            this.rooms.set(level, { solved: false, anomaly });
        }
    }
    needsDecision(level) {
        return this.rooms.get(level)?.solved === false;
    }
    prepareRoom(level, available) {
        const room = this.rooms.get(level);
        if (!room || room.solved)
            return undefined;
        if (room.anomaly && !available(room.anomaly.object))
            room.anomaly = chooseAnomaly(available);
        return room.anomaly;
    }
    /** Pure lookup. Only the world can commit a choice, before it prepares the neighbour. */
    choose(source, door) {
        if (this.penalty)
            return { source, door, target: 0n, outcome: "restart" };
        const room = this.rooms.get(source);
        if (room && !room.solved) {
            const back = door === this.entrance;
            if (back !== (room.anomaly !== undefined)) {
                const target = source < 0n ? ANOMALIES.leftPenalty : ANOMALIES.rightPenalty;
                return { source, door, target, outcome: "mistake" };
            }
            if (back)
                return { source, door, target: this.previous, outcome: "correct" };
        }
        let target = neighbourLevel(source, door);
        const outward = door === 0 ? source <= 0n : source >= 0n;
        if (outward) {
            while (this.rooms.get(target)?.solved)
                target = neighbourLevel(target, door);
        }
        return { source, door, target, outcome: room && !room.solved ? "correct" : "transit" };
    }
    enter(choice) {
        if (choice.outcome === "restart") {
            this.startAttempt();
            return;
        }
        if (choice.outcome === "correct")
            this.rooms.get(choice.source).solved = true;
        this.penalty = choice.outcome === "mistake";
        if (this.penalty)
            this.rooms.clear(); // A new draw happens only when crossing back home.
        this.previous = choice.source;
        this.entrance = 1 - choice.door;
    }
}
