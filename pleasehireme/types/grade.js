// GRADE: a rounded badge colored by the letter.
// Edit SCALE to add marks (P/F, S/U, +/- grades fall back to their letter).
import { h } from "../engine/dom.js";

export const SCALE = {
    A: { hue: 150, meaning: "A" },
    B: { hue: 185, meaning: "B" },
    C: { hue: 95, meaning: "C" },
    D: { hue: 60, meaning: "D" },
    F: { hue: 25, meaning: "F" },
    Q: { hue: null, meaning: "Dropped (Q)" },
    W: { hue: null, meaning: "Withdrew (W)" },
    P: { hue: 150, meaning: "Pass" },
    IP: { hue: 250, meaning: "In progress" },
};

function lookup(grade) {
    const g = String(grade).trim().toUpperCase();
    return SCALE[g] ?? SCALE[g.charAt(0)] ?? { hue: null, meaning: g };
}

function render(value) {
    const g = String(value).trim().toUpperCase();
    const s = lookup(g);
    const style = s.hue === null
        ? { background: "oklch(0.3 0 0)", color: "oklch(0.78 0 0)", borderColor: "oklch(0.45 0 0)" }
        : { background: `oklch(0.32 0.07 ${s.hue})`, color: `oklch(0.9 0.1 ${s.hue})`, borderColor: `oklch(0.6 0.13 ${s.hue})` };
    return h("span", { class: "t-grade", style, title: s.meaning }, g);
}

export default { name: "GRADE", render, text: v => String(v) };
