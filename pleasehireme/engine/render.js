// ============================================================
// RENDER
// Walks the tree and builds the page: every object becomes a dropdown with a
// colored rail on its left, every UNIT becomes a box, every leaf becomes a
// "key: value" row drawn by its type.
// ============================================================

import { h } from "./dom.js";
import { getType } from "../types/index.js";
import { formatRange } from "../types/date.js";
import { makeCtx, richBlock } from "./text.js";
import { openModal } from "./modal.js";
import { hasContent, ancestors, datedAncestor, prettyKey, isDateRangeKey } from "./tree.js";

// node.id -> the element that represents it (used by the timeline to jump/highlight)
export const nodeEls = new Map();

let opts = { drafts: false, onHover: () => {} };

export function configureRender(o) { opts = { ...opts, ...o }; }

function colorVars(node) {
    const c = node.colors ?? node.parent?.colors;
    return c ? { "--c": c.line, "--tint": c.tint, "--ct": c.text } : null;
}

function visible(node) {
    if (node.hidden) return false;
    return opts.drafts || hasContent(node);
}

// What a group or unit shows as its heading
export function nodeTitle(node) {
    if (isDateRangeKey(node) && node.start) return formatRange(node.start, node.end);
    return node.label;
}

function isDateField(node) {
    return !node.children && (node.type === "START" || node.type === "END") && node.parent?.start;
}

// ------------------------------------------------------------

export function renderSection(filter) {
    const sec = h("section", { class: "filter-section", id: "f-" + filter.id, dataset: { filter: filter.id }, style: colorVars(filter) });
    sec.append(renderGroup(filter, {}));
    return sec;
}

function renderChild(node, o) {
    if (!visible(node) || isDateField(node)) return null;
    if (!node.children) return renderField(node, o);
    if (node.key === "DESCRIPTION") return renderDescription(node, o);
    if (node.unit) return renderUnit(node, o);
    return renderGroup(node, o);
}

function renderChildren(node, o, { skipName = false } = {}) {
    const kids = node.children.filter(c => !(skipName && !c.children && c.key.toLowerCase() === "name"));
    // simple fields first, then nested things, like the sketch
    const leaves = kids.filter(c => !c.children).map(c => renderChild(c, o));
    const nested = kids.filter(c => c.children).map(c => renderChild(c, o));
    return [...leaves, ...nested].filter(Boolean);
}

function rail(node) {
    const r = h("div", { class: "rail", title: "Collapse / expand" });
    r.addEventListener("mouseenter", () => opts.onHover(node));
    r.addEventListener("mouseleave", () => opts.onHover(null));
    r.addEventListener("click", () => {
        const d = r.parentElement.querySelector(":scope > details");
        if (d) d.open = !d.open;
    });
    return r;
}

function renderGroup(node, o) {
    const depth = node.depth;
    const title = nodeTitle(node);
    const dated = node.start && !isDateRangeKey(node) ? h("span", { class: "range" }, formatRange(node.start, node.end)) : null;
    const tag = depth === 0 ? "h2" : depth === 1 ? "h3" : "span";

    const summary = h("summary", { class: "group-summary d" + Math.min(depth, 3) },
        h(tag, { class: "group-title" }, title), dated);
    summary.addEventListener("mouseenter", () => opts.onHover(node));
    summary.addEventListener("mouseleave", () => opts.onHover(null));

    const body = h("div", { class: "group-body" }, renderChildren(node, o));
    if (!body.childElementCount) body.append(h("p", { class: "empty" }, "Nothing here yet."));

    const det = h("details", { open: true }, summary, body);
    const wrap = h("div", { class: "node group", dataset: { node: node.id }, style: colorVars(node) }, rail(node), det);
    if (!o.inModal) nodeEls.set(node.id, wrap);
    return wrap;
}

function findField(node, name) {
    return node.children?.find(c => !c.children && c.key.toLowerCase() === name);
}

function renderUnit(node, o) {
    const grade = node.children.find(c => !c.children && c.type === "GRADE");
    const symbol = findField(node, "symbol");
    const own = node.start ? h("span", { class: "range" }, formatRange(node.start, node.end)) : null;

    const summary = h("summary", { class: "unit-summary" },
        h("span", { class: "unit-title" }, nodeTitle(node)),
        symbol && symbol.value !== "" ? h("span", { class: "symbol" }, String(symbol.value)) : null,
        own,
        grade && grade.value !== "" ? getType("GRADE").render(grade.value) : null);
    summary.addEventListener("mouseenter", () => opts.onHover(node));
    summary.addEventListener("mouseleave", () => opts.onHover(null));

    const body = h("div", { class: "unit-body" }, renderChildren(node, o, { skipName: true }));
    if (!o.inModal) {
        body.title = "Click for the detailed view";
        body.addEventListener("click", e => {
            // links, terms and maps inside the box keep working normally
            if (e.target.closest("a, button, summary, .t-location, iframe")) return;
            openDetail(node);
        });
    }

    const det = h("details", { class: "unit", open: o.expandAll || null }, summary, body);
    const wrap = h("div", { class: "node unit-wrap", dataset: { node: node.id }, style: colorVars(node) }, det);
    if (!o.inModal) nodeEls.set(node.id, wrap);
    return wrap;
}

function renderDescription(node, o) {
    const main = findField(node, "main");
    const content = main && main.value !== ""
        ? richBlock(String(main.value), node)
        : h("p", { class: "empty" }, "No description yet.");
    return h("details", { class: "desc", open: true }, h("summary", {}, "Description"), content);
}

function renderField(node, o) {
    const host = h("div", { class: "popouts" });
    const type = getType(node.type);
    const empty = node.value === "" || node.value === null || node.value === undefined;
    const value = empty ? h("span", { class: "empty" }, "—") : type.render(node.value, makeCtx(node, host));
    let label = prettyKey(node.key);
    if (node.key.toLowerCase() === "name" && node.parent?.alias) label = prettyKey(node.parent.alias) + " name";
    return h("div", { class: "field" + (empty ? " is-empty" : "") },
        h("span", { class: "k" }, label),
        h("div", { class: "v" }, value, host));
}

// ------------------------------------------------------------
// detailed view: the unit plus everything it inherits from above
// ------------------------------------------------------------

export function openDetail(node) {
    const rows = [];
    for (const a of ancestors(node)) {
        const term = a.depth === 0 ? "Filter" : prettyKey(a.alias ?? (isDateRangeKey(a) ? "dates" : "in"));
        rows.push([term, nodeTitle(a)]);
    }
    const dated = datedAncestor(node);
    if (dated && dated !== node && !isDateRangeKey(dated)) rows.push(["Dates", formatRange(dated.start, dated.end)]);

    const content = h("div", { class: "detail", style: colorVars(node) },
        h("h3", {}, nodeTitle(node)),
        h("dl", { class: "context" }, rows.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
        h("div", { class: "unit-body" }, renderChildren(node, { inModal: true, expandAll: true })));
    openModal(content);
}
