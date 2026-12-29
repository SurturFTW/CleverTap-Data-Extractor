"use client";

import { useCallback, useMemo } from "react";
import type { Region } from "@/lib/clevertap/types";
import { usePersistentState } from "./use-persistent-state";

export type Account = {
  id: string;
  name: string;
  /** Technical Account Manager who owns this account (used by the TAM tracker) */
  tam?: string;
  /** Parent account this one belongs to; the TAM tracker groups accounts under it */
  parent?: string;
  accountId: string;
  passcode: string;
  region: Region;
};

export const newAccountId = () => Math.random().toString(36).slice(2);

export const blankAccount = (): Account => ({
  id: newAccountId(),
  name: "",
  accountId: "",
  passcode: "",
  region: "in1",
});

/** Stands in for "no account selected" when the saved list is empty. */
export const NO_ACCOUNT: Account = {
  id: "",
  name: "",
  accountId: "",
  passcode: "",
  region: "in1",
};

/** Older versions saved an empty placeholder account; it carries no information. */
const isBlank = (a: Account) => !a.name.trim() && !a.accountId.trim() && !a.passcode.trim();

/**
 * The CleverTap accounts saved in this browser. The ORDER of this list is the
 * order shown everywhere: the account pickers and the TAM tracker.
 */
export function useSavedAccounts() {
  const [raw, setRaw, loaded] = usePersistentState<Account[]>("ct.accounts", []);
  const accounts = useMemo(() => raw.filter((a) => !isBlank(a)), [raw]);
  // Writes start from the cleaned list, so legacy blank entries drop out on the next save
  const setAccounts = useCallback(
    (v: Account[] | ((prev: Account[]) => Account[])) =>
      setRaw((prev) => {
        const clean = prev.filter((a) => !isBlank(a));
        return typeof v === "function" ? v(clean) : v;
      }),
    [setRaw],
  );
  return [accounts, setAccounts, loaded] as const;
}

/** The account list plus every operation on it (add, change, delete, reorder). */
export function useAccountList() {
  const [accounts, setAccounts, loaded] = useSavedAccounts();

  const add = useCallback(
    (a: Omit<Account, "id">) => setAccounts((prev) => [...prev, { ...a, id: newAccountId() }]),
    [setAccounts],
  );
  const update = useCallback(
    (id: string, p: Partial<Account>) =>
      setAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, ...p } : a))),
    [setAccounts],
  );
  const remove = useCallback(
    (id: string) => setAccounts((prev) => prev.filter((a) => a.id !== id)),
    [setAccounts],
  );
  /** Swaps an account with its neighbour: -1 moves it up the list, +1 down. */
  const move = useCallback(
    (id: string, dir: -1 | 1) =>
      setAccounts((prev) => {
        const i = prev.findIndex((a) => a.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= prev.length) return prev;
        const next = [...prev];
        [next[i], next[j]] = [next[j], next[i]];
        return next;
      }),
    [setAccounts],
  );
  /** Drag and drop: puts `fromId` where `toId` is. */
  const reorder = useCallback(
    (fromId: string, toId: string) =>
      setAccounts((prev) => {
        const from = prev.findIndex((a) => a.id === fromId);
        const to = prev.findIndex((a) => a.id === toId);
        if (from < 0 || to < 0 || from === to) return prev;
        const next = [...prev];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      }),
    [setAccounts],
  );

  return { accounts, loaded, add, update, remove, move, reorder };
}
