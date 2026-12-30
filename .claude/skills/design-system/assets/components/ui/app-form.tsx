"use client";

import { createFormHook, createFormHookContexts, useSelector } from "@tanstack/react-form";
import { type ComponentProps } from "react";
import { Button } from "./button";
import { DateInput } from "./date";
import { Checkbox, CodeInput, Field, Input, RadioGroup, SegmentedControl, Select, Switch, Textarea } from "./form";

const { fieldContext, formContext, useFieldContext, useFormContext } = createFormHookContexts();

type Labelled = { label: string; help?: string };

/** The bound field, and its first error once it has been left or the form sent. */
function useBound<Value>() {
  const field = useFieldContext<Value>();
  const tried = useSelector(field.form.store, (state) => state.submissionAttempts > 0);
  const meta = useSelector(field.store, (state) => state.meta);
  // A validator function gives a string, and a schema gives an object with a message.
  const first = meta.errors[0] as string | { message: string } | undefined;
  const error = tried || meta.isBlurred ? (typeof first === "object" ? first.message : first) : undefined;
  return { field, error };
}

function TextField({ label, help, ...props }: Labelled & Omit<ComponentProps<typeof Input>, "value" | "onValueChange">) {
  const { field, error } = useBound<string>();
  return (
    <Field label={label} help={help} error={error}>
      <Input {...props} name={field.name} value={field.state.value} onValueChange={(value) => field.handleChange(value)} onBlur={field.handleBlur} />
    </Field>
  );
}

function TextareaField({ label, help, ...props }: Labelled & Omit<ComponentProps<typeof Textarea>, "value" | "onValueChange">) {
  const { field, error } = useBound<string>();
  return (
    <Field label={label} help={help} error={error}>
      <Textarea {...props} name={field.name} value={field.state.value} onValueChange={(value) => field.handleChange(value)} onBlur={field.handleBlur} />
    </Field>
  );
}

function SelectField({ label, help, items, placeholder }: Labelled & { items: string[]; placeholder?: string }) {
  const { field, error } = useBound<string>();
  return (
    <Field label={label} help={help} error={error}>
      {/* Left when the list closes. Opening it takes focus off the trigger, which isn't leaving. */}
      <Select name={field.name} label={label} items={items} placeholder={placeholder} value={field.state.value} onValueChange={field.handleChange} onClose={field.handleBlur} />
    </Field>
  );
}

function CodeField({ label, help, length }: Labelled & { length?: number }) {
  const { field, error } = useBound<string>();
  return (
    <Field label={label} help={help} error={error}>
      <CodeInput name={field.name} length={length} invalid={!!error} value={field.state.value} onValueChange={(value) => field.handleChange(value)} onBlur={field.handleBlur} />
    </Field>
  );
}

function DateField({ label, help }: Labelled) {
  const { field, error } = useBound<string>();
  return (
    <Field label={label} help={help} error={error}>
      <DateInput className="w-full" label={label} name={field.name} value={field.state.value || null} onValueChange={(value) => field.handleChange(value ?? "")} onBlur={field.handleBlur} />
    </Field>
  );
}

/** For choices that carry their own labels: the error sits on a reserved line underneath. */
function Choice({ error, children }: { error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      {children}
      <p role="alert" className="h-4 text-xs leading-4 text-destructive">{error}</p>
    </div>
  );
}

function CheckboxField({ label }: { label: string }) {
  const { field, error } = useBound<boolean>();
  return (
    <Choice error={error}>
      <Checkbox label={label} name={field.name} checked={field.state.value} onCheckedChange={(on) => field.handleChange(on === true)} onBlur={field.handleBlur} />
    </Choice>
  );
}

function SwitchField({ label }: { label: string }) {
  const { field, error } = useBound<boolean>();
  return (
    <Choice error={error}>
      <label className="flex items-center justify-between gap-2">
        {label}
        <Switch name={field.name} checked={field.state.value} onCheckedChange={(on) => field.handleChange(on)} onBlur={field.handleBlur} />
      </label>
    </Choice>
  );
}

function RadioField({ label, options }: { label: string; options: string[] }) {
  const { field, error } = useBound<string>();
  return (
    <Choice error={error}>
      <RadioGroup label={label} name={field.name} options={options} value={field.state.value} onValueChange={(value) => field.handleChange(String(value))} onBlur={field.handleBlur} />
    </Choice>
  );
}

function SegmentedField({ label, items }: { label: string; items: string[] }) {
  const { field, error } = useBound<string>();
  return (
    <Choice error={error}>
      <SegmentedControl label={label} items={items} value={field.state.value} onValueChange={(value) => field.handleChange(String(value))} />
    </Choice>
  );
}

/** Stays pending until `onSubmit` settles. */
function SubmitButton({ children }: { children: React.ReactNode }) {
  const form = useFormContext();
  const sending = useSelector(form.store, (state) => state.isSubmitting);
  return (
    <Button type="submit" loading={sending}>
      {children}
    </Button>
  );
}

/**
 * TanStack Form with the house inputs already bound:
 * `<form.AppField name="email">{(field) => <field.TextField label="Email" />}</form.AppField>`
 */
export const { useAppForm, withForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, TextareaField, SelectField, DateField, CodeField, CheckboxField, SwitchField, RadioField, SegmentedField },
  formComponents: { SubmitButton },
});
