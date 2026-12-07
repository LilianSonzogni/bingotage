// The link the players join with, and the buttons to pass it on (R47): copy it, share it from a
// browser that can, or show its QR code in large, to project it or hold out a phone.
import { t } from "../shared/i18n.ts";
import { h } from "./dom.ts";
import { qrCode } from "./qr-code.ts";

/** The QR code of `url` in a dialog, and the button that opens it. */
function qrDialog(url: string): {
  open: HTMLButtonElement;
  dialog: HTMLDialogElement;
} {
  const close = h(
    "button",
    { type: "button", class: "ghost dialog-close" },
    t("game.share.qrClose"),
  );
  const dialog = h(
    "dialog",
    { id: "qr-dialog", "aria-labelledby": "qr-title" },
    close,
    h("h2", { id: "qr-title" }, t("game.share.qrTitle")),
    qrCode(url, t("game.share.qrImage")),
    h("p", { class: "qr-link" }, url),
  );
  const open = h(
    "button",
    { type: "button", id: "share-qr" },
    t("game.share.qr"),
  );
  open.addEventListener("click", () => dialog.showModal());
  close.addEventListener("click", () => dialog.close());
  // A click on the backdrop, outside the code, closes it too.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  return { open, dialog };
}

/** The box of the link `url`. */
export function shareBox(url: string): HTMLElement {
  const status = h("p", { role: "status" });
  const copy = h(
    "button",
    { type: "button", id: "share-copy" },
    t("game.share.copy"),
  );
  copy.addEventListener("click", () => {
    // No clipboard outside HTTPS: the link stays shown, to copy by hand.
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(url))
      .then(() => {
        status.textContent = t("game.share.copied");
      })
      .catch(() => undefined);
  });
  const buttons: Node[] = [copy];
  if (typeof navigator.share === "function") {
    const send = h("button", { type: "button" }, t("game.share.send"));
    send.addEventListener("click", () => {
      void navigator
        .share({ title: t("app.name"), url })
        .catch(() => undefined);
    });
    buttons.push(send);
  }
  const qr = qrDialog(url);
  buttons.push(qr.open);
  return h(
    "section",
    { id: "share", "aria-labelledby": "share-title" },
    h("h2", { id: "share-title" }, t("game.share")),
    h("p", {}, t("game.share.hint")),
    h("p", {}, h("a", { id: "share-link", href: url }, url)),
    h("p", { class: "buttons" }, ...buttons),
    status,
    qr.dialog,
  );
}
