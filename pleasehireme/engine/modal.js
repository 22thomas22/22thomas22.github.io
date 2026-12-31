import { h } from "./dom.js";

let overlay = null;

export function openModal(content) {
    closeModal();
    const closeBtn = h("button", { class: "modal-close", "aria-label": "Close", onclick: closeModal }, "×");
    const box = h("div", { class: "modal", role: "dialog", "aria-modal": "true" }, closeBtn, content);
    overlay = h("div", { class: "modal-overlay", onclick: e => { if (e.target === overlay) closeModal(); } }, box);
    document.body.append(overlay);
    document.body.classList.add("modal-open");
    closeBtn.focus();
}

export function closeModal() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.body.classList.remove("modal-open");
}

document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
