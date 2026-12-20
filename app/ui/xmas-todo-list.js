import { Color, Vector2 } from "@glooper/framework";
import { XMAS_CONFIG as C, XMAS_QUESTS } from "../gameplay/xmas-memory-config.js";
import { XmasMemoryPhase } from "../gameplay/xmas-memory-game-state.js";
import { HUD_CONFIG } from "./render-hud-config.js";
// Coordinates on the original 1024 x 1536 sheet, measured at the checkbox centres.
const rows = [432, 532, 631, 730, 832, 933, 1034, 1134, 1233];
const ink = new Color(.22, .095, .055);
const red = new Color(.72, .045, .045);
const hintTitle = "Pssst... watch for anomalies!";
const hintBurgundy = new Color(.45, .035, .085);
const hintLine = [
    ["See one? ", hintBurgundy], ["Go back.", red], [" Otherwise, ", hintBurgundy], ["go forward!", new Color(.025, .32, .105)],
];
const endingNote = ["TIME FOR HOT COCOA", "AND A WELL-EARNED REST!"];
const giftInk = [red, new Color(.42, .11, .52), new Color(.045, .24, .58), new Color(.04, .36, .15)];
const paper = Color.white;
const merry = new Color(1, .2, .19);
const christmas = new Color(.22, 1, .47);
const giftGlow = [merry, new Color(.83, .4, 1), new Color(.25, .6, 1), christmas];
const shadow = new Color(0, 0, 0, .92);
// SpriteBatch uses premultiplied alpha, including when fading opaque paper.
function fade(color, opacity) {
    return opacity === 1 ? color : new Color(color.r * opacity, color.g * opacity, color.b * opacity, opacity);
}
export class XmasTodoList {
    texture;
    font;
    position = new Vector2(0, 0);
    hintScale = new Vector2(1, 1);
    stroke = new Vector2(0, 0);
    strokeCenter = new Vector2(.5, .5);
    origin = Vector2.zero;
    widths = new Map();
    delivered = XMAS_QUESTS.map(q => q.name + " GIFT DELIVERED!");
    opacity = 0;
    constructor(texture, font) {
        this.texture = texture;
        this.font = font;
    }
    width(label) {
        let width = this.widths.get(label);
        if (width === undefined) {
            width = this.font.measureString(label).x;
            this.widths.set(label, width);
        }
        return width;
    }
    drawGreeting(batch, viewport, time, deliveryIndex) {
        const duration = deliveryIndex === undefined ? C.celebrationSeconds : C.feedbackSeconds;
        const intro = Math.min(1, time / .55);
        const outro = Math.min(1, Math.max(0, duration - time) / .7);
        const alpha = intro * outro;
        const rise = (1 - intro) ** 3;
        const pulse = 1 - .18 * rise + .018 * Math.sin(time * 3);
        const gap = this.font.lineSpacing * .47;
        const first = this.width("MERRY");
        const width = first + gap + this.width("CHRISTMAS!");
        const titleSize = .8 * pulse * Math.min(viewport.width * .82 / width, viewport.height * .18 / this.font.lineSpacing);
        const size = deliveryIndex === undefined ? titleSize : titleSize * .5;
        const line = this.font.lineSpacing * size;
        const x = viewport.x + viewport.width * .5;
        const y = viewport.y + viewport.height * .5 + line * (.32 * rise + .05 * Math.sin(time * 2.4) - .18 * (1 - outro));
        const outline = fade(shadow, alpha);
        if (deliveryIndex !== undefined) {
            const label = this.delivered[deliveryIndex];
            const tint = giftGlow[XMAS_QUESTS[deliveryIndex].colorIndex];
            this.greetingWord(batch, label, x - this.width(label) * size * .5, y - line * .5, size, fade(tint, alpha), outline);
            return;
        }
        const left = x - width * .5 * size;
        this.greetingWord(batch, "MERRY", left, y - line * .5, size, fade(merry, alpha), outline);
        this.greetingWord(batch, "CHRISTMAS!", left + (first + gap) * size, y - line * .5, size, fade(christmas, alpha), outline);
        const caption = "ALL GIFTS FOUND";
        const small = size * .39;
        this.greetingWord(batch, caption, x - this.width(caption) * small * .5, y + line * .55, small, fade(paper, alpha), outline);
    }
    greetingWord(batch, label, x, y, size, tint, outline) {
        const edge = Math.max(1, size * this.font.lineSpacing * .023);
        for (let i = 0; i < 4; i++) {
            this.position.x = x + (i % 2 ? edge : -edge);
            this.position.y = y + (i < 2 ? -edge : edge * 1.8);
            batch.drawString(this.font, label, this.position, outline, 0, this.origin, size);
        }
        this.position.x = x;
        this.position.y = y;
        batch.drawString(this.font, label, this.position, tint, 0, this.origin, size);
    }
    draw(batch, viewport, memory, visible, seconds) {
        const delta = Math.min(.1, Math.max(0, seconds)) / .3;
        this.opacity = visible ? Math.min(1, this.opacity + delta) : Math.max(0, this.opacity - delta);
        if (this.opacity === 0) {
            // Delivery feedback remains visible without opening the sheet.
            if (memory.phase === XmasMemoryPhase.Celebrating) {
                this.drawGreeting(batch, viewport, memory.celebrationTime);
            }
            else if (memory.showingDelivery) {
                this.drawGreeting(batch, viewport, memory.deliveryElapsed, memory.questIndex - 1);
            }
            return;
        }
        const alpha = this.opacity * this.opacity * (3 - 2 * this.opacity);
        const scale = Math.min(Math.max(1, viewport.height - 2 * (HUD_CONFIG.bottomMargin + 24)) / 1536, viewport.width * .94 / 1024);
        const left = Math.round(viewport.x + (viewport.width - 1024 * scale) / 2);
        const top = Math.round(viewport.y + (viewport.height - 1536 * scale) / 2);
        this.position.x = left;
        this.position.y = top;
        batch.draw(this.texture, this.position, fade(paper, alpha), scale);
        if (memory.completed || memory.phase === XmasMemoryPhase.Celebrating) {
            const offset = this.width("MERRY") + this.font.lineSpacing * .47;
            const titleWidth = offset + this.width("CHRISTMAS!");
            const titleSize = scale * Math.min(70 / this.font.lineSpacing, 746 / titleWidth);
            this.position.x = Math.round(left + 551 * scale - titleWidth * titleSize / 2);
            this.position.y = Math.round(top + rows[3] * scale - this.font.lineSpacing * titleSize / 2);
            batch.drawString(this.font, "MERRY", this.position, fade(merry, alpha), 0, this.origin, titleSize);
            this.position.x += offset * titleSize;
            batch.drawString(this.font, "CHRISTMAS!", this.position, fade(christmas, alpha), 0, this.origin, titleSize);
            for (let i = 0; i < endingNote.length; i++) {
                const label = endingNote[i];
                const size = scale * Math.min(54 / this.font.lineSpacing, 746 / this.width(label));
                this.position.x = Math.round(left + 551 * scale - this.width(label) * size / 2);
                this.position.y = Math.round(top + rows[i + 4] * scale - this.font.lineSpacing * size / 2);
                batch.drawString(this.font, label, this.position, fade(ink, alpha), 0, this.origin, size);
            }
            return;
        }
        const quest = memory.displayedQuest;
        const brown = fade(ink, alpha), cross = fade(red, alpha), highlight = fade(giftInk[quest.colorIndex], alpha);
        if (memory.showingDelivery) {
            const heading = this.delivered[memory.questIndex - 1];
            const width = this.width(heading);
            const headingScale = scale * Math.min(40 / this.font.lineSpacing, 880 / width);
            this.position.x = Math.round(left + 512 * scale - width * headingScale / 2);
            this.position.y = Math.round(top + 378 * scale - this.font.lineSpacing * headingScale / 2);
            batch.drawString(this.font, heading, this.position, highlight, 0, this.origin, headingScale);
        }
        for (let i = 0; i < quest.checklist.length; i++) {
            const [step, label] = quest.checklist[i];
            const y = top + rows[i] * scale;
            const twoLines = label.includes("\n");
            const textScale = scale * Math.min((twoLines ? 39 : 54) / this.font.lineSpacing, 746 / this.width(label));
            this.position.x = Math.round(left + 178 * scale);
            this.position.y = Math.round(y - (twoLines ? 12 * scale : 0) - this.font.lineSpacing * textScale * (twoLines ? 1 : .5));
            batch.drawString(this.font, label, this.position, step === "target" ? highlight : brown, 0, this.origin, textScale);
            if (!memory.isChecked(step))
                continue;
            // Uneven pen strokes, using the font atlas so the marks stay in the text batch.
            this.position.x = left + 125 * scale;
            this.position.y = y;
            this.stroke.x = 53 * scale;
            this.stroke.y = 8 * scale;
            batch.draw(this.font.texture, this.position, HUD_CONFIG.white, cross, .83 - (i % 3) * .04, this.strokeCenter, this.stroke);
            this.position.x += scale;
            this.position.y -= 2 * scale;
            this.stroke.x = 61 * scale;
            this.stroke.y = 7 * scale;
            batch.draw(this.font.texture, this.position, HUD_CONFIG.white, cross, -.85 + (i % 2) * .08, this.strokeCenter, this.stroke);
        }
        // Fit the longer second line horizontally without shrinking the letters vertically.
        this.hintScale.x = 746 * scale / this.width(hintTitle);
        this.hintScale.y = 54 * scale / this.font.lineSpacing;
        this.position.x = left + 178 * scale;
        this.position.y = top + (rows[7] - 27) * scale;
        batch.drawString(this.font, hintTitle, this.position, fade(hintBurgundy, alpha), 0, this.origin, this.hintScale);
        let lineWidth = 0;
        for (const [text] of hintLine)
            lineWidth += this.width(text);
        this.hintScale.x = 746 * scale / lineWidth;
        this.hintScale.y = 46 * scale / this.font.lineSpacing;
        this.position.y = top + (rows[8] - 23) * scale;
        for (const [text, color] of hintLine) {
            batch.drawString(this.font, text, this.position, fade(color, alpha), 0, this.origin, this.hintScale);
            this.position.x += this.width(text) * this.hintScale.x;
        }
    }
}
