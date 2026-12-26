// Firefox y Safari ofrecen promesas bajo browser. Chromium utiliza chrome.
export const webext = globalThis.browser ?? globalThis.chrome;
