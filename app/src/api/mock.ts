import type { ConsoleApi } from "./console";
import { normaliseUrl, referenceKind, validateDraft, type ReferenceItem } from "../inbox";

// FICTIONAL. This UI fixture authorises no backend requests.
const demoOperator = "operator@example.test";

const content = {
  desk: { heading: "Shop Desk", detail: "Start a conversation to capture a new enquiry." },
  records: { heading: "No records yet", detail: "Contacts and opportunities will appear here." },
  approvals: { heading: "You’re all caught up", detail: "Requests awaiting your approval will appear here." },
  today: { heading: "Nothing due today", detail: "Follow-ups and the morning digest will appear here." },
};

export function createMockConsoleApi(): ConsoleApi {
  const references = new Map<string, ReferenceItem>();
  return {
    async operatorAccess(email) {
      return email.trim().toLowerCase() === demoOperator;
    },
    async tabContent(tab) {
      return content[tab];
    },
    async listReferences() {
      return [...references.values()].reverse();
    },
    async saveReference(draft) {
      const existing = references.get(draft.idempotencyKey);
      if (existing) return existing;
      const problem = validateDraft(draft);
      const kind = referenceKind(draft);
      if (problem || !kind) throw new Error(problem ?? "Nothing to save.");
      const item: ReferenceItem = {
        id: `fictional-${references.size + 1}`,
        kind,
        label: draft.file?.name ?? (draft.url ? normaliseUrl(draft.url) ?? draft.url : draft.note?.trim() ?? ""),
        note: draft.note?.trim() || null,
        useFor: [...draft.useFor],
        status: "new",
        createdAt: new Date().toISOString(),
      };
      references.set(draft.idempotencyKey, item);
      return item;
    },
  };
}

export const mockConsoleApi: ConsoleApi = createMockConsoleApi();
