"use client";

import { useState } from "react";
import { inputClass } from "@/components/shared/ui";

const NEW = "__new__";

/**
 * Parent account picker: a normal dropdown of the existing parents, plus
 * "No parent" and "New parent…" (which reveals a box to type the name).
 * A plain <select> works in every browser, unlike the native suggestion list
 * of a text input, which only offers names matching what's already typed.
 *
 * Give it a `key` that changes with the account being edited, so the
 * "typing a new name" state resets when you switch accounts.
 */
export default function ParentSelect({
  value,
  parents,
  onChange,
}: {
  value: string;
  parents: string[];
  onChange: (parent: string) => void;
}) {
  const [creating, setCreating] = useState(false);
  // A name that isn't one of the saved parents yet is also "new"
  const typingNew = creating || (value !== "" && !parents.includes(value));
  // While typing, the half-typed name shouldn't appear as its own option
  const options = typingNew ? parents.filter((p) => p !== value) : parents;

  return (
    <>
      <select
        className={inputClass}
        value={typingNew ? NEW : value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === NEW) {
            setCreating(true);
            onChange("");
          } else {
            setCreating(false);
            onChange(v);
          }
        }}
      >
        <option value="">No parent</option>
        {options.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
        <option value={NEW}>New parent…</option>
      </select>
      {typingNew && (
        <input
          className={inputClass}
          autoFocus={creating}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Name of the new parent account"
        />
      )}
    </>
  );
}
