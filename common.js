import { webext } from "./platform.js";
export const byId = (id) => document.getElementById(id);
export const t = (key) => webext.i18n.getMessage(key);
document.documentElement.lang = t("lang");
for (const node of document.querySelectorAll("[data-i18n]"))
  node.textContent = t(node.dataset.i18n);
for (const node of document.querySelectorAll("[data-label]"))
  node.setAttribute("aria-label", t(node.dataset.label));
for (const link of document.querySelectorAll("[data-login]")) {
  link.href = "https://www.tiktok.com/login";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
}
