// STRING (the default), COLOR, and types that exist only to steer the engine.
import { h } from "../engine/dom.js";

export const STRING = {
    name: "STRING",
    // plain text still supports {term} popouts, ^{term} and [links](url)
    render: (v, ctx) => typeof v === "string" ? ctx.rich(v) : h("span", {}, String(v)),
    text: v => String(v),
};

export const COLOR = {
    name: "COLOR",
    aliases: ["COLOR1", "COLOR2"],
    render: v => h("span", { class: "t-color" }, h("span", { class: "swatch", style: { background: v } }), String(v)),
    text: v => String(v),
};

// BUTTON marks a top-level filter; it has no value of its own to draw
export const BUTTON = { name: "BUTTON", render: () => null, text: () => "" };
