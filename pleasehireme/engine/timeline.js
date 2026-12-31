// ============================================================
// TIMELINE
// Every dated node under the turned-on filters becomes a bar. Bars are packed
// into rows greedily (sorted by start, each goes in the first row that is free),
// so rows are only added when things actually overlap.
// A dated node whose children are UNITs is a bundle: hovering it lists them.
// ============================================================

import { h } from "./dom.js";
import { parseDate, formatRange } from "../types/date.js";
import { getType } from "../types/index.js";
import { ancestors } from "./tree.js";
import { nodeTitle } from "./render.js";

const NS = "http://www.w3.org/2000/svg";
const DAY = 864e5;

function svg(tag, attrs = {}) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
}

function isUnder(node, maybeAncestor) {
    for (let n = node.parent; n; n = n.parent) if (n === maybeAncestor) return true;
    return false;
}

export function createTimeline(container, { onJump }) {
    const tip = h("div", { class: "tl-tip", role: "tooltip" });
    document.body.append(tip);

    let items = [];
    let big = false;
    let svgEl = null;
    const rects = new Map(); // node.id -> rect

    function toItem(node) {
        const s = parseDate(node.start);
        if (!s.date) return null;
        const e = node.end ? parseDate(node.end) : null;
        const today = new Date();
        let end = e?.date ?? null;
        let open = false;
        if (e && (e.kind === "present" || e.kind === "future")) { end = today; open = true; }
        if (!end) end = new Date(s.date.getTime() + 14 * DAY); // single date: a short tick
        return { node, start: s.date, end, open, bundle: (node.children || []).filter(c => c.unit) };
    }

    function update(nodes) {
        items = nodes.map(toItem).filter(Boolean);
        draw();
    }

    function draw() {
        container.innerHTML = "";
        rects.clear();
        const W = Math.max(container.clientWidth, 320);
        if (!items.length) {
            container.append(h("p", { class: "tl-empty" }, "Nothing dated under the filters that are on."));
            return;
        }

        const pad = 12;
        const rowH = big ? 26 : 16;
        const gap = 4;
        const axisH = 22;

        let min = Math.min(...items.map(i => i.start));
        let max = Math.max(...items.map(i => i.end));
        min -= 45 * DAY; max += 45 * DAY;
        const x = d => pad + (d - min) / (max - min) * (W - 2 * pad);

        // greedy row packing
        const rowsEnd = [];
        const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
        for (const it of sorted) {
            let r = rowsEnd.findIndex(endX => endX + gap <= x(it.start));
            if (r === -1) { r = rowsEnd.length; rowsEnd.push(0); }
            rowsEnd[r] = Math.max(x(it.end), x(it.start) + 6);
            it.row = r;
        }
        const H = rowsEnd.length * (rowH + gap) + axisH + 6;

        svgEl = svg("svg", { width: W, height: H, class: "tl-svg", role: "img", "aria-label": "Timeline" });

        // year ticks (and month ticks when the span is short)
        const y0 = new Date(min).getFullYear(), y1 = new Date(max).getFullYear();
        const spanYears = (max - min) / (365 * DAY);
        for (let y = y0; y <= y1 + 1; y++) {
            for (let m = 0; m < 12; m++) {
                const d = new Date(y, m, 1).getTime();
                if (d < min || d > max) continue;
                const X = x(d);
                if (m === 0) {
                    svgEl.append(svg("line", { x1: X, x2: X, y1: 0, y2: H - axisH + 4, class: "tl-year" }));
                    const t = svg("text", { x: X + 3, y: H - 6, class: "tl-label" });
                    t.textContent = y;
                    svgEl.append(t);
                } else if (spanYears < 8) {
                    svgEl.append(svg("line", { x1: X, x2: X, y1: H - axisH, y2: H - axisH + 4, class: "tl-month" }));
                }
            }
        }

        // today
        const tx = x(Date.now());
        if (tx > pad && tx < W - pad) {
            svgEl.append(svg("line", { x1: tx, x2: tx, y1: 0, y2: H - axisH + 4, class: "tl-today" }));
            const t = svg("text", { x: tx - 3, y: H - 6, class: "tl-today-label", "text-anchor": "end" });
            t.textContent = "today";
            svgEl.append(t);
        }

        for (const it of items) {
            const c = it.node.colors ?? it.node.parent?.colors;
            const X = x(it.start), Wd = Math.max(x(it.end) - X, 6), Y = 3 + it.row * (rowH + gap);
            const g = svg("g", { class: "tl-item", tabindex: 0, "data-node": it.node.id });
            const rect = svg("rect", {
                x: X, y: Y, width: Wd, height: rowH, rx: 3,
                fill: c?.fill ?? "#ddd", stroke: c?.line ?? "#999",
            });
            g.append(rect);
            if (it.open) {
                // fading right edge for "Present" / "Ongoing"
                g.append(svg("path", { d: `M${X + Wd} ${Y} l6 ${rowH / 2} l-6 ${rowH / 2} z`, fill: c?.line ?? "#999" }));
            }
            const label = nodeTitle(it.node);
            const fits = label.length * (big ? 7 : 6) + 8 < Wd;
            if (fits) {
                const t = svg("text", { x: X + 4, y: Y + rowH / 2 + (big ? 4.5 : 3.8), class: "tl-bar-label", fill: c?.barText ?? "#eee" });
                t.textContent = label;
                g.append(t);
            }
            g.addEventListener("mouseenter", e => { showTip(it, e); setHighlight(it.node, true); });
            g.addEventListener("mousemove", moveTip);
            g.addEventListener("mouseleave", () => { hideTip(); setHighlight(null, true); });
            g.addEventListener("click", () => { hideTip(); onJump(it.node); });
            g.addEventListener("keydown", e => { if (e.key === "Enter") onJump(it.node); });
            svgEl.append(g);
            rects.set(it.node.id, g);
        }
        container.append(svgEl);
    }

    // ---- tooltip ----
    function showTip(it, e) {
        const path = ancestors(it.node).map(a => nodeTitle(a)).join(" › ");
        const title = nodeTitle(it.node);
        const range = formatRange(it.node.start, it.node.end);
        tip.innerHTML = "";
        tip.append(h("div", { class: "tl-tip-path" }, path), h("div", { class: "tl-tip-title" }, title));
        if (range !== title) tip.append(h("div", { class: "tl-tip-range" }, range));
        if (it.bundle.length) {
            tip.append(h("ul", { class: "tl-tip-list" }, it.bundle.map(u => {
                const grade = u.children?.find(c => c.type === "GRADE" && c.value !== "");
                return h("li", {}, nodeTitle(u), grade ? getType("GRADE").render(grade.value) : null);
            })));
        }
        tip.classList.add("show");
        moveTip(e);
    }
    function moveTip(e) {
        const r = tip.getBoundingClientRect();
        let left = e.clientX + 14, top = e.clientY + 16;
        if (left + r.width > innerWidth - 8) left = e.clientX - r.width - 14;
        if (top + r.height > innerHeight - 8) top = e.clientY - r.height - 12;
        tip.style.left = left + "px";
        tip.style.top = top + "px";
    }
    function hideTip() { tip.classList.remove("show"); }

    // ---- highlight: from the tree (hovering a rail) or from the timeline itself ----
    let onHighlight = () => {};
    function setHighlight(node, fromTimeline = false) {
        if (!svgEl) return;
        let any = false;
        for (const it of items) {
            const on = !!node && (it.node === node || isUnder(it.node, node) || isUnder(node, it.node));
            rects.get(it.node.id)?.classList.toggle("hl", on);
            any ||= on;
        }
        svgEl.classList.toggle("has-hl", any);
        if (fromTimeline) onHighlight(node);
    }

    return {
        update,
        redraw: draw,
        highlight: node => setHighlight(node),
        setBig(v) { big = v; draw(); },
        onTimelineHover(fn) { onHighlight = fn; },
    };
}
