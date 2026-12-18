import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { WorkspaceBranch } from "@/hooks";

export function formatIntegrationBranchName(
  branchId: string | undefined,
  branches: WorkspaceBranch[],
): string {
  if (!branchId || branchId === "all") return "All branches";
  return (
    branches.find((b) => String(b.id) === branchId)?.name ?? "All branches"
  );
}

export function IntegrationBranchSelect({
  value,
  onChange,
  branches,
  label = "Branch",
}: {
  value: string;
  onChange: (value: string) => void;
  branches: WorkspaceBranch[];
  label?: string;
}) {
  const selectedName = formatIntegrationBranchName(value, branches);

  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <Select value={value} onValueChange={(v) => v && onChange(v)}>
        <SelectTrigger className="w-full">
          <SelectValue>{selectedName}</SelectValue>
        </SelectTrigger>
        <SelectContent className="shadow-none">
          <SelectItem value="all">All branches</SelectItem>
          {branches.map((b) => (
            <SelectItem key={b.id} value={String(b.id)}>
              {b.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
