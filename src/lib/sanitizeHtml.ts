// A small, deliberately strict HTML sanitizer for step instructions. Only
// a handful of tags are kept (plain formatting - no attributes, styles,
// scripts, images or links), everything else is unwrapped (its text kept,
// the tag dropped) or removed outright (script/style, including their
// content). Good enough for text a user typed or pasted themselves; not a
// general-purpose sanitizer for arbitrary third-party HTML.
const ALLOWED_TAGS = new Set(["B", "STRONG", "I", "EM", "U", "UL", "OL", "LI", "BR", "P"]);
const VOID_TAGS = new Set(["BR"]);
const DROP_ENTIRELY_TAGS = new Set(["SCRIPT", "STYLE"]);

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function sanitizeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtml(node.textContent ?? "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const el = node as Element;
  const tag = el.tagName;
  if (DROP_ENTIRELY_TAGS.has(tag)) return "";

  const innerHtml = Array.from(el.childNodes).map(sanitizeNode).join("");
  if (!ALLOWED_TAGS.has(tag)) return innerHtml;

  const lower = tag.toLowerCase();
  if (VOID_TAGS.has(tag)) return `<${lower}>`;
  return `<${lower}>${innerHtml}</${lower}>`;
}

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return Array.from(doc.body.childNodes).map(sanitizeNode).join("");
}

// Does this look like it already contains HTML markup, as opposed to a
// plain-text instructions string saved before rich text existed?
function looksLikeHtml(value: string): boolean {
  return /<[a-z][\s\S]*>/i.test(value);
}

// Converts a legacy plain-text instructions string into HTML (escaping any
// special characters and turning line breaks into <br>), leaving anything
// that already looks like HTML untouched. Used both to seed the editor and
// to render old instructions in the read-only view.
export function toDisplayHtml(value: string): string {
  if (!value) return "";
  const html = looksLikeHtml(value) ? value : escapeHtml(value).replace(/\n/g, "<br>");
  return sanitizeHtml(html);
}
