"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SelectField, TextField, primaryButtonClass } from "@/components/text-field";
import { formatDayKey, formatMoney } from "@/lib/dashboard";
import {
  EXPENSE_CATEGORY_OPTIONS,
  categoryLabel,
  createExpense,
  expenseFormSchema,
  fetchExpenses,
  type ExpenseFormValues,
  type ExpenseRecord,
} from "@/lib/expenses";

const cardClass = "rounded-xl border border-white/15 bg-black/20 p-4";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70";

/** Today's date in the same UTC day the dashboard uses for business dates. */
function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Form to record what the shop spent, with the latest expenses below it. */
export default function ExpenseCenter({ currency, onSaved }: { currency: string; onSaved?: () => void }) {
  const [recent, setRecent] = useState<ExpenseRecord[] | null>(null);
  const [recentFailed, setRecentFailed] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: { title: "", category: "", amount: "", date: todayKey(), note: "" },
  });

  useEffect(() => {
    let cancelled = false;
    fetchExpenses()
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
    fetchExpenses()
      .then(setRecent)
      .catch(() => setRecentFailed(true));
  }

  async function onSubmit(values: ExpenseFormValues) {
    setServerError(null);
    setSaved(null);
    const result = await createExpense(values);

    if (result.ok) {
      setSaved(`Saved ${result.expense.title}: ${formatMoney(result.expense.amountMinor, currency)}.`);
      // Keep the category and date, since they are often the same for several expenses in a row.
      reset({ title: "", category: values.category, amount: "", date: values.date, note: "" });
      loadRecent();
      onSaved?.();
      return;
    }

    if (result.status === 400 && result.error.fields) {
      for (const [field, messages] of Object.entries(result.error.fields)) {
        setError(field as keyof ExpenseFormValues, { message: messages[0] });
      }
      return;
    }
    setServerError(
      result.status === 401 ? "Your session has ended. Sign in again." : "We could not save this expense. Try again.",
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="record-expense-title" className={cardClass}>
        <h2 id="record-expense-title" className={labelClass}>
          Record an expense
        </h2>

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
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
            <TextField
              id="expense-title"
              label="What was it for?"
              autoComplete="off"
              placeholder="May shop rent"
              error={errors.title?.message}
              {...register("title")}
            />
          </div>
          <SelectField
            id="expense-category"
            label="Category"
            placeholder="Choose a category"
            options={EXPENSE_CATEGORY_OPTIONS}
            error={errors.category?.message}
            {...register("category")}
          />
          <TextField
            id="expense-amount"
            label={`Amount (${currency})`}
            inputMode="decimal"
            placeholder="0.00"
            error={errors.amount?.message}
            {...register("amount")}
          />
          <TextField
            id="expense-date"
            label="Date paid"
            type="date"
            error={errors.date?.message}
            {...register("date")}
          />
          <div className="md:col-span-2">
            <TextField
              id="expense-note"
              label="Note (optional)"
              autoComplete="off"
              error={errors.note?.message}
              {...register("note")}
            />
          </div>
          <div className="md:col-span-2">
            <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
              {isSubmitting ? "Saving…" : "Save expense"}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="recent-expense-list-title" className={cardClass}>
        <h2 id="recent-expense-list-title" className={labelClass}>
          Recent expenses
        </h2>
        {recentFailed ? (
          <p role="alert" className="mt-2 text-sm text-amber-100">
            Could not load recent expenses.
          </p>
        ) : recent === null ? (
          <p className="mt-2 text-sm text-white/70">Loading expenses…</p>
        ) : recent.length === 0 ? (
          <p className="mt-2 text-sm text-white/70">No expenses recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10">
            {recent.map((expense) => (
              <li key={expense.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{expense.title}</p>
                  <p className="text-xs text-white/70">
                    {categoryLabel(expense.category)} · {formatDayKey(expense.businessDate, "long")}
                    {expense.note ? ` · ${expense.note}` : ""}
                  </p>
                </div>
                <p className="shrink-0 tabular-nums">{formatMoney(expense.amountMinor, currency)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
