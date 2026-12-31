// LOCATION: hover shows a small map, click opens a big one.
// Uses Google's keyless embed URL, which works on a static site.
import { h, icon } from "../engine/dom.js";

const embed = q => `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
const open = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

function render(value, ctx) {
    const q = String(value).trim();
    let pop = null;

    const el = h("span", { class: "t-location", tabindex: 0 }, icon("pin"), q);

    el.addEventListener("mouseenter", () => {
        if (!pop) {
            // the map loads only the first time someone hovers
            pop = h("span", { class: "map-pop" },
                h("iframe", { src: embed(q), loading: "lazy", referrerpolicy: "no-referrer-when-downgrade", title: "Map of " + q }));
            el.append(pop);
        }
        pop.classList.add("show");
    });
    el.addEventListener("mouseleave", () => pop && pop.classList.remove("show"));
    el.addEventListener("click", e => {
        e.stopPropagation();
        ctx.openModal(h("div", { class: "map-full" },
            h("h3", {}, q),
            h("iframe", { src: embed(q), loading: "lazy", title: "Map of " + q }),
            h("p", {}, h("a", { href: open(q), target: "_blank", rel: "noopener" }, "Open in Google Maps", icon("external")))));
    });
    return el;
}

export default { name: "LOCATION", render, text: v => String(v) };
