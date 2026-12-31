// LINK: "[label](https://...)" or a bare URL.
// Most big sites (GitHub included) refuse to be shown inside an iframe, so instead
// of a live preview the link carries the site's icon and domain.
import { h, icon } from "../engine/dom.js";

export function parseLink(v) {
    const s = String(v ?? "").trim();
    const m = s.match(/^\[([^\]]*)\]\(([^)]+)\)$/);
    if (m) return { label: m[1] || m[2], url: m[2] };
    if (/^https?:\/\//.test(s)) return { label: s.replace(/^https?:\/\//, "").replace(/\/$/, ""), url: s };
    return { label: s, url: null };
}

export function linkEl(label, url) {
    let host = "";
    try { host = new URL(url).hostname; } catch { /* not a full url */ }
    const fav = host ? h("img", { class: "favicon", src: `https://www.google.com/s2/favicons?domain=${host}&sz=32`, alt: "", loading: "lazy", width: 14, height: 14 }) : null;
    return h("a", { class: "t-link", href: url, target: "_blank", rel: "noopener", title: host || url }, fav, label, icon("external"));
}

export default {
    name: "LINK",
    render: v => {
        const { label, url } = parseLink(v);
        return url ? linkEl(label, url) : h("span", { class: "muted" }, label);
    },
    text: v => parseLink(v).label,
};
