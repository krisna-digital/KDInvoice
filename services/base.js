// Computes the application root URL (works on GitHub Pages subpaths too)
export const APP_ROOT = new URL("../", import.meta.url).href;