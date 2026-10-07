// Mail links can only carry plain text. To keep links clickable we copy the body as formatted
// text, open a compose window with just the recipient and subject, and the user pastes it in.

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plain text to HTML: paragraphs, line breaks, and bare web addresses turned into links. */
export function toHtml(text: string): string {
  const linked = escapeHtml(text).replace(
    /(https?:\/\/[^\s<]+?)([.,;:!?)]*)(?=\s|$)/g,
    (_, url: string, tail: string) => `<a href="${url}">${url}</a>${tail}`,
  );
  return linked
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Copy text as formatted HTML (and plain text). Works without a secure context. Returns success. */
export function copyRich(text: string): boolean {
  const box = document.createElement("div");
  box.innerHTML = toHtml(text);
  box.style.cssText = "position:fixed;left:-9999px;top:0;white-space:normal";
  document.body.appendChild(box);
  const range = document.createRange();
  const selection = window.getSelection();
  range.selectNodeContents(box);
  selection?.removeAllRanges();
  selection?.addRange(range);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  selection?.removeAllRanges();
  box.remove();
  return ok;
}

export type ComposeKind = "gmail" | "outlook";

/** A compose window addressed to someone, with the subject filled in but no body. */
export function composeUrl(kind: ComposeKind, to: string, subject: string): string {
  const t = encodeURIComponent(to);
  const s = encodeURIComponent(subject);
  return kind === "gmail"
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${t}&su=${s}`
    : `https://outlook.office.com/mail/deeplink/compose?to=${t}&subject=${s}`;
}

/** Copy plain text (for example a link). Works without a secure context. Returns success. */
export function copyPlain(text: string): boolean {
  const box = document.createElement("textarea");
  box.value = text;
  box.style.cssText = "position:fixed;left:-9999px;top:0";
  document.body.appendChild(box);
  box.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  box.remove();
  return ok;
}
