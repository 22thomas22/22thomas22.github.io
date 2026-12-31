// ============================================================
// TREE
// Turns preprocess() output into plain node objects the renderer and
// timeline can walk without re-parsing key strings everywhere.
//
// node = {
//   id, key, label, type, hidden, value | children, isArray,
//   alias, flags, unit, start, end, meta, depth, parent, filter, terms
// }
// ============================================================

import { TYPES } from "../types/index.js";

// keys the preprocessor adds; never shown as data
const INTERNAL = new Set(["META", "ALIAS", "FLAGS"]);

let nextId = 0;

// "Personal Email:EMAIL" -> { key:"Personal Email", type:"EMAIL" }
// "+main:LINK"           -> { key:"main", type:"LINK", hidden:true }
// "LOCATION"             -> { key:"LOCATION", type:"LOCATION" }  (a bare reserved word types itself)
export function parseKey(raw) {
    let key = String(raw);
    let hidden = false;
    if (key.startsWith("+")) { hidden = true; key = key.slice(1); }

    let type = null;
    const m = key.match(/^(.*?):([A-Z][A-Z0-9_]*)$/);
    if (m) { key = m[1]; type = m[2]; }
    else if (TYPES[key] && key === key.toUpperCase()) { type = key; }

    return { key: key.trim(), type, hidden };
}

function isEmptyValue(v) {
    return v === "" || v === null || v === undefined;
}

export function buildTree(cleaned, rawMeta = {}) {
    nextId = 0;
    const root = makeNode({ key: "ROOT", type: null, hidden: false }, cleaned, null, -1);
    root.meta = rawMeta;
    finishLabels(root);
    return root;
}

function makeNode(parsed, value, parent, depth) {
    const node = {
        id: "n" + (nextId++),
        key: parsed.key,
        label: parsed.key,
        type: parsed.type,
        hidden: parsed.hidden,
        parent,
        depth,
        children: null,
        value: undefined,
        isArray: false,
        alias: null,
        flags: [],
        unit: false,
        start: null,
        end: null,
        meta: null,
        terms: new Map(),
        filter: null,
    };

    // filter = the top-level category this node lives under (College, Work, ...)
    node.filter = depth === 0 ? node : parent?.filter ?? null;

    if (value === null || typeof value !== "object") {
        node.value = value;
        return node;
    }

    node.isArray = Array.isArray(value);
    node.alias = value.ALIAS ?? null;
    node.flags = value.FLAGS ?? [];
    node.unit = node.flags.includes("UNIT");
    if (value.META) node.meta = value.META;
    node.children = [];

    // arrays: numeric indexes are children, any other own keys (e.g. "start:START"
    // attached by a composite key) are fields of the array node itself
    const keys = node.isArray
        ? [...Object.keys(value).filter(k => !/^\d+$/.test(k)), ...value.map((_, i) => String(i))]
        : Object.keys(value);

    for (const rawKey of keys) {
        if (INTERNAL.has(rawKey)) continue;
        const isIndex = node.isArray && /^\d+$/.test(rawKey);
        const parsed = isIndex ? { key: rawKey, type: null, hidden: false } : parseKey(rawKey);
        const child = makeNode(parsed, value[rawKey], node, depth + 1);
        child.index = isIndex ? Number(rawKey) : null;

        // dates belong to the node that holds them
        if (child.type === "START" || (child.type === "DATE" && !node.start)) node.start = child.value;
        if (child.type === "END") node.end = child.value;

        // term definitions: "+name" keys anywhere, and every non-MAIN key inside a DESCRIPTION
        const inDescription = node.key === "DESCRIPTION";
        if (child.hidden || (inDescription && child.key !== "MAIN")) {
            child.hidden = true;
            node.terms.set(child.key, child);
        }
        node.children.push(child);
    }

    return node;
}

// After build, label array elements by their "name" field (classes, etc.)
export function finishLabels(node) {
    if (!node.children) return;
    for (const c of node.children) {
        if (c.index !== null && c.children) {
            const nameChild = c.children.find(k => k.key.toLowerCase() === "name" && !isEmptyValue(k.value));
            c.label = nameChild ? String(nameChild.value) : `${c.alias ?? "item"} ${c.index + 1}`;
        }
        finishLabels(c);
    }
}

// ------------------------------------------------------------
// queries
// ------------------------------------------------------------

// Find a term ({X} / ^{X}) starting at `node` and walking up through its ancestors.
export function findTerm(node, name) {
    for (let n = node; n; n = n.parent) {
        if (n.terms && n.terms.has(name)) return n.terms.get(name);
    }
    return null;
}

export function walk(node, fn) {
    fn(node);
    if (node.children) node.children.forEach(c => walk(c, fn));
}

// Is there anything worth showing under this node?
export function hasContent(node) {
    if (node.hidden) return false;
    if (!node.children) return !isEmptyValue(node.value);
    return node.children.some(hasContent);
}

// The nearest dated node at or above `node` (a class inherits its semester's dates)
export function datedAncestor(node) {
    for (let n = node; n; n = n.parent) if (n.start) return n;
    return null;
}

export function ancestors(node) {
    const out = [];
    for (let n = node.parent; n && n.depth >= 0; n = n.parent) out.unshift(n);
    return out;
}

// "school type" -> "School type"
export function prettyKey(s) {
    s = String(s);
    if (s.length > 2 && s === s.toUpperCase()) s = s.toLowerCase(); // "LOCATION" -> "Location"
    return s.charAt(0).toUpperCase() + s.slice(1);
}

export function isDateRangeKey(node) {
    return /^\s*[\d/]+\s*,\s*[\d/]+\s*$/.test(node.key);
}
