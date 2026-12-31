// ============================================================
// MAIN: load data.json -> preprocess -> tree -> colors -> page
// ============================================================

import { preprocess } from "./preprocess.js";
import { buildTree, walk, hasContent } from "./tree.js";
import { assignColors } from "./colors.js";
import { renderSection, configureRender, nodeEls } from "./render.js";
import { createTimeline } from "./timeline.js";
import { h } from "./dom.js";
import { getType } from "../types/index.js";
import { startGears } from "./gears.js";

const params = new URLSearchParams(location.search);
const DRAFTS = params.has("drafts"); // ?drafts shows empty fields so you can see what to fill in

async function start() {
    let data;
    try {
        const res = await fetch("data/data.json", { cache: "no-cache" });
        data = await res.json();
    } catch (err) {
        document.getElementById("sections").append(
            h("p", { class: "load-error" }, "Couldn't load data/data.json: " + err.message +
                ". If you opened this file directly, run a local server instead (see README)."));
        throw err;
    }

    const meta = data.METADATA ?? {};
    const root = buildTree(preprocess(data), meta);
    assignColors(root);

    renderHeader(meta, root);

    const filters = root.children.filter(f => f.children && (DRAFTS || hasContent(f)));
    const off = new Set(); // ids of filters / sub-filters turned off

    // ---- sections ----
    const sections = document.getElementById("sections");
    configureRender({ drafts: DRAFTS, onHover: n => timeline.highlight(n) });
    for (const f of filters) sections.append(renderSection(f));

    // ---- timeline ----
    const tlBox = document.getElementById("timeline");
    const timeline = createTimeline(tlBox, { onJump: jumpTo });
    timeline.onTimelineHover(n => {
        document.querySelectorAll(".tree-hl").forEach(el => el.classList.remove("tree-hl"));
        if (n) nodeEls.get(n.id)?.classList.add("tree-hl");
    });

    // ---- filter buttons ----
    const btnRow = document.getElementById("filters");
    const subRow = document.getElementById("subfilters");
    for (const f of filters) btnRow.append(filterButton(f, "filter-btn"));
    const moreBtn = h("button", { class: "more-btn", type: "button", "aria-expanded": "false" }, "More filters");
    moreBtn.addEventListener("click", () => {
        const open = subRow.hidden;
        subRow.hidden = !open;
        moreBtn.setAttribute("aria-expanded", String(open));
        measureDock();
    });
    btnRow.append(moreBtn);
    for (const f of filters) {
        const subs = f.children.filter(c => c.children && (DRAFTS || hasContent(c)));
        if (!subs.length) continue;
        subRow.append(h("div", { class: "sub-group" },
            h("span", { class: "sub-label", style: { color: f.colors.text } }, f.label),
            subs.map(s => filterButton(s, "sub-btn"))));
    }

    function filterButton(node, cls) {
        const b = h("button", {
            class: cls, type: "button", "aria-pressed": "true",
            style: { "--c": node.colors.line, "--tint": node.colors.tint, "--ct": node.colors.text },
        }, node.depth === 1 && node.parent ? node.label : node.label);
        b.addEventListener("click", () => {
            if (off.has(node.id)) off.delete(node.id); else off.add(node.id);
            b.setAttribute("aria-pressed", String(!off.has(node.id)));
            apply();
        });
        return b;
    }

    function isOff(node) {
        for (let n = node; n; n = n.parent) if (off.has(n.id)) return true;
        return false;
    }

    function apply() {
        for (const f of filters) {
            document.getElementById("f-" + f.id).hidden = off.has(f.id);
            for (const s of f.children) {
                const el = nodeEls.get(s.id);
                if (el) el.hidden = off.has(s.id);
            }
        }
        const dated = [];
        walk(root, n => { if (n.start && n.depth >= 0 && !isOff(n) && (DRAFTS || hasContent(n))) dated.push(n); });
        timeline.update(dated);
        measureDock();
    }

    function jumpTo(node) {
        // turn its filter back on if needed
        for (let n = node; n; n = n.parent) if (off.has(n.id)) {
            off.delete(n.id);
            document.querySelectorAll("#filters button, #subfilters button").forEach(b => b.setAttribute("aria-pressed", "true"));
        }
        if (dock.classList.contains("full")) setFull(false);
        apply(); // also re-measures the dock so the jump lands below it
        const el = nodeEls.get(node.id);
        if (!el) return;
        for (let p = el; p; p = p.parentElement) if (p.tagName === "DETAILS") p.open = true;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        el.classList.remove("flash");
        void el.offsetWidth; // restart the animation
        el.classList.add("flash");
    }

    // ---- dock: hide / fullscreen ----
    const dock = document.getElementById("dock");
    const hideBtn = document.getElementById("dock-hide");
    const fullBtn = document.getElementById("dock-full");
    hideBtn.addEventListener("click", () => {
        const collapsed = dock.classList.toggle("collapsed");
        hideBtn.setAttribute("aria-expanded", String(!collapsed));
        hideBtn.title = collapsed ? "Show filters and timeline" : "Hide filters and timeline";
        if (!collapsed) timeline.redraw();
        measureDock();
    });
    function setFull(on) {
        dock.classList.toggle("full", on);
        document.body.classList.toggle("modal-open", on);
        fullBtn.title = on ? "Exit full screen" : "Full-screen timeline";
        timeline.setBig(on);
    }
    fullBtn.addEventListener("click", () => setFull(!dock.classList.contains("full")));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && dock.classList.contains("full")) setFull(false); });

    function measureDock() {
        document.documentElement.style.setProperty("--dock-h", dock.offsetHeight + "px");
    }

    let raf = 0;
    new ResizeObserver(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => { timeline.redraw(); measureDock(); });
    }).observe(tlBox);

    apply();

    // ---- side gears, tinted by the section in the middle of the screen ----
    const gears = startGears();
    const inView = new Map();
    const io = new IntersectionObserver(entries => {
        for (const e of entries) inView.set(e.target, e.isIntersecting);
        const current = filters.find(f => inView.get(document.getElementById("f-" + f.id)));
        gears.setColor(current ? current.colors.line : null);
    }, { rootMargin: "-45% 0px -45% 0px" });
    for (const f of filters) io.observe(document.getElementById("f-" + f.id));
}

function renderHeader(meta, root) {
    if (meta.TITLE) {
        document.title = meta.TITLE;
        document.getElementById("site-title").textContent = meta.TITLE;
    }
    if (meta.SUBTITLE) document.getElementById("site-subtitle").textContent = meta.SUBTITLE;

    // your email and phone go in the header, so an employer never has to dig.
    // Ones under a "Contact" heading win, so a manager's number listed under
    // a job never ends up here.
    const contact = document.getElementById("site-contact");
    const underContact = n => { for (let p = n.parent; p; p = p.parent) if (/contact/i.test(p.key)) return true; return false; };
    for (const type of ["EMAIL", "PHONE"]) {
        const all = [];
        walk(root, n => { if (!n.children && n.type === type && n.value) all.push(n); });
        const found = all.find(underContact) ?? all[0];
        if (found) contact.append(getType(type).render(found.value, {}));
    }
}

start();
