// The elements of the screens, built from data: a text is always a text node, never parsed as
// HTML, so that what someone typed (a word, a pseudonym) shows as typed (R12).

/** What an element holds: an element, a text, or nothing (null, undefined, false). */
export type Child = Node | string | null | undefined | false;

/** The attributes of an element: true sets one without value, false or undefined none. */
export type Attributes = Readonly<
  Record<string, string | number | boolean | undefined>
>;

/** An element `tag` with its attributes and children. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === false) continue;
    element.setAttribute(name, value === true ? "" : String(value));
  }
  for (const child of children) {
    if (child !== null && child !== undefined && child !== false) {
      element.append(child);
    }
  }
  return element;
}

/** A field of a form: its label, then its input, then its hint when there is one. */
export function field(
  input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  label: string,
  hint?: string,
): HTMLElement {
  const hintId = hint === undefined ? undefined : `${input.id}-hint`;
  if (hintId !== undefined) input.setAttribute("aria-describedby", hintId);
  return h(
    "div",
    { class: "field" },
    h("label", { for: input.id }, label),
    input,
    hint === undefined ? null : h("small", { id: hintId }, hint),
  );
}

/** The place of the error of a form: read out when it changes. */
export function alertBox(): HTMLElement {
  return h("p", { class: "error", role: "alert" });
}

/** While `work` runs, the button is disabled; the error it throws goes to `onError`. */
export async function busy(
  button: HTMLButtonElement,
  work: () => Promise<void>,
  onError: (error: unknown) => void,
): Promise<void> {
  button.disabled = true;
  try {
    await work();
  } catch (error) {
    onError(error);
  } finally {
    button.disabled = false;
  }
}
