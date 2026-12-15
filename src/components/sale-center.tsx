"use client";

import { useEffect, useState, type ComponentPropsWithRef } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TextField, inputClass, primaryButtonClass } from "@/components/text-field";
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/dashboard";
import {
  SALE_MAX_LINES,
  createSale,
  fetchSales,
  nowLocalDateTime,
  saleFormSchema,
  saleLineTotalMinor,
  type SaleFormValues,
  type SaleRecord,
} from "@/lib/sales";

const cardClass = "rounded-xl border border-white/15 bg-black/20 p-4";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70";
/** Product row layout: name, quantity, unit, unit price, line total, remove. Columns stack on small screens. */
const LINE_GRID = "md:grid-cols-[minmax(0,2.4fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)_auto]";

const EMPTY_LINE = { name: "", quantity: "", unit: "", unitPrice: "" };

function emptyForm(sellerName = ""): SaleFormValues {
  const { date, time } = nowLocalDateTime();
  return {
    customerName: "",
    customerPhone: "",
    sellerName,
    soldDate: date,
    soldTime: time,
    items: [{ ...EMPTY_LINE }],
  };
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Point-of-sale form: customer, sale details and products, then a receipt after saving. */
export default function SaleCenter({ currency }: { currency: string }) {
  const [receipt, setReceipt] = useState<SaleRecord | null>(null);
  const [recent, setRecent] = useState<SaleRecord[] | null>(null);
  const [recentFailed, setRecentFailed] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<SaleFormValues>({
    resolver: zodResolver(saleFormSchema),
    defaultValues: emptyForm(),
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const lines = useWatch({ control, name: "items" }) ?? [];
  const totalMinor = lines.reduce(
    (sum, line) => sum + saleLineTotalMinor(line?.quantity ?? "", line?.unitPrice ?? ""),
    0,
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
    return () => {
      cancelled = true;
    };
  }, []);

  function loadRecent() {
    setRecentFailed(false);
    fetchSales()
      .then(setRecent)
      .catch(() => setRecentFailed(true));
  }

  async function onSubmit(values: SaleFormValues) {
    setServerError(null);
    const result = await createSale(values);

    if (result.ok) {
      setReceipt(result.sale);
      reset(emptyForm(values.sellerName));
      loadRecent();
      return;
    }

    if (result.status === 400 && result.error.fields) {
      for (const [field, messages] of Object.entries(result.error.fields)) {
        if (field === "soldAt") {
          setError("soldTime", { message: messages[0] });
        } else if (field === "items") {
          setError("items", { message: messages[0] });
        } else {
          setError(field as "customerName" | "customerPhone" | "sellerName", { message: messages[0] });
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
      {receipt ? <Receipt sale={receipt} currency={currency} onNewSale={() => setReceipt(null)} /> : null}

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

          <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <legend className="col-span-full mb-1 text-xs font-semibold text-white/80">Customer</legend>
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

          <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <legend className="col-span-full mb-1 text-xs font-semibold text-white/80">Sale details</legend>
            <TextField
              id="sale-seller"
              label="Seller's name"
              autoComplete="off"
              error={errors.sellerName?.message}
              {...register("sellerName")}
            />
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
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-xs font-semibold text-white/80">Products</legend>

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
                <LineInput
                  ariaLabel={`Product ${index + 1} name`}
                  placeholder="Product name"
                  error={errors.items?.[index]?.name?.message}
                  {...register(`items.${index}.name`)}
                />
                <LineInput
                  ariaLabel={`Product ${index + 1} quantity`}
                  inputMode="decimal"
                  placeholder="Qty"
                  error={errors.items?.[index]?.quantity?.message}
                  {...register(`items.${index}.quantity`)}
                />
                <LineInput
                  ariaLabel={`Product ${index + 1} unit`}
                  placeholder="Unit"
                  error={errors.items?.[index]?.unit?.message}
                  {...register(`items.${index}.unit`)}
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
                className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-40"
              >
                Add product
              </button>
            </div>
          </fieldset>

          <div className="flex flex-col gap-4 border-t border-white/15 pt-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs text-white/70">{countLabel(fields.length, "product", "products")}</p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70">Total</p>
              <p className="text-3xl font-semibold tabular-nums">{formatMoney(totalMinor, currency)}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => reset(emptyForm(getValues("sellerName")))}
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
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

function Receipt({
  sale,
  currency,
  onNewSale,
}: {
  sale: SaleRecord;
  currency: string;
  onNewSale: () => void;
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
        <button
          type="button"
          onClick={onNewSale}
          className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        >
          New sale
        </button>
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
            <th scope="row" colSpan={3} className="pt-3 text-right text-sm font-semibold">
              Total
            </th>
            <td className="pt-3 text-right text-lg font-semibold tabular-nums">
              {formatMoney(sale.totalMinor, currency)}
            </td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
