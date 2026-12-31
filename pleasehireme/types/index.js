// ============================================================
// TYPE REGISTRY
// To add a type: make a file exporting { name, aliases?, render(value, ctx), text(value) },
// import it here, and add it to the list. Then use it in data.json as "key:YOURTYPE".
//
// render() returns a DOM element. ctx gives you:
//   ctx.node       the data node being drawn
//   ctx.rich(str)  draw a string with {term} popouts
//   ctx.openModal(el)
// ============================================================

import DATE from "./date.js";
import GRADE from "./grade.js";
import LINK from "./link.js";
import LOCATION from "./location.js";
import { PHONE, EMAIL } from "./contact.js";
import { STRING, COLOR, BUTTON } from "./basic.js";

export const TYPES = {};

for (const t of [STRING, DATE, GRADE, LINK, LOCATION, PHONE, EMAIL, COLOR, BUTTON]) {
    TYPES[t.name] = t;
    for (const a of t.aliases ?? []) TYPES[a] = t;
}

export function getType(name) {
    return TYPES[name] ?? TYPES.STRING;
}
