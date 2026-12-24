/** Makes a part of the page say what the HTML says, and touches only what differs. So focus, transitions and open menus stay as they are. */
export function patch(old: Element, html: string): void {
  if (old instanceof SVGElement) { old.innerHTML = html; return; }
  const next = document.createElement("template");
  next.innerHTML = html;
  same(old, next.content);
}
function same(old: Node, next: Node): void {
  const a = [...old.childNodes], b = [...next.childNodes];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) old.appendChild(n);
    else if (o.nodeName !== n.nodeName) o.replaceWith(n);
    else if (!(n instanceof Element) || !(o instanceof Element)) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; }
    else {
      if (o.getAttribute("data-pick")) return; // a menu looks after itself
      for (const { name, value } of n.attributes) if (name !== "open" && o.getAttribute(name) !== value) o.setAttribute(name, value);
      for (const { name } of [...o.attributes]) if (name !== "open" && !n.hasAttribute(name)) o.removeAttribute(name); // what is open is up to the visitor
      same(o, n);
    }
  });
  for (const o of a.slice(b.length)) o.remove();
}
