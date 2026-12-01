import React from 'react';
import { cn } from '@/utils/formatters';

interface FieldWrapperProps {
  id: string;
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FieldWrapper({
  id,
  label,
  error,
  hint,
  required,
  children,
  className,
}: FieldWrapperProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-red-600">*</span>}
        </label>
      )}
      {children}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ id, label, error, hint, required, className, ...props }, ref) => {
    const fieldId = id || React.useId();
    return (
      <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={required}>
        <input
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          className={cn(
            'h-9 w-full rounded-md border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors',
            error ? 'border-red-400 focus:border-red-600' : 'border-slate-300 focus:border-blue-700',
            'disabled:bg-slate-100 disabled:text-slate-500',
            className,
          )}
          {...props}
        />
      </FieldWrapper>
    );
  },
);
Input.displayName = 'Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ id, label, error, hint, required, className, children, ...props }, ref) => {
    const fieldId = id || React.useId();
    return (
      <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={required}>
        <select
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          className={cn(
            'h-9 w-full rounded-md border bg-white px-2.5 text-sm text-slate-900 transition-colors',
            error ? 'border-red-400 focus:border-red-600' : 'border-slate-300 focus:border-blue-700',
            'disabled:bg-slate-100 disabled:text-slate-500',
            className,
          )}
          {...props}
        >
          {children}
        </select>
      </FieldWrapper>
    );
  },
);
Select.displayName = 'Select';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ id, label, error, hint, required, className, ...props }, ref) => {
    const fieldId = id || React.useId();
    return (
      <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={required}>
        <textarea
          ref={ref}
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          className={cn(
            'min-h-[84px] w-full rounded-md border bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors',
            error ? 'border-red-400 focus:border-red-600' : 'border-slate-300 focus:border-blue-700',
            'disabled:bg-slate-100 disabled:text-slate-500',
            className,
          )}
          {...props}
        />
      </FieldWrapper>
    );
  },
);
Textarea.displayName = 'Textarea';
