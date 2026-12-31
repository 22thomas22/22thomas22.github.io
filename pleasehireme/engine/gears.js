// ============================================================
// GEARS
// A chain of meshing gears down each side margin. Scrolling turns them
// (each gear at the right ratio for its tooth count, so the teeth stay
// meshed) and slides them up a little slower than the page, like riding
// down a mineshaft. The chain takes the color of the section you're in.
//
// Meshing math: for gear B touching gear A at angle phi (A -> B),
//   angleB = -angleA * (nA / nB) + phi * (1 + nA / nB) + 180 + pitchB / 2
// which puts a tooth of A into a gap of B at the contact point.
// ============================================================

const MODULE = 2.6;       // px of radius per tooth (r = MODULE * teeth / 2)
const PARALLAX = 0.35;    // margins move at 35% of page speed
const TURN = 0.12;        // degrees of rotation per px scrolled
const MIN_MARGIN = 120;   // narrower than this: no gears

const NS = "http://www.w3.org/2000/svg";

function rng(seed) {
    // small deterministic PRNG so the chain looks the same on every visit
    return () => {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function gearPath(n) {
    const r = MODULE * n / 2, tip = r + MODULE, root = r - 1.25 * MODULE;
    const p = 2 * Math.PI / n;
    const pt = (rad, a) => `${(rad * Math.cos(a)).toFixed(2)} ${(rad * Math.sin(a)).toFixed(2)}`;
    let d = "";
    for (let k = 0; k < n; k++) {
        const t = k * p;
        d += (k ? "L" : "M") + pt(root, t - 0.32 * p) + "L" + pt(tip, t - 0.17 * p) + "L" + pt(tip, t + 0.17 * p) + "L" + pt(root, t + 0.32 * p);
    }
    d += "Z";
    const circle = rad => `M${rad} 0A${rad} ${rad} 0 1 0 ${-rad} 0A${rad} ${rad} 0 1 0 ${rad} 0Z`;
    const hub = Math.max(2.5, r * 0.16);
    d += circle(hub);
    if (r > 20) {
        const rim = r * 0.66;
        d += circle(rim);
        const spokes = r > 34 ? 6 : 4;
        for (let s = 0; s < spokes; s++) {
            const a = s * 2 * Math.PI / spokes;
            d += "M" + pt(hub, a) + "L" + pt(rim, a);
        }
    }
    return d;
}

function buildChain(width, height, seed) {
    const rand = rng(seed);
    const teeth = () => 9 + Math.floor(rand() * 18);
    const gears = [];
    let n = teeth(), r = MODULE * n / 2;
    gears.push({ x: width * (0.35 + rand() * 0.3), y: -r * 0.4, n, r, s: 1, c: 0 });

    while (gears[gears.length - 1].y < height + 60) {
        const a = gears[gears.length - 1];
        let placed = null;
        for (let tries = 0; tries < 24 && !placed; tries++) {
            const nb = teeth(), rb = MODULE * nb / 2, dist = a.r + rb;
            // aim downward, up to ~60deg either side
            const phi = 90 + (rand() * 2 - 1) * 60;
            const rad = phi * Math.PI / 180;
            const x = a.x + dist * Math.cos(rad), y = a.y + dist * Math.sin(rad);
            if (x - rb < 4 || x + rb > width - 4) continue;
            const clash = gears.slice(0, -1).some(g => Math.hypot(g.x - x, g.y - y) < g.r + rb + 5);
            if (clash) continue;
            const ratio = a.n / nb;
            placed = {
                x, y, n: nb, r: rb,
                s: -a.s * ratio,
                c: -a.c * ratio + phi * (1 + ratio) + 180 + (360 / nb) / 2,
            };
        }
        if (!placed) break; // boxed in: stop the chain here
        gears.push(placed);
    }
    return gears;
}

export function startGears() {
    const sides = [...document.querySelectorAll(".margin-art")];
    if (!sides.length) return { setColor() {} };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let layers = [];

    function build() {
        layers = [];
        for (const [i, side] of sides.entries()) {
            side.innerHTML = "";
            const w = side.clientWidth;
            if (w < MIN_MARGIN) continue;
            const scrollable = Math.max(0, document.documentElement.scrollHeight - innerHeight);
            const H = innerHeight + scrollable * PARALLAX + 80;
            const svgEl = document.createElementNS(NS, "svg");
            svgEl.setAttribute("width", w);
            svgEl.setAttribute("height", H);
            const gears = buildChain(w, H, i ? 7331 : 1337);
            const rots = gears.map(g => {
                const outer = document.createElementNS(NS, "g");
                outer.setAttribute("transform", `translate(${g.x.toFixed(1)} ${g.y.toFixed(1)})`);
                const rot = document.createElementNS(NS, "g");
                const path = document.createElementNS(NS, "path");
                path.setAttribute("d", gearPath(g.n));
                rot.append(path);
                outer.append(rot);
                svgEl.append(outer);
                return { rot, g };
            });
            side.append(svgEl);
            // the two sides turn opposite ways
            layers.push({ svgEl, rots, dir: i ? -1 : 1 });
        }
        update();
    }

    function update() {
        const y = scrollY;
        for (const L of layers) {
            L.svgEl.style.transform = still ? "" : `translateY(${(-y * PARALLAX).toFixed(1)}px)`;
            const a0 = still ? 0 : y * TURN * L.dir;
            for (const { rot, g } of L.rots) rot.setAttribute("transform", `rotate(${(g.s * a0 + g.c).toFixed(2)})`);
        }
    }

    let raf = 0;
    addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }, { passive: true });

    // rebuild when the window or the page height changes (dropdowns opening)
    let t = 0;
    const rebuild = () => { clearTimeout(t); t = setTimeout(build, 200); };
    addEventListener("resize", rebuild);
    new ResizeObserver(rebuild).observe(document.body);

    build();

    return {
        setColor(c) {
            for (const s of sides) {
                if (c) s.style.setProperty("--gear-c", c);
                else s.style.removeProperty("--gear-c");
            }
        },
    };
}
