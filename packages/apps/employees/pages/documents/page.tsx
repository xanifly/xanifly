import { ExternalLink, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { HrmDocumentModel, HrmEmployeeModel } from "../../db";
import { employeesPermission } from "../../permission";

export default function HrmDocumentsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("manage");
  const canDelete = employeesPermission.has("delete");

  const state = useSync(async () => {
    if (!orgId) return { docs: [], empMap: new Map<number, string>() };
    const [employees, docs] = await Promise.all([
      HrmEmployeeModel.find({ where: { organization: orgId } }),
      HrmDocumentModel.find({ where: { organization: orgId }, order: { id: "desc" } }),
    ]);
    const empMap = new Map<number, string>();
    for (const e of employees) empMap.set(Number(e.id), String(e.name ?? ""));
    return { docs, empMap };
  }, [orgId]);

  const docs = state.data?.docs ?? [];
  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Employee Documents"
        description="Store contracts, ID cards, offer letters & certificates"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open("employees:document", { item: null }, {
                  title: "Add Document",
                  onSuccess: () => void state.reload(),
                })
              }
            >
              <Plus className="mr-1.5 size-4" />
              Add Document
            </Button>
          )
        }
      />

      {docs.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><FileText /></EmptyMedia>
            <EmptyTitle>No documents yet</EmptyTitle>
            <EmptyDescription>Keep employee contracts and IDs organized with expiry tracking.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="w-28 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {docs.map((d: any) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium text-xs">{d.title}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {state.data?.empMap.get(extractRelationId(d.employee)) ?? "Employee"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {String(d.type).replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {d.expiresAt || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      {d.fileUrl && (
                        <a
                          href={d.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex size-6 items-center justify-center rounded-md text-primary hover:bg-muted"
                        >
                          <ExternalLink className="size-3.5" />
                        </a>
                      )}
                      {canManage && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          onClick={() =>
                            Drawer.open("employees:document", { item: d }, {
                              title: `Edit ${d.title}`,
                              onSuccess: () => void state.reload(),
                            })
                          }
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            void Confirm.danger({
                              title: `Delete "${d.title}"?`,
                              onConfirm: async () => {
                                await HrmDocumentModel.delete({ where: { id: Number(d.id) } });
                                toast.add({ title: "Document deleted.", type: "success" });
                                await state.reload();
                              },
                            })
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
