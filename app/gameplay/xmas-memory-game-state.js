import { XMAS_CONFIG as C, XMAS_QUESTS } from "./xmas-memory-config.js";
import { XmasAnomalyRoute } from "./xmas-anomaly-route.js";
export var XmasMemoryPhase;
(function (XmasMemoryPhase) {
    XmasMemoryPhase[XmasMemoryPhase["Collecting"] = 0] = "Collecting";
    XmasMemoryPhase[XmasMemoryPhase["Returning"] = 1] = "Returning";
    XmasMemoryPhase[XmasMemoryPhase["Celebrating"] = 2] = "Celebrating";
    XmasMemoryPhase[XmasMemoryPhase["Completed"] = 3] = "Completed";
})(XmasMemoryPhase || (XmasMemoryPhase = {}));
/** One owner per game run. No GPU/physics resources or block lifetime dependency. */
export class XmasMemoryGameState {
    route = new XmasAnomalyRoute();
    phase = XmasMemoryPhase.Collecting;
    questIndex = 0;
    deliveredMask = 0;
    celebrationTime = 0;
    conditionIndex = 0;
    feedbackTime = 0;
    checked = new Set();
    // Keep the finished sheet on screen while the next quest is already playable.
    get showingDelivery() { return this.feedbackTime > 0; }
    get deliveryElapsed() { return C.feedbackSeconds - this.feedbackTime; }
    get displayedQuest() { return this.showingDelivery || !this.quest ? XMAS_QUESTS[this.questIndex - 1] : this.quest; }
    isChecked(step) { return this.showingDelivery || !this.quest || this.checked.has(step); }
    markGiftHome(id) {
        if (this.phase === XmasMemoryPhase.Returning && id.block === this.quest.level && id.index === this.quest.giftIndex)
            this.checked.add("home");
    }
    get quest() { return XMAS_QUESTS[this.questIndex]; }
    get completed() { return this.phase === XmasMemoryPhase.Completed; }
    get homeLocked() { return !this.completed; }
    get horrorAmount() { return this.completed ? 0 : this.phase === XmasMemoryPhase.Celebrating ? 1 - this.celebrationTime / C.celebrationSeconds : 1; }
    /** An intermediate switch must still be on when the player commits to a door. */
    canLeave(level, isEnabled) {
        const quest = this.quest, step = quest?.conditions[this.conditionIndex];
        if (this.phase !== XmasMemoryPhase.Collecting || !quest || level === quest.level || step?.level !== level)
            return true;
        return step.switches.every(([action, value]) => isEnabled(action) === value);
    }
    enterRoom(choice) {
        this.route.enter(choice);
        if (choice.outcome === "mistake" || choice.outcome === "restart") {
            this.conditionIndex = 0;
            this.feedbackTime = 0;
            this.checked.clear();
            return;
        }
        const quest = this.quest;
        if (choice.outcome === "correct" && quest.conditions[this.conditionIndex]?.level === choice.source) {
            this.conditionIndex++;
            this.checked.add("ceiling");
        }
        if (choice.target === quest.level)
            this.checked.add("target");
    }
    observe(level, isEnabled, playing) {
        if (!playing || this.phase !== XmasMemoryPhase.Collecting)
            return;
        const q = this.quest;
        if (q === undefined)
            return;
        const step = q.conditions[this.conditionIndex];
        if (level !== q.level || step === undefined || step.level !== level)
            return;
        let ready = true;
        for (let i = 0; i < step.switches.length; i += 1) {
            const [action, required] = step.switches[i], key = i === 0 ? "switchOne" : "switchTwo";
            if (isEnabled(action) === required)
                this.checked.add(key);
            else {
                this.checked.delete(key);
                ready = false;
            }
        }
        if (!ready)
            return;
        this.conditionIndex += 1;
        if (this.conditionIndex === q.conditions.length)
            this.phase = XmasMemoryPhase.Returning;
    }
    questFor(id) {
        for (let i = 0; i < XMAS_QUESTS.length; i += 1) {
            const q = XMAS_QUESTS[i];
            if (q.level === id.block && q.giftIndex === id.index)
                return i;
        }
        return -1;
    }
    canPick(id) { const q = this.questFor(id); return q < 0 || this.isDelivered(q) || (q === this.questIndex && this.phase === XmasMemoryPhase.Returning); }
    isDelivered(index) { return (this.deliveredMask & (1 << XMAS_QUESTS[index].colorIndex)) !== 0; }
    deliver(id) {
        if (this.phase !== XmasMemoryPhase.Returning || this.questFor(id) !== this.questIndex)
            return false;
        this.feedbackTime = C.feedbackSeconds;
        this.checked.clear();
        this.deliveredMask |= 1 << this.quest.colorIndex;
        this.questIndex += 1;
        this.conditionIndex = 0;
        this.phase = this.questIndex === XMAS_QUESTS.length ? XmasMemoryPhase.Celebrating : XmasMemoryPhase.Collecting;
        if (this.phase === XmasMemoryPhase.Collecting)
            this.route.startAttempt();
        return true;
    }
    celebrationLight(index) {
        const p = Math.min(1, this.celebrationTime / C.celebrationSeconds);
        const wave = Math.sin(this.celebrationTime * C.celebrationFlickerRate + index * C.celebrationFlickerPhase);
        const pulse = wave > C.celebrationFlickerThreshold ? 1 : C.celebrationFlickerLow;
        const settle = Math.max(0, (p - C.celebrationSettleStart) / (1 - C.celebrationSettleStart));
        return p * (pulse + (1 - pulse) * settle);
    }
    update(seconds, running) {
        if (!running || !Number.isFinite(seconds) || seconds <= 0)
            return;
        if (this.feedbackTime > 0)
            this.feedbackTime = Math.max(0, this.feedbackTime - Math.min(seconds, C.maximumDelta));
        if (this.phase !== XmasMemoryPhase.Celebrating)
            return;
        this.celebrationTime = Math.min(C.celebrationSeconds, this.celebrationTime + Math.min(seconds, C.maximumDelta));
        if (this.celebrationTime === C.celebrationSeconds)
            this.phase = XmasMemoryPhase.Completed;
    }
}
