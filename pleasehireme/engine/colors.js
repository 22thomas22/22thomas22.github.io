// ============================================================
// COLORS
// Every node gets a hue. Top-level filters take theirs from METADATA "color.main"
// (if set) or are spaced around the wheel by the golden angle, so any number of
// filters stay far apart. Each level down fans its children out around the parent's
// hue and gets a little lighter, so a child always reads as a shade of its parent.
//
// Colors are OKLCH: equal number steps look like equal steps to the eye,
// which plain HSL does not do.
// ============================================================

const GOLDEN = 137.508;

// --- hex -> OKLCH hue (just enough math to read a hue out of "#FF0000") ---
function srgbToLinear(c) {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function hexToOklch(hex) {
    const m = String(hex).replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (!m) return null;
    const [r, g, b] = m.slice(1).map(x => srgbToLinear(parseInt(x, 16)));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * mm - 0.808675799 * s;
    return { l: L, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}

// A node's palette, as CSS strings (tuned for the dark theme).
// Deeper levels get a bit softer so the top of the tree stays the loudest.
export function palette(hue, depth) {
    const d = Math.max(0, depth);
    const L = Math.max(0.74 - d * 0.035, 0.6);
    const C = Math.max(0.14 - d * 0.015, 0.06);
    const h = ((hue % 360) + 360) % 360;
    return {
        hue: h,
        line: `oklch(${L} ${C} ${h})`,                             // rails, borders, timeline strokes
        text: `oklch(${Math.min(L + 0.1, 0.86)} ${C * 0.8} ${h})`,  // colored text on dark
        tint: `oklch(0.235 ${0.028 - d * 0.003} ${h})`,             // box backgrounds
        fill: `oklch(0.4 ${C * 0.75} ${h})`,                        // timeline bars
        barText: `oklch(0.93 ${C * 0.35} ${h})`,                    // text on timeline bars
    };
}

export function assignColors(root) {
    const filters = root.children.filter(c => c.children);
    filters.forEach((f, i) => {
        const fromMeta = f.meta?.main ? hexToOklch(f.meta.main) : null;
        f.hue = fromMeta ? fromMeta.h : (25 + i * GOLDEN) % 360;
        f.colors = palette(f.hue, 0);
        colorChildren(f, 1);
    });
}

function colorChildren(node, depth) {
    const kids = (node.children || []).filter(c => c.children);
    const n = kids.length;
    // total fan narrows with depth so deep levels stay close to their parent
    const fan = Math.min(70 / depth, 12 * n);
    kids.forEach((k, i) => {
        const offset = n > 1 ? (i / (n - 1) - 0.5) * fan : 0;
        k.hue = node.hue + offset;
        k.colors = palette(k.hue, depth);
        colorChildren(k, depth + 1);
    });
    // leaves borrow their parent's colors
    for (const c of node.children || []) if (!c.children) c.colors = node.colors;
}
