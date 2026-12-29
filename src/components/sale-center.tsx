"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  // Aliased because StockAlert listens for the DOM event of the same name.
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TextField, inputClass, primaryButtonClass } from "@/components/text-field";
import { businessTypeLabel, type Business } from "@/lib/business";
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/dashboard";
import { fetchGoods, type GoodsItem } from "@/lib/goods";
import { UNIT_NOTE, UNITS, unitsForBase } from "@/lib/units";
import {
  SALE_MAX_LINES,
  createSale,
  fetchSales,
  nowLocalDateTime,
  rememberSellerName,
  rememberedSellerName,
  saleFormSchema,
  saleLineTotalMinor,
  saleTotalsMinor,
  type SaleFormValues,
  type SaleRecord,
  type StockShortfall,
} from "@/lib/sales";

const cardClass = "rounded-xl border border-white/15 bg-black/20 p-4";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70";
/**
 * Product row layout: name, quantity, unit, unit price, line total, remove. Columns stack on small screens.
 * The name takes most of the width because it holds the suggestion field and its dropdown.
 */
const LINE_GRID = "md:grid-cols-[minmax(0,3fr)_minmax(0,0.9fr)_minmax(0,0.95fr)_minmax(0,1fr)_minmax(0,1fr)_auto]";
const smallButtonClass =
  "rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-40";

const EMPTY_LINE = { name: "", quantity: "", unit: "", unitPrice: "" };

