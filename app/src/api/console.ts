export const tabs = [
  { id: "desk", label: "Desk" },
  { id: "records", label: "Records" },
  { id: "approvals", label: "Approvals" },
  { id: "today", label: "Today" },
] as const;

export type Tab = (typeof tabs)[number]["id"];

export interface ConsoleApi {
  operatorAccess(email: string): Promise<boolean>;
  tabContent(tab: Tab): Promise<{ heading: string; detail: string }>;
}
