// Plain module (not "use client"): the server page and the browser page must agree on which year "now" is.
export const currentYear = () => new Date().getFullYear();
