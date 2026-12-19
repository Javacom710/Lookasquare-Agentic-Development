import type { ReferenceDraft, ReferenceItem } from "../inbox";

export const tabs = [
  { id: "desk", label: "Desk" },
  { id: "records", label: "Records" },
  { id: "approvals", label: "Approvals" },
  { id: "today", label: "Today" },
] as const;

export type Tab = (typeof tabs)[number]["id"];

export interface InboxApi {
  listReferences(): Promise<ReferenceItem[]>;
  /** Saves once per idempotency key: a double tap or a retry never saves twice. */
  saveReference(draft: ReferenceDraft & { idempotencyKey: string }): Promise<ReferenceItem>;
}

export interface ConsoleApi extends InboxApi {
  operatorAccess(email: string): Promise<boolean>;
  tabContent(tab: Tab): Promise<{ heading: string; detail: string }>;
}
