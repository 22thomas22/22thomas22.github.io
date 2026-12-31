// ============================================================
// RICH TEXT
//   {X}          popout term: click to open X's definition in a box below
//   ^{X}         show X's value right here (keeps its type, e.g. a LINK)
//   [label](url) a link
//   AGE          years since the nearest "born" term
// X is looked up in the same object first ("+X", or any key inside DESCRIPTION),
// then in each parent object going up.
// ============================================================

import { h } from "./dom.js";
import { findTerm } from "./tree.js";
import { getType } from "../types/index.js";
import { parseDate } from "../types/date.js";
import { linkEl } from "../types/link.js";
import { openModal } from "./modal.js";

const TOKEN = /\^\{([^}]+)\}|\{([^}]+)\}|\[([^\]]*)\]\(([^)\s]+)\)|\bAGE\b/g;

export function makeCtx(node, host) {
    return {
        node,
        host,
        openModal,
        rich: s => richInline(s, node, host),
    };
}

// A paragraph plus the place its popouts open into.
export function richBlock(str, node) {
    const host = h("div", { class: "popouts" });
    return h("div", { class: "rich" }, h("p", { class: "line" }, richInline(str, node, host)), host);
}

export function richInline(str, node, host) {
    const out = h("span", { class: "rich-inline" });
    const text = String(str);
    let last = 0;
    for (const m of text.matchAll(TOKEN)) {
        out.append(lines(text.slice(last, m.index)));
        last = m.index + m[0].length;

        if (m[1]) out.append(inlineTerm(m[1].trim(), node, host));
        else if (m[2]) out.append(popoutTrigger(m[2].trim(), node, host));
        else if (m[4]) out.append(linkEl(m[3] || m[4], m[4]));
        else out.append(age(node));
    }
    out.append(lines(text.slice(last)));
    return out;
}

// keep "\n" as line breaks
function lines(s) {
    const frag = document.createDocumentFragment();
    s.split("\n").forEach((part, i) => {
        if (i) frag.append(h("br"));
        frag.append(part);
    });
    return frag;
}

function isEmptyTerm(t) {
    return !t || (!t.children && (t.value === "" || t.value === null || t.value === undefined));
}

// ^{X}
function inlineTerm(name, node, host) {
    const term = findTerm(node, name);
    if (isEmptyTerm(term)) return h("span", { class: "term-empty", title: "Not filled in yet" }, name);
    const type = getType(term.type);
    if (!term.type || term.type === "STRING") return richInline(String(term.value), term, host);
    return type.render(term.value, makeCtx(term, host));
}

// {X}
function popoutTrigger(name, node, host) {
    const term = findTerm(node, name);
    if (isEmptyTerm(term)) return h("span", { class: "term-empty", title: "Not filled in yet" }, name);

    const colors = (node.filter ?? node).colors;
    const trigger = h("button", {
        class: "term",
        type: "button",
        "aria-expanded": "false",
        style: colors ? { "--c": colors.line, "--tint": colors.tint } : null,
    }, name);

    let box = null;
    trigger.addEventListener("click", e => {
        e.stopPropagation();
        if (box && box.isConnected) {
            box.remove();
            trigger.setAttribute("aria-expanded", "false");
            return;
        }
        box = popoutBox(name, term, colors);
        host.append(box);
        trigger.setAttribute("aria-expanded", "true");
    });
    return trigger;
}

function popoutBox(name, term, colors) {
    const box = h("div", { class: "popout", style: colors ? { "--c": colors.line, "--tint": colors.tint } : null });
    box.append(h("div", { class: "popout-title" }, name));
    if (!term.type || term.type === "STRING") {
        // a popout's own terms open inside it, so the boxes nest
        box.append(richBlock(String(term.value), term));
    } else {
        const host = h("div", { class: "popouts" });
        box.append(getType(term.type).render(term.value, makeCtx(term, host)), host);
    }
    return box;
}

function age(node) {
    const born = findTerm(node, "born");
    const p = born ? parseDate(born.value) : null;
    if (!p || !p.date) return "AGE";
    const now = new Date();
    let years = now.getFullYear() - p.date.getFullYear();
    const before = now.getMonth() < p.date.getMonth() ||
        (now.getMonth() === p.date.getMonth() && now.getDate() < p.date.getDate());
    if (before) years--;
    return String(years);
}
