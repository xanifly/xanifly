import { Permission } from "xanos/permissions";

export const staffHiringPermission = new Permission({
  app: "staff-hiring",
  audience: "organization",
  permissions: [
    { key: "view", label: "View Hiring", description: "View job openings and applicants." },
    { key: "manage", label: "Manage Hiring", description: "Post jobs and move applicants across stages." },
    { key: "delete", label: "Delete Records", description: "Delete job openings or applicant records." },
  ] as const,
});
