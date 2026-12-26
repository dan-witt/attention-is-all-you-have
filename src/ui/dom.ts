type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

function apply(el: Element, props: Props): void {
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'tip') el.setAttribute('data-tip', String(v));
    else el.setAttribute(k, v === true ? '' : String(v));
  }
}

/** Creates an element. `on*` props are listeners, `tip` is a tooltip, the rest are attributes. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Props = {}, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  apply(el, props);
  for (const c of children) if (c) el.append(c);
  return el;
}

export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K, props: Props = {}, ...children: Element[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  apply(el, props);
  el.append(...children);
  return el;
}

/** Writes only on change, so per-frame calls are cheap. */
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
export function setAttr(el: Element, name: string, value: string | null): void {
  if (value === null) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  } else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
export function show(el: HTMLElement | SVGElement, visible: boolean): void {
  el.toggleAttribute('hidden', !visible);
}