/** A blank form. The seller name and VAT rate carry over from the previous sale. */
function emptyForm(sellerName = "", vatPercent = "0"): SaleFormValues {
  const { date, time } = nowLocalDateTime();
  return {
    customerName: "",
    customerPhone: "",
    sellerName,
    soldDate: date,
    soldTime: time,
    vatPercent,
    items: [{ ...EMPTY_LINE }],
  };
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Goods that can be sold from this form. A unit the form does not know predates the unit list. */
function sellableGoods(goods: GoodsItem[]): GoodsItem[] {
  return goods.filter((good) => (UNITS as readonly string[]).includes(good.unit));
}

/** Matches a typed product name to a good, ignoring case and extra spaces. */
function matchGood(goods: GoodsItem[], name: string): GoodsItem | undefined {
  const key = name.trim().toLowerCase();
  if (!key) return undefined;
  return goods.find((good) => good.name.trim().toLowerCase() === key);
}

/** Point-of-sale form: customer, sale details and products, then a receipt after saving. */
export default function SaleCenter({ business }: { business: Business }) {
  const currency = business.currency;
  const [receipt, setReceipt] = useState<SaleRecord | null>(null);
  const [invoiceSale, setInvoiceSale] = useState<SaleRecord | null>(null);
  const [recent, setRecent] = useState<SaleRecord[] | null>(null);
  const [recentFailed, setRecentFailed] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [stockAlert, setStockAlert] = useState<StockShortfall[] | null>(null);
  const [goods, setGoods] = useState<GoodsItem[]>([]);
  const [goodsFailed, setGoodsFailed] = useState(false);
  const closeStockAlert = useCallback(() => setStockAlert(null), []);

  function loadGoods() {
    setGoodsFailed(false);
    fetchGoods()
      .then((list) => setGoods(sellableGoods(list)))
      .catch(() => setGoodsFailed(true));
  }

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<SaleFormValues>({
    resolver: zodResolver(saleFormSchema),
    defaultValues: emptyForm(rememberedSellerName(business.id)),
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const watchedLines = useWatch({ control, name: "items" });
  // Memoised so the unit effect below runs on a real change, not on every render.
  const lines = useMemo(() => watchedLines ?? [], [watchedLines]);
  const vatPercent = useWatch({ control, name: "vatPercent" }) ?? "0";
  const totals = saleTotalsMinor(
    lines.map((line) => ({ quantity: line?.quantity ?? "", unitPrice: line?.unitPrice ?? "" })),
    vatPercent,
  );
  const itemsError = errors.items?.message ?? errors.items?.root?.message;

  useEffect(() => {
    let cancelled = false;
    fetchSales()
      .then((list) => {
        if (!cancelled) setRecent(list);
      })
      .catch(() => {
        if (!cancelled) setRecentFailed(true);
      });
    fetchGoods()
      .then((list) => {
        if (!cancelled) setGoods(sellableGoods(list));
      })
      .catch(() => {
        if (!cancelled) setGoodsFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * The unit follows the product, but a good can be counted either way (kgs or tons, pieces or
   * dozens), so a unit the seller switched to is kept as long as it still fits the good.
   * An unknown name leaves the unit empty, and the form then asks for a product from the list.
   */
  useEffect(() => {
    lines.forEach((line, index) => {
      const good = matchGood(goods, line?.name ?? "");
      const allowed = unitsForBase(good?.unit ?? "");
      const current = line?.unit ?? "";
      if (allowed.includes(current)) return;
      const next = allowed[0] ?? "";
      if (current !== next) setValue(`items.${index}.unit`, next, { shouldValidate: next !== "" });
    });
  }, [goods, lines, setValue]);

  // Opens the print dialog once the invoice is on the page.
  useEffect(() => {
    if (!invoiceSale) return;
    const timer = window.setTimeout(() => window.print(), 100);
    return () => window.clearTimeout(timer);
  }, [invoiceSale]);

  function loadRecent() {
    setRecentFailed(false);
    fetchSales()
      .then(setRecent)
      .catch(() => setRecentFailed(true));
    // The sale changed what is left in stock, so the dropdown's quantities are refreshed too.
    loadGoods();
  }

  /** Fills a product row from the dropdown. The unit follows from the name. */
  function pickGood(index: number, good: GoodsItem) {
    setValue(`items.${index}.name`, good.name, { shouldValidate: true });
  }

  /** Counts a row the other way: kgs becomes tons, pieces becomes dozens, and back. */
  function toggleUnit(index: number) {
    const line = lines[index];
    const allowed = unitsForBase(matchGood(goods, line?.name ?? "")?.unit ?? "");
    if (allowed.length < 2) return;
    const next = allowed[(allowed.indexOf(line?.unit ?? "") + 1) % allowed.length] ?? allowed[0];
    setValue(`items.${index}.unit`, next ?? "", { shouldValidate: true });
  }

  function printInvoice(sale: SaleRecord) {
    // A new object each time, so printing the same sale again still triggers the print dialog.
    setInvoiceSale({ ...sale });
  }

  async function onSubmit(values: SaleFormValues) {
    setServerError(null);
    const result = await createSale(values);

    if (result.ok) {
      rememberSellerName(business.id, values.sellerName);
      setReceipt(result.sale);
      reset(emptyForm(values.sellerName, values.vatPercent));
      loadRecent();
      return;
    }

    // Nothing was saved. Keep the form as it is so the seller can change the quantities.
    if (result.status === 409 && result.error.code === "INSUFFICIENT_STOCK") {
      setStockAlert(result.error.stock ?? []);
      return;
    }

    if (result.status === 400 && result.error.fields) {
      for (const [field, messages] of Object.entries(result.error.fields)) {
        if (field === "soldAt") {
          setError("soldTime", { message: messages[0] });
        } else if (field === "items") {
          setError("items", { message: messages[0] });
        } else {
          setError(field as "customerName" | "customerPhone" | "sellerName" | "vatPercent", {
            message: messages[0],
          });
        }
      }
      return;
    }
    setServerError(
      result.status === 401
        ? "Your session has ended. Sign in again."
        : "We could not save this sale. Try again.",
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {receipt ? (
        <Receipt
          sale={receipt}
          currency={currency}
          onNewSale={() => setReceipt(null)}
          onPrint={() => printInvoice(receipt)}
        />
      ) : null}

      <section aria-labelledby="new-sale-title" className={cardClass}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="new-sale-title" className={labelClass}>
            New sale
          </h2>
          <p className="text-xs text-white/70">The invoice number is assigned when you save.</p>
        </div>

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-4 flex flex-col gap-6">
          {serverError ? (
            <p role="alert" className="rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100">
              {serverError}
            </p>
          ) : null}

          {/* Who is serving and who is buying, side by side, so the products stay the focus of the page. */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <fieldset className="flex flex-col gap-4 rounded-lg border border-white/10 bg-black/15 p-4">
              <legend className="px-1 text-xs font-semibold text-white/80">Sale details</legend>
              <TextField
                id="sale-seller"
                label="Seller's name"
                autoComplete="off"
                error={errors.sellerName?.message}
                {...register("sellerName")}
              />
              <div className="grid grid-cols-2 gap-4">
                <TextField
                  id="sale-date"
                  label="Date"
                  type="date"
                  error={errors.soldDate?.message}
                  {...register("soldDate")}
                />
                <TextField
                  id="sale-time"
                  label="Time"
                  type="time"
                  error={errors.soldTime?.message}
                  {...register("soldTime")}
                />
              </div>
              <p className="text-xs text-white/60">
                The seller&apos;s name is kept on this device for the next sale. Change it when someone else is serving.
              </p>
            </fieldset>

            <fieldset className="flex flex-col gap-4 rounded-lg border border-white/10 bg-black/15 p-4">
              <legend className="px-1 text-xs font-semibold text-white/80">Customer</legend>
              <TextField
                id="sale-customer"
                label="Customer name (optional)"
                autoComplete="off"
                placeholder="Walk-in customer"
                error={errors.customerName?.message}
                {...register("customerName")}
              />
              <TextField
                id="sale-phone"
                label="Phone number (optional)"
                type="tel"
                autoComplete="off"
                placeholder="+880 1700-000000"
                error={errors.customerPhone?.message}
                {...register("customerPhone")}
              />
            </fieldset>
          </div>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-xs font-semibold text-white/80">Products</legend>
            <p className="-mt-2 text-xs text-white/60">
              Start typing a product name to see your goods, or open the list at the end of the field to pick one.
              The unit comes from the good; where it can be counted two ways, click it to switch. {UNIT_NOTE}
            </p>

            {goodsFailed ? (
              <p
                role="alert"
                className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100"
              >
                We could not load your goods, so products cannot be chosen yet.
                <button type="button" onClick={loadGoods} className={smallButtonClass}>
                  Try again
                </button>
              </p>
            ) : null}

            <div
              aria-hidden="true"
              className={`hidden gap-3 text-[11px] font-medium uppercase tracking-wide text-white/60 md:grid ${LINE_GRID}`}
            >
              <span>Product</span>
              <span>Quantity</span>
              <span>Unit</span>
              <span>Price per unit</span>
              <span>Line total</span>
              <span className="w-8" />
            </div>

            {fields.map((field, index) => (
              <div key={field.id} className={`grid grid-cols-1 gap-2 md:items-start md:gap-3 ${LINE_GRID}`}>
                <ProductNameField
                  index={index}
                  goods={goods}
                  currentName={lines[index]?.name ?? ""}
                  onPick={pickGood}
                  // An unknown product shows up as a missing unit, so the message belongs under the name.
                  error={
                    errors.items?.[index]?.name?.message ??
                    (errors.items?.[index]?.unit ? "Choose one of your goods from the list." : undefined)
                  }
                  {...register(`items.${index}.name`)}
                />
                <LineInput
                  ariaLabel={`Product ${index + 1} quantity`}
                  inputMode="decimal"
                  placeholder="Qty"
                  error={errors.items?.[index]?.quantity?.message}
                  {...register(`items.${index}.quantity`)}
                />
                <UnitField
                  index={index}
                  unit={lines[index]?.unit ?? ""}
                  options={unitsForBase(matchGood(goods, lines[index]?.name ?? "")?.unit ?? "")}
                  onToggle={toggleUnit}
                />
                <LineInput
                  ariaLabel={`Product ${index + 1} price per unit`}
                  inputMode="decimal"
                  placeholder="0.00"
                  error={errors.items?.[index]?.unitPrice?.message}
                  {...register(`items.${index}.unitPrice`)}
                />
                <p className="py-1.5 text-sm tabular-nums text-white">
                  {formatMoney(
                    saleLineTotalMinor(lines[index]?.quantity ?? "", lines[index]?.unitPrice ?? ""),
                    currency,
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => remove(index)}
                  disabled={fields.length === 1}
                  aria-label={`Remove product ${index + 1}`}
                  className="h-8 w-8 rounded-md border border-white/30 text-sm text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-40"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
            ))}

            {itemsError ? (
              <p role="alert" className="text-xs text-amber-200">
                {itemsError}
              </p>
            ) : null}

            <div>
              <button
                type="button"
                onClick={() => append({ ...EMPTY_LINE })}
                disabled={fields.length >= SALE_MAX_LINES}
                className={smallButtonClass}
              >
                Add product
              </button>
            </div>
          </fieldset>

          <div className="flex flex-col gap-4 border-t border-white/15 pt-4">
            <div className="flex flex-col gap-2 sm:ml-auto sm:w-80">
              <TotalRow label="Subtotal" value={formatMoney(totals.subtotalMinor, currency)} />
              <div className="flex items-center justify-between gap-3 text-sm">
                <label htmlFor="sale-vat" className="text-white/80">
                  VAT rate (%)
                </label>
                <input
                  id="sale-vat"
                  inputMode="decimal"
                  placeholder="0"
                  aria-invalid={errors.vatPercent ? true : undefined}
                  aria-describedby={errors.vatPercent ? "sale-vat-error" : undefined}
                  className={`${inputClass} w-28 py-1 text-right`}
                  {...register("vatPercent")}
                />
              </div>
              {errors.vatPercent?.message ? (
                <p id="sale-vat-error" role="alert" className="text-right text-xs text-amber-200">
                  {errors.vatPercent.message}
                </p>
              ) : null}
              <TotalRow
                label={`VAT (${Number(vatPercent) || 0}%)`}
                value={formatMoney(totals.vatMinor, currency)}
              />
              <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-white/15 pt-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70">Total</span>
                <span className="text-3xl font-semibold tabular-nums">{formatMoney(totals.totalMinor, currency)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-white/70">{countLabel(fields.length, "product", "products")}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => reset(emptyForm(getValues("sellerName"), getValues("vatPercent")))}
                  disabled={isSubmitting}
                  className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-60"
                >
                  Clear
                </button>
                <button type="submit" disabled={isSubmitting} className={`${primaryButtonClass} sm:w-auto`}>
                  {isSubmitting ? "Saving…" : "Complete sale"}
                </button>
              </div>
            </div>
          </div>
        </form>
      </section>

      <section aria-labelledby="recent-sales-title" className={cardClass}>
        <h2 id="recent-sales-title" className={labelClass}>
          Recent sales
        </h2>
        {recentFailed ? (
          <p role="alert" className="mt-2 text-sm text-amber-100">
            Could not load recent sales.
          </p>
        ) : recent === null ? (
          <p className="mt-2 text-sm text-white/70">Loading sales…</p>
        ) : recent.length === 0 ? (
          <p className="mt-2 text-sm text-white/70">No sales recorded yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-120 border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/15 text-[11px] uppercase tracking-wide text-white/60">
                  <th scope="col" className="py-2 font-medium">Invoice</th>
                  <th scope="col" className="py-2 font-medium">Customer</th>
                  <th scope="col" className="py-2 font-medium">Seller</th>
                  <th scope="col" className="py-2 font-medium">Sold</th>
                  <th scope="col" className="py-2 text-right font-medium">Total</th>
                  <th scope="col" className="py-2 text-right font-medium">
                    <span className="sr-only">Invoice</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {recent.map((sale) => (
                  <tr key={sale.id} className="border-b border-white/10">
                    <td className="py-2 font-semibold">{sale.invoiceNo}</td>
                    <td className="py-2">{sale.customerName}</td>
                    <td className="py-2">{sale.sellerName}</td>
                    <td className="py-2 text-xs text-white/80">
                      {formatDateTime(sale.soldAt)}
                      <span className="block text-white/60">
                        {countLabel(sale.items.length, "product", "products")}
                      </span>
                    </td>
                    <td className="py-2 text-right tabular-nums">{formatMoney(sale.totalMinor, currency)}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => printInvoice(sale)}
                        aria-label={`Print invoice ${sale.invoiceNo}`}
                        className={smallButtonClass}
                      >
                        Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {stockAlert ? <StockAlert shortfalls={stockAlert} onClose={closeStockAlert} /> : null}

      {invoiceSale ? <Invoice sale={invoiceSale} business={business} /> : null}
    </div>
  );
}

/**
 * Centred alert for a sale that cannot go through because of stock. It is a modal dialog, so the screen
 * is dimmed and focus stays in it until the seller closes it with OK or Escape.
 * Rendered in a portal so no parent transform can move it off-centre.
 */
function StockAlert({ shortfalls, onClose }: { shortfalls: StockShortfall[]; onClose: () => void }) {
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    okRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="stock-alert-title"
        aria-describedby="stock-alert-text"
        className="w-full max-w-md rounded-2xl border border-amber-300/50 bg-slate-900 p-6 text-white shadow-2xl"
      >
        <h2 id="stock-alert-title" className="text-lg font-semibold">
          Not enough stock
        </h2>
        <p id="stock-alert-text" className="mt-1 text-sm text-white/80">
          These products cannot be sold in this quantity. The sale was not saved.
        </p>
        <ul className="mt-4 flex max-h-64 flex-col gap-2 overflow-y-auto">
          {shortfalls.map((item, index) => (
            <li
              key={`${item.name}-${item.unit}-${index}`}
              className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm"
            >
              <span className="font-semibold">{item.name}</span>
              <span className="text-white/70"> ({item.unit})</span>
              <span className="block text-white/85">
                {item.reason === "not_in_stock"
                  ? "Not in stock"
                  : item.reason === "other_unit"
                    ? `Kept in ${item.keptIn ?? "another unit"}, not ${item.unit}`
                    : `Only ${formatQuantity(item.availableMilli, item.unit)} in stock, ${formatQuantity(item.requestedMilli, item.unit)} asked for`}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end">
          <button
            ref={okRef}
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white px-5 py-2 text-sm font-semibold text-slate-900 shadow transition-colors hover:bg-teal-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            OK
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * One field for the product name. Typing lists the goods whose name matches, under the field, and the
 * arrow at the end of the field opens the whole list. The list is drawn by the page rather than by the
 * browser, so the field has a single dropdown and the suggestions match the rest of the form.
 */
export function ProductNameField({
  index,
  goods,
  currentName,
  onPick,
  error,
  ...inputProps
}: ComponentPropsWithRef<"input"> & {
  index: number;
  goods: GoodsItem[];
  /** What is typed in the field right now, used to narrow the suggestions. */
  currentName: string;
  onPick: (index: number, good: GoodsItem) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  // The arrow shows every good; typing shows only the matching ones.
  const [showAll, setShowAll] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = `product-${index}-goods`;

  const typed = currentName.trim().toLowerCase();
  const matches =
    showAll || typed === "" ? goods : goods.filter((good) => good.name.toLowerCase().includes(typed));
  const isOpen = open && matches.length > 0;
  const active = isOpen ? matches[Math.min(activeIndex, matches.length - 1)] : undefined;

  function choose(good: GoodsItem) {
    onPick(index, good);
    setOpen(false);
    setShowAll(false);
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        setShowAll(true);
        setOpen(true);
        setActiveIndex(0);
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => {
        const next = Math.min(current, matches.length - 1) + step;
        return (next + matches.length) % matches.length;
      });
      return;
    }
    if (event.key === "Enter" && isOpen && active) {
      // Picking from the list must not submit the sale.
      event.preventDefault();
      choose(active);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <input
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active ? `${listId}-${active.id}` : undefined}
          aria-label={`Product ${index + 1} name`}
          placeholder="Product name"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          className={`${inputClass} py-1.5 ${goods.length > 0 ? "pr-10" : ""}`}
          {...inputProps}
          onChange={(event) => {
            inputProps.onChange?.(event);
            setShowAll(false);
            setActiveIndex(0);
            setOpen(event.target.value.trim() !== "");
          }}
          // Closing on blur also covers a click anywhere else on the page.
          onBlur={(event) => {
            inputProps.onBlur?.(event);
            setOpen(false);
          }}
          onKeyDown={onKeyDown}
        />

        {goods.length > 0 ? (
          <button
            type="button"
            // Keeps focus in the field, so opening the list does not close it again.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setShowAll(true);
              setActiveIndex(0);
              setOpen((wasOpen) => !(wasOpen && showAll));
            }}
            aria-label={`Show all goods for product ${index + 1}`}
            className="absolute inset-y-px right-px flex w-9 items-center justify-center rounded-r-lg text-xs text-white/60 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-amber-300"
          >
            <span aria-hidden="true">▼</span>
          </button>
        ) : null}

        {isOpen ? (
          <ul
            id={listId}
            role="listbox"
            // The pointer must not take focus from the field, or the list would close before the click lands.
            onMouseDown={(event) => event.preventDefault()}
            className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-lg border border-white/20 bg-slate-900 py-1 shadow-xl"
          >
            {matches.map((good, position) => (
              <li
                key={good.id}
                id={`${listId}-${good.id}`}
                role="option"
                aria-selected={good.id === active?.id}
                onMouseEnter={() => setActiveIndex(position)}
                onClick={() => choose(good)}
                className={`cursor-pointer px-3 py-1.5 text-sm ${
                  good.id === active?.id ? "bg-white/15 text-white" : "text-white/85"
                }`}
              >
                {good.name}
                {good.leftMilli === null ? null : (
                  <span className="text-white/55"> — {formatQuantity(good.leftMilli, good.unit)} left</span>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {error ? <p className="text-xs text-amber-200">{error}</p> : null}
    </div>
  );
}

/** Text input for one product row. Has an accessible name because the row has no visible label on small screens. */
function LineInput({
  ariaLabel,
  error,
  ...inputProps
}: ComponentPropsWithRef<"input"> & { ariaLabel: string; error?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <input
        aria-label={ariaLabel}
        aria-invalid={error ? true : undefined}
        className={`${inputClass} py-1.5`}
        {...inputProps}
      />
      {error ? <p className="text-xs text-amber-200">{error}</p> : null}
    </div>
  );
}

/**
 * The unit of one product row. It follows the product name, so there is nothing to pick. Where the
 * good can be counted two ways it is a button that switches between them, for selling a ton of rice
 * rather than 1000 kgs. A dash means the name does not match a good yet.
 */
function UnitField({
  index,
  unit,
  options,
  onToggle,
}: {
  index: number;
  unit: string;
  options: readonly string[];
  onToggle: (index: number) => void;
}) {
  const other = options.find((option) => option !== unit);
  if (!other) {
    return (
      <p className="py-1.5 text-sm text-white/80">
        <span className="text-white/60 md:hidden">Unit: </span>
        {unit || <span className="text-white/40">—</span>}
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onToggle(index)}
      aria-label={`Product ${index + 1} is counted in ${unit}. Count it in ${other} instead.`}
      title={`Count in ${other} instead`}
      className="flex items-center justify-between gap-1 rounded-lg border border-dashed border-white/25 px-2 py-1.5 text-sm text-white transition-colors hover:border-white/50 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-amber-300"
    >
      {unit}
      <span aria-hidden="true" className="text-xs text-white/50">
        ⇄
      </span>
    </button>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-white/80">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function Receipt({
  sale,
  currency,
  onNewSale,
  onPrint,
}: {
  sale: SaleRecord;
  currency: string;
  onNewSale: () => void;
  onPrint: () => void;
}) {
  return (
    <section aria-labelledby="receipt-title" className="rounded-xl border border-teal-300/40 bg-teal-400/10 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-200">Sale complete</p>
          <h2 id="receipt-title" className="mt-1 text-xl font-semibold">
            {sale.invoiceNo}
          </h2>
          <p className="mt-1 text-sm text-white/80">{formatDateTime(sale.soldAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onPrint} className={`${primaryButtonClass} sm:w-auto`}>
            Print invoice
          </button>
          <button
            type="button"
            onClick={onNewSale}
            className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            New sale
          </button>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-white/70">Customer</dt>
          <dd>{sale.customerName}</dd>
        </div>
        <div>
          <dt className="text-xs text-white/70">Phone</dt>
          <dd>{sale.customerPhone ?? "Not given"}</dd>
        </div>
        <div>
          <dt className="text-xs text-white/70">Seller</dt>
          <dd>{sale.sellerName}</dd>
        </div>
      </dl>

      <table className="mt-4 w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-white/20 text-[11px] uppercase tracking-wide text-white/60">
            <th scope="col" className="py-2 font-medium">Product</th>
            <th scope="col" className="py-2 font-medium">Quantity</th>
            <th scope="col" className="py-2 text-right font-medium">Price</th>
            <th scope="col" className="py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((item, index) => (
            <tr key={`${item.name}-${index}`} className="border-b border-white/10">
              <td className="py-2">{item.name}</td>
              <td className="py-2 tabular-nums">{formatQuantity(item.quantityMilli, item.unit)}</td>
              <td className="py-2 text-right tabular-nums">
                {formatMoney(item.unitPriceMinor, currency)} / {item.unit}
              </td>
              <td className="py-2 text-right tabular-nums">{formatMoney(item.lineTotalMinor, currency)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={3} className="pt-3 text-right text-sm font-normal text-white/80">
              Subtotal
            </th>
            <td className="pt-3 text-right tabular-nums">{formatMoney(sale.subtotalMinor, currency)}</td>
          </tr>
          <tr>
            <th scope="row" colSpan={3} className="text-right text-sm font-normal text-white/80">
              VAT ({sale.vatPercent}%)
            </th>
            <td className="text-right tabular-nums">{formatMoney(sale.vatMinor, currency)}</td>
          </tr>
          <tr>
            <th scope="row" colSpan={3} className="pt-2 text-right text-sm font-semibold">
              Total
            </th>
            <td className="pt-2 text-right text-lg font-semibold tabular-nums">
              {formatMoney(sale.totalMinor, currency)}
            </td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

/**
 * Printable invoice. Hidden on screen; the print styles in globals.css show only this block when printing.
 * Colours are fixed to black on white so the invoice prints cleanly on paper.
 */
function Invoice({ sale, business }: { sale: SaleRecord; business: Business }) {
  const currency = business.currency;
  return (
    <div id="invoice-print" className="hidden bg-white p-8 text-sm text-black print:block">
      <header className="flex items-start justify-between gap-6 border-b border-black pb-4">
        <div>
          <p className="text-xl font-bold">{business.name}</p>
          <p>{businessTypeLabel(business.type)}</p>
          {business.address ? <p>{business.address}</p> : null}
          {business.phone ? <p>{business.phone}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold tracking-wide">INVOICE</p>
          <p>No. {sale.invoiceNo}</p>
          <p>{formatDateTime(sale.soldAt)}</p>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="font-semibold">Bill to</p>
          <p>{sale.customerName}</p>
          {sale.customerPhone ? <p>{sale.customerPhone}</p> : null}
        </div>
        <div className="text-right">
          <p className="font-semibold">Served by</p>
          <p>{sale.sellerName}</p>
        </div>
      </div>

      <table className="mt-6 w-full border-collapse">
        <thead>
          <tr className="border-b border-black text-left">
            <th scope="col" className="py-1 font-semibold">#</th>
            <th scope="col" className="py-1 font-semibold">Product</th>
            <th scope="col" className="py-1 text-right font-semibold">Qty</th>
            <th scope="col" className="py-1 text-right font-semibold">Unit price</th>
            <th scope="col" className="py-1 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((item, index) => (
            <tr key={`${item.name}-${index}`} className="border-b border-black/20">
              <td className="py-1">{index + 1}</td>
              <td className="py-1">{item.name}</td>
              <td className="py-1 text-right">{formatQuantity(item.quantityMilli, item.unit)}</td>
              <td className="py-1 text-right">
                {formatMoney(item.unitPriceMinor, currency)} / {item.unit}
              </td>
              <td className="py-1 text-right">{formatMoney(item.lineTotalMinor, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ml-auto mt-4 w-64 space-y-1">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatMoney(sale.subtotalMinor, currency)}</span>
        </div>
        <div className="flex justify-between">
          <span>VAT ({sale.vatPercent}%)</span>
          <span>{formatMoney(sale.vatMinor, currency)}</span>
        </div>
        <div className="flex justify-between border-t border-black pt-1 text-base font-bold">
          <span>Total</span>
          <span>{formatMoney(sale.totalMinor, currency)}</span>
        </div>
      </div>

      <p className="mt-10 text-center text-xs">Thank you for your purchase.</p>
    </div>
  );
}
