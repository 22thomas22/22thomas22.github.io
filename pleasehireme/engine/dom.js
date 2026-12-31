// h("div", {class:"x", onclick: fn}, "text", childEl, [more, children])
export function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
        if (v === null || v === undefined || v === false) continue;
        if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
        else if (k === "style" && typeof v === "object") {
            // CSS variables ("--c") need setProperty; Object.assign silently drops them
            for (const [p, val] of Object.entries(v)) {
                if (p.startsWith("--")) el.style.setProperty(p, val);
                else el.style[p] = val;
            }
        }
        else if (k === "dataset") Object.assign(el.dataset, v);
        else if (k === "html") el.innerHTML = v;
        else el.setAttribute(k, v === true ? "" : v);
    }
    append(el, children);
    return el;
}

function append(el, children) {
    for (const c of children.flat(Infinity)) {
        if (c === null || c === undefined || c === false) continue;
        el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
}

// small inline icons, drawn with currentColor so they take the text color
export const ICONS = {
    phone: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="4.5" y="1.5" width="7" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><line x1="7" y1="12.2" x2="9" y2="12.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    email: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="1.5" y="3.5" width="13" height="9" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2 4.5 8 9l6-4.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>`,
    pin: `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 15s5-4.8 5-8.6A5 5 0 0 0 3 6.4C3 10.2 8 15 8 15z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="6.4" r="1.7" fill="currentColor"/></svg>`,
    external: `<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M6 3H3v10h10v-3M9 2h5v5M14 2 7 9" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`,
};

export function icon(name) {
    const s = document.createElement("span");
    s.className = "icon";
    s.innerHTML = ICONS[name] ?? "";
    return s;
}
