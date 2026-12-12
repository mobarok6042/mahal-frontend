import type { ComponentPropsWithRef } from "react";

export const inputClass =
  "w-full rounded-lg border border-white/25 bg-black/20 px-3 py-2 text-sm text-white placeholder:text-white/40 focus-visible:border-amber-300 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-amber-300 disabled:opacity-60";

export const primaryButtonClass =
  "w-full rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 shadow transition-colors hover:bg-teal-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-60";

type TextFieldProps = ComponentPropsWithRef<"input"> & {
  id: string;
  label: string;
  error?: string;
};

/** Labelled input that announces its validation message to screen readers. */
export function TextField({ id, label, error, ...inputProps }: TextFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-white/80">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={inputClass}
        {...inputProps}
      />
      {error ? (
        <p id={errorId} className="text-xs text-amber-200">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type SelectFieldProps = ComponentPropsWithRef<"select"> & {
  id: string;
  label: string;
  error?: string;
  options: readonly { value: string; label: string }[];
  placeholder?: string;
};

/** Labelled select with the same look and error handling as TextField. */
export function SelectField({
  id,
  label,
  error,
  options,
  placeholder,
  ...selectProps
}: SelectFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-white/80">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`${inputClass} [&>option]:bg-slate-900`}
        {...selectProps}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={errorId} className="text-xs text-amber-200">
          {error}
        </p>
      ) : null}
    </div>
  );
}
