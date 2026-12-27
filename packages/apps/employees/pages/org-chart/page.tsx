import { Network, User } from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
} from "xanos/ui";
import { HrmEmployeeModel } from "../../db";

type OrgNode = {
  id: number;
  name: string;
  roleTitle: string;
  department: string | null;
  status: string;
  children: OrgNode[];
};

function NodeBranch({ node, depth = 0 }: { node: OrgNode; depth?: number }) {
  return (
    <div className={depth > 0 ? "ml-6 border-l pl-5 pt-3" : "pt-3"}>
      <div className="inline-flex min-w-56 items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <User className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{node.name}</div>
          <div className="truncate text-xs text-muted-foreground">
            {node.roleTitle}
            {node.department ? ` · ${node.department}` : ""}
          </div>
        </div>
        {node.children.length > 0 && (
          <Badge variant="secondary" className="text-[10px]">
            {node.children.length}
          </Badge>
        )}
      </div>
      {node.children.length > 0 && (
        <div className="flex flex-col">
          {node.children.map((child) => (
            <NodeBranch key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function HrmOrgChartPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const state = useSync(async () => {
    if (!orgId) return [] as OrgNode[];
    const rows = await HrmEmployeeModel.find({
      where: { organization: orgId },
      order: { name: "asc" },
    });
    const map = new Map<number, OrgNode>();
    for (const r of rows) {
      map.set(Number(r.id), {
        id: Number(r.id),
        name: String(r.name ?? ""),
        roleTitle: String(r.roleTitle ?? "Staff"),
        department: typeof r.department === "string" ? r.department : null,
        status: String(r.status ?? "active"),
        children: [],
      });
    }
    const roots: OrgNode[] = [];
    for (const r of rows) {
      const node = map.get(Number(r.id))!;
      const mgrId = r.managerId ? Number(r.managerId) : 0;
      if (mgrId && mgrId !== node.id && map.has(mgrId)) {
        map.get(mgrId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }, [orgId]);

  const roots = state.data ?? [];
  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Organization Chart"
        description="Reporting hierarchy built from each employee's assigned manager"
      />

      {roots.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Network /></EmptyMedia>
            <EmptyTitle>No employees to visualize</EmptyTitle>
            <EmptyDescription>
              Add employees and set &quot;Reports To&quot; to build your org chart.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="py-0">
          <CardContent className="overflow-x-auto p-5">
            {roots.map((root) => (
              <NodeBranch key={root.id} node={root} />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
