/** The pick dialog: delivered orders' photos as selectable tiles, an upload button, the no-face confirmation and the add button. */
import type { PortfolioCandidate } from "@tafsila/schemas";
import { Button, Checkbox, Dialog, Input, Spinner } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useRef, type ReactElement } from "react";
import { targetKey, type PickDialogState } from "../model/pick-selection";

/** Content types the picker offers; the browser converts HEIC to JPEG before upload. */
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

/** Props for {@link PickDialogView}. */
export interface PickDialogViewProps {
  readonly onClose: () => void;
  readonly dir: "rtl" | "ltr";
  readonly orders: readonly PortfolioCandidate[];
  readonly loading: boolean;
  readonly failed: boolean;
  /** How many more photos the portfolio can take. */
  readonly room: number;
  readonly state: PickDialogState;
}

/**
 * One selectable photo tile with its caption field once chosen.
 *
 * @param props - The key, picture, label and selection state.
 * @returns The tile.
 */
function Tile(
  props: Readonly<{
    url: string;
    label: string;
    alt: string;
    on: boolean;
    caption: string;
    onToggle: () => void;
    onCaption: (value: string) => void;
  }>,
): ReactElement {
  const t = useTranslations("workshopProfile.pick");
  const { url, label, alt, on, caption } = props;
  return (
    <li className="flex flex-col gap-1">
      <label
        className={`relative block aspect-3/4 cursor-pointer overflow-hidden rounded-lg border-2 ${on ? "border-primary" : "border-line"}`}
      >
        <img src={url} alt={alt} className="size-full object-cover" />
        <span className="absolute start-2 top-2 flex size-11 items-center justify-center">
          <Checkbox checked={on} onCheckedChange={props.onToggle} aria-label={alt} />
        </span>
      </label>
      <span className="truncate text-sm font-medium">{label}</span>
      {on ? (
        <Input
          aria-label={`${t("caption")}: ${label}`}
          placeholder={t("caption")}
          maxLength={120}
          value={caption}
          onChange={(event) => props.onCaption(event.target.value)}
        />
      ) : null}
    </li>
  );
}

/**
 * The delivered orders' photo tiles and the ones uploaded in this dialog.
 *
 * @param props - Orders and the dialog state.
 * @returns The tile list.
 */
function Tiles({
  orders,
  state,
}: Readonly<{ orders: readonly PortfolioCandidate[]; state: PickDialogState }>): ReactElement {
  const t = useTranslations("workshopProfile.pick");
  /**
   * One tile of the list: a delivered order's photo or an upload.
   *
   * @param key - Selection key
   * @param url - Photo address
   * @param title - Label under the photo
   * @param n - 1-based photo number
   * @returns The tile
   */
  const tile = (key: string, url: string, title: string, n: number): ReactElement => (
    <Tile
      key={key}
      url={url}
      label={title}
      alt={t("photoAlt", { n, title })}
      on={state.selected.includes(key)}
      caption={state.captions[key] ?? ""}
      onToggle={() => state.toggle(key)}
      onCaption={(value) => state.setCaption(key, value)}
    />
  );
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {orders.flatMap((order) =>
        order.photos.map((photo) =>
          tile(
            targetKey({ kind: "order", orderId: order.orderId, index: photo.index }),
            photo.url,
            order.title,
            photo.index + 1,
          ),
        ),
      )}
      {state.uploads.map((photo, index) =>
        tile(targetKey({ kind: "upload", path: photo.path }), photo.preview, t("uploaded"), index + 1),
      )}
    </ul>
  );
}

/**
 * The upload button with its hidden file input and the failure text.
 *
 * @param props - Room left and the dialog state.
 * @returns The control.
 */
function UploadControl({ room, state }: Readonly<{ room: number; state: PickDialogState }>): ReactElement {
  const t = useTranslations("workshopProfile.pick");
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2">
      <input
        ref={fileInput}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        data-testid="portfolio-file-input"
        onChange={(event) => {
          void state.upload([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <Button
        type="button"
        variant="secondary"
        disabled={state.uploading || room === 0}
        onClick={() => fileInput.current?.click()}
      >
        {state.uploading ? t("uploading") : t("upload")}
      </Button>
      {state.problem ? (
        <p role="alert" className="text-danger">
          {state.problem}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The footer: how many photos are chosen, cancel and the add button (it waits for a choice and the confirmation).
 *
 * @param props - The dialog state and the close handler.
 * @returns The footer.
 */
function PickFooter({
  state,
  onClose,
}: Readonly<{ state: PickDialogState; onClose: () => void }>): ReactElement {
  const t = useTranslations("workshopProfile.pick");
  const count = state.selected.length;
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-muted">{t("selected", { count })}</span>
      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button
          type="button"
          disabled={count === 0 || !state.confirmed || state.adding}
          onClick={() => void state.submit()}
        >
          {t("submit", { count })}
        </Button>
      </div>
    </div>
  );
}

/**
 * Renders the dialog.
 *
 * @param props - Orders, loading state, room and the dialog state.
 * @returns The dialog.
 */
export function PickDialogView({
  onClose,
  dir,
  orders,
  loading,
  failed,
  room,
  state,
}: Readonly<PickDialogViewProps>): ReactElement {
  const t = useTranslations("workshopProfile.pick");
  const full = room === 0;
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("title")}
      description={t("description")}
      closeLabel={t("close")}
      footer={<PickFooter state={state} onClose={onClose} />}
      dir={dir}
      width="wide"
    >
      <div className="flex flex-col gap-5">
        <p role={full ? "status" : undefined} className="text-sm text-muted">
          {full ? t("full") : t("room", { count: room })}
        </p>
        <section aria-label={t("orders")} className="flex flex-col gap-3">
          <h3 className="font-bold">{t("orders")}</h3>
          {loading ? <Spinner label={t("loading")} /> : null}
          {failed ? <p role="alert">{t("loadFailed")}</p> : null}
          {!loading && !failed && orders.length === 0 ? (
            <p className="text-muted">{t("noOrders")}</p>
          ) : null}{" "}
          <Tiles orders={orders} state={state} />
        </section>
        <UploadControl room={room} state={state} />
        <label className="flex min-h-11 items-center gap-3 text-base">
          <Checkbox
            checked={state.confirmed}
            onCheckedChange={(value) => state.setConfirmed(value === true)}
          />
          {t("confirm")}
        </label>
      </div>
    </Dialog>
  );
}
