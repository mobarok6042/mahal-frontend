"use client";

import Image from "next/image";
import { useEffect, useState, type ChangeEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SelectField, TextField, primaryButtonClass } from "@/components/text-field";
import { formatDateTime, formatMoney, formatQuantity } from "@/lib/dashboard";
import { PRODUCT_KIND_OPTIONS, UNIT_NOTE, unitsForKind } from "@/lib/units";
import type { PurchasePrefill } from "@/lib/goods";
import {
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  createPurchase,
  fetchPurchases,
  purchaseFormSchema,
  purchaseTotalMinor,
  type PurchaseFormValues,
  type PurchaseRecord,
} from "@/lib/purchases";

const cardClass = "rounded-xl border border-white/15 bg-black/20 p-4";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70";

/** Today's date in the same UTC day the dashboard uses for business dates. */
function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Form to record goods bought from a supplier, with the latest purchases below it.
 * `prefill` starts the form on a good already bought, for a new batch of it.
 */
export default function PurchaseCenter({
  currency,
  prefill,
}: {
  currency: string;
  prefill?: PurchasePrefill | null;
}) {
  const [recent, setRecent] = useState<PurchaseRecord[] | null>(null);
  const [recentFailed, setRecentFailed] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<PurchaseFormValues>({
    resolver: zodResolver(purchaseFormSchema),
    defaultValues: {
      name: prefill?.name ?? "",
      kind: prefill?.kind ?? "",
      quantity: "",
      unit: prefill?.unit ?? "",
      piecesPerBox: prefill?.piecesPerBox ?? "",
      unitPrice: "",
      date: todayKey(),
    },
  });

  const quantity = useWatch({ control, name: "quantity" });
  const unitPrice = useWatch({ control, name: "unitPrice" });
  const totalMinor = purchaseTotalMinor(quantity ?? "", unitPrice ?? "");

  // What the product is decides how it can be counted: grain by weight, liquid by volume, packages by the item.
  const kind = useWatch({ control, name: "kind" }) ?? "";
  // A box is only a quantity once the shop says how many pieces it holds.
  const byTheBox = (useWatch({ control, name: "unit" }) ?? "") === "boxes";
  const unitOptions = unitsForKind(kind).map((unit) => ({ value: unit, label: unit }));
  const kindField = register("kind");

  /** Picking a type replaces the unit list, so the unit is set again from the new list. */
  function handleKind(event: ChangeEvent<HTMLSelectElement>) {
    void kindField.onChange(event);
    const units = unitsForKind(event.target.value);
    // A liquid has only one unit, so it needs no choosing.
    setValue("unit", units.length === 1 ? units[0] : "", { shouldValidate: false });
    setValue("piecesPerBox", "", { shouldValidate: false });
  }

  useEffect(() => {
    let cancelled = false;
    fetchPurchases()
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
    fetchPurchases()
      .then(setRecent)
      .catch(() => setRecentFailed(true));
  }

  // Shows a thumbnail only for a photo that will pass validation.
  function handlePhoto(file: File | undefined) {
    setValue("photo", file, { shouldValidate: true });
    setPreview(null);
    if (!file || !(PHOTO_TYPES as readonly string[]).includes(file.type) || file.size > PHOTO_MAX_BYTES) return;
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function onSubmit(values: PurchaseFormValues) {
    setServerError(null);
    setSaved(null);
    const result = await createPurchase(values);

    if (result.ok) {
      setSaved(
        `Saved ${result.purchase.name}: ${formatMoney(result.purchase.totalMinor, currency)}.`,
      );
      // Keep the unit and date, since they are often the same across a delivery.
      reset({
        name: "",
        kind: values.kind,
        quantity: "",
        unit: values.unit,
        piecesPerBox: values.piecesPerBox,
        unitPrice: "",
        date: values.date,
        photo: undefined,
      });
      setPreview(null);
      setFileKey((n) => n + 1);
      loadRecent();
      return;
    }

    if (result.status === 400 && result.error.fields) {
      for (const [field, messages] of Object.entries(result.error.fields)) {
        setError(field as keyof PurchaseFormValues, { message: messages[0] });
      }
      return;
    }
    // 502 and 503 are photo problems, and the API's message says what to do (for example, save without a photo).
    const photoProblem = (result.status === 502 || result.status === 503) && result.error.message;
    setServerError(
      result.status === 401
        ? "Your session has ended. Sign in again."
        : photoProblem || "We could not save this purchase. Try again.",
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="record-purchase-title" className={cardClass}>
        <h2 id="record-purchase-title" className={labelClass}>
          Record a purchase
        </h2>
        {prefill ? (
          <p className="mt-2 text-sm text-white/80">
            A new batch of <span className="font-semibold text-white">{prefill.name}</span>. Enter what this
            delivery cost and how much of it arrived.
          </p>
        ) : null}

        <form
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {serverError ? (
            <p role="alert" className="rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100 md:col-span-2">
              {serverError}
            </p>
          ) : null}
          {saved ? (
            <p role="status" className="rounded-lg border border-teal-300/40 bg-teal-400/15 px-3 py-2 text-sm text-teal-50 md:col-span-2">
              {saved}
            </p>
          ) : null}

          <div className="md:col-span-2">
            <TextField id="purchase-name" label="Item name" autoComplete="off" error={errors.name?.message} {...register("name")} />
          </div>
          <SelectField
            id="purchase-kind"
            label="What is it?"
            placeholder="Choose a type"
            options={PRODUCT_KIND_OPTIONS}
            error={errors.kind?.message}
            {...kindField}
            onChange={handleKind}
          />
          <SelectField
            id="purchase-unit"
            label="Unit"
            placeholder={kind ? "Choose a unit" : "Choose a type first"}
            options={unitOptions}
            disabled={unitOptions.length === 0}
            error={errors.unit?.message}
            {...register("unit")}
          />
          {byTheBox ? (
            <TextField
              id="purchase-pieces-per-box"
              label="Pieces in a box"
              inputMode="numeric"
              placeholder="0"
              error={errors.piecesPerBox?.message}
              {...register("piecesPerBox")}
            />
          ) : null}
          <TextField
            id="purchase-quantity"
            label="Quantity"
            inputMode="decimal"
            placeholder="0"
            error={errors.quantity?.message}
            {...register("quantity")}
          />
          <TextField
            id="purchase-price"
            label={`Price per unit (${currency})`}
            inputMode="decimal"
            placeholder="0.00"
            error={errors.unitPrice?.message}
            {...register("unitPrice")}
          />
          <TextField
            id="purchase-date"
            label="Purchase date"
            type="date"
            error={errors.date?.message}
            {...register("date")}
          />
          <p className="text-xs text-white/60 md:col-span-2">{UNIT_NOTE}</p>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="purchase-photo" className="text-xs font-medium text-white/80">
              Photo (optional)
            </label>
            <div className="flex items-center gap-4">
              {preview ? (
                <Image
                  src={preview}
                  alt="Selected purchase photo"
                  width={80}
                  height={80}
                  unoptimized
                  className="h-20 w-20 rounded-lg border border-white/20 object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="grid h-20 w-20 place-items-center rounded-lg border border-dashed border-white/30 text-[11px] text-white/50"
                >
                  No photo
                </div>
              )}
              <input
                key={fileKey}
                id="purchase-photo"
                type="file"
                accept={PHOTO_TYPES.join(",")}
                aria-invalid={errors.photo ? true : undefined}
                aria-describedby={errors.photo ? "purchase-photo-error" : undefined}
                onChange={(event) => handlePhoto(event.target.files?.[0])}
                className="text-xs text-white/80 file:mr-3 file:rounded-md file:border-0 file:bg-white/15 file:px-3 file:py-1.5 file:text-white hover:file:bg-white/25"
              />
            </div>
            {errors.photo?.message ? (
              <p id="purchase-photo-error" className="text-xs text-amber-200">
                {errors.photo.message}
              </p>
            ) : null}
          </div>

          <p className="text-sm text-white/80 md:col-span-2">
            Total{" "}
            <span className="font-semibold tabular-nums text-white">
              {totalMinor !== null ? formatMoney(totalMinor, currency) : "—"}
            </span>
          </p>

          <div className="md:col-span-2">
            <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
              {isSubmitting ? "Saving…" : "Save purchase"}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="recent-purchases-title" className={cardClass}>
        <h2 id="recent-purchases-title" className={labelClass}>
          Recent purchases
        </h2>
        {recentFailed ? (
          <p role="alert" className="mt-2 text-sm text-amber-100">
            Could not load recent purchases.
          </p>
        ) : recent === null ? (
          <p className="mt-2 text-sm text-white/70">Loading purchases…</p>
        ) : recent.length === 0 ? (
          <p className="mt-2 text-sm text-white/70">No purchases recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10">
            {recent.map((purchase) => (
              <li key={purchase.id} className="flex items-center gap-3 py-2 text-sm">
                {purchase.photoUrl ? (
                  <Image
                    src={purchase.photoUrl}
                    alt={`Photo of ${purchase.name}`}
                    width={40}
                    height={40}
                    unoptimized
                    className="h-10 w-10 shrink-0 rounded-md border border-white/20 object-cover"
                  />
                ) : null}
                <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{purchase.name}</span>
                    <span className="block truncate text-xs text-white/70">
                      {formatQuantity(purchase.quantityMilli, purchase.unit)}
                      {purchase.piecesPerBox ? ` of ${purchase.piecesPerBox} pieces` : ""} at{" "}
                      {formatMoney(purchase.unitPriceMinor, currency)} per {purchase.unit} ·{" "}
                      {formatDateTime(purchase.createdAt)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatMoney(purchase.totalMinor, currency)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
