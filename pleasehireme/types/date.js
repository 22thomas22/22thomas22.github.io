// DATE, START, END
// Accepts "8/21/24", "8/21/2024", "2024-08-21", "Aug 2024", "PRESENT", "FUTURE".
import { h } from "../engine/dom.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// -> { date: Date|null, kind: "date" | "present" | "future" | "unknown", text }
export function parseDate(raw) {
    const s = String(raw ?? "").trim();
    const up = s.toUpperCase();
    if (up === "PRESENT") return { date: new Date(), kind: "present", text: s };
    if (up === "FUTURE") return { date: null, kind: "future", text: s };

    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    if (m) {
        let y = Number(m[3]);
        if (m[3].length === 2) y += y < 70 ? 2000 : 1900;
        return { date: new Date(y, Number(m[1]) - 1, Number(m[2])), kind: "date", text: s };
    }
    m = s.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
    if (m) return { date: new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3] ?? 1)), kind: "date", text: s };

    const d = new Date(s);
    if (s && !isNaN(d)) return { date: d, kind: "date", text: s };
    return { date: null, kind: "unknown", text: s };
}

export function formatDate(raw, { short = false } = {}) {
    const p = parseDate(raw);
    if (p.kind === "present") return "Present";
    if (p.kind === "future") return "Ongoing";
    if (!p.date) return p.text;
    const mon = MONTHS[p.date.getMonth()];
    return short ? `${mon} ${p.date.getFullYear()}` : `${mon} ${p.date.getDate()}, ${p.date.getFullYear()}`;
}

export function formatRange(start, end, opts = { short: true }) {
    if (!start) return "";
    if (!end) return formatDate(start, opts);
    return `${formatDate(start, opts)} – ${formatDate(end, opts)}`;
}

function render(value) {
    const p = parseDate(value);
    return h("time", { class: "t-date", datetime: p.date ? p.date.toISOString().slice(0, 10) : null }, formatDate(value));
}

export default {
    name: "DATE",
    aliases: ["START", "END"],
    render,
    text: v => formatDate(v),
};
