import type { ConsoleApi } from "./console";

// FICTIONAL. This UI fixture authorises no backend requests.
const demoOperator = "operator@example.test";

const content = {
  desk: { heading: "Shop Desk", detail: "Start a conversation to capture a new enquiry." },
  records: { heading: "No records yet", detail: "Contacts and opportunities will appear here." },
  approvals: { heading: "You’re all caught up", detail: "Requests awaiting your approval will appear here." },
  today: { heading: "Nothing due today", detail: "Follow-ups and the morning digest will appear here." },
};

export const mockConsoleApi: ConsoleApi = {
  async operatorAccess(email) {
    return email.trim().toLowerCase() === demoOperator;
  },
  async tabContent(tab) {
    return content[tab];
  },
};
