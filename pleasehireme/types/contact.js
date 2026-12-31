// PHONE and EMAIL
import { h, icon } from "../engine/dom.js";

function digits(v) { return String(v).replace(/\D/g, ""); }

function formatPhone(v) {
    const d = digits(v);
    const ten = d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
    if (ten.length === 10) return `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}`;
    return String(v);
}

export const PHONE = {
    name: "PHONE",
    // tel: links open whatever dialer or VoIP app the visitor has
    render: v => {
        const d = digits(v);
        const href = "tel:+" + (d.length === 10 ? "1" + d : d);
        return h("a", { class: "t-contact", href }, icon("phone"), formatPhone(v));
    },
    text: formatPhone,
};

export const EMAIL = {
    name: "EMAIL",
    render: v => h("a", { class: "t-contact", href: "mailto:" + String(v).trim() }, icon("email"), String(v).trim()),
    text: v => String(v),
};
