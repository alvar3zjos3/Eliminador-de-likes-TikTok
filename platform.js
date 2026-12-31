// Firefox ofrece promesas bajo browser. Chromium utiliza chrome.
export const webext = globalThis.browser ?? globalThis.chrome;
