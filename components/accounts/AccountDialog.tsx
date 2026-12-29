"use client";

import { useEffect, useId, useState } from "react";
import { Eye, EyeOff, Save } from "lucide-react";
import type { Account } from "@/lib/utils/use-saved-accounts";
import {
  Label,
  PrimaryButton,
  RegionSelect,
  SecondaryButton,
  inputClass,
} from "@/components/shared/ui";
import ParentSelect from "./ParentSelect";

export type AccountChanges = Omit<Account, "id">;

/**
 * Add or edit one account. Nothing is saved until the submit button;
 * Cancel, Escape and clicking outside discard it.
 */
export default function AccountDialog({
  title,
  submitLabel,
  account,
  others,
  parents,
  onSave,
  onCancel,
}: {
  title: string;
  submitLabel: string;
  /** Values to start from (a blank account when adding) */
  account: Omit<Account, "id"> & { id?: string };
  /** Every OTHER saved account, used to refuse an account that is already in the list */
  others: Account[];
  parents: string[];
  onSave: (changes: AccountChanges) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState({
    parent: account.parent ?? "",
    name: account.name,
    accountId: account.accountId,
    passcode: account.passcode,
    region: account.region,
    tam: account.tam ?? "",
  });
  const titleId = useId();
  const [showPasscode, setShowPasscode] = useState(false);
  const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const id = draft.accountId.trim();
  const duplicate = id
    ? others.find((a) => a.accountId.trim() === id && a.region === draft.region)
    : undefined;
  const problem = !id
    ? "Account ID can't be empty."
    : duplicate
      ? `This account is already in the list as “${duplicate.name.trim() || duplicate.accountId}”.`
      : "";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          if (problem) return;
          onSave({
            parent: draft.parent.trim(),
            name: draft.name.trim(),
            accountId: id,
            passcode: draft.passcode.trim(),
            region: draft.region,
            tam: draft.tam.trim(),
          });
        }}
      >
        <h2 id={titleId} className="text-lg font-bold text-black">
          {title}
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Label label="Parent Account (optional)">
            <ParentSelect
              value={draft.parent}
              parents={parents}
              onChange={(v) => set("parent", v)}
            />
          </Label>
          <Label label="Name (optional)">
            <input
              className={inputClass}
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. customer or app name"
              autoFocus
            />
          </Label>
          <Label label="Account ID">
            <input
              className={inputClass}
              value={draft.accountId}
              onChange={(e) => set("accountId", e.target.value)}
              autoComplete="off"
              aria-invalid={!!problem}
            />
          </Label>
          <Label label="Passcode">
            <div className="relative">
              <input
                className={`${inputClass} pr-12`}
                type={showPasscode ? "text" : "password"}
                value={draft.passcode}
                onChange={(e) => set("passcode", e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                title={showPasscode ? "Hide passcode" : "Show passcode"}
                onClick={() => setShowPasscode((v) => !v)}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-gray-500 hover:text-black"
              >
                {showPasscode ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Label>
          <Label label="Region">
            <RegionSelect value={draft.region} onChange={(r) => set("region", r)} />
          </Label>
          <Label label="TAM (optional)">
            <input
              className={inputClass}
              value={draft.tam}
              onChange={(e) => set("tam", e.target.value)}
              placeholder="Account manager who owns it"
            />
          </Label>
        </div>

        {/* Shown only once something has been typed, so a fresh form isn't red */}
        {problem && (draft.accountId !== "" || account.accountId !== "") && (
          <p className="mt-3 text-sm text-red-600">{problem}</p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={!!problem}>
            <Save size={18} />
            {submitLabel}
          </PrimaryButton>
        </div>
      </form>
    </div>
  );
}
