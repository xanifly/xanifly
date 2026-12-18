import { useState } from "react";
import { AlertCircleIcon, Loader2 } from "lucide-react";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { extractOwnerId } from "@/lib/utils";
import { BranchModel, OrganizationModel } from "xanos/db";
import { generateBranchId } from "xanos/db/utils";

const createBranchSchema = xv.object({
  name: xv.string().min(1),
  phone: xv.string().optional(),
  email: xv.string().optional(),
  address: xv.string().optional(),
  state: xv.string().optional(),
});

type CreateBranchDialogProps = {
  userId: number;
  organizationId: number;
  organizationName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (branch: {
    branchId: number;
    branchBid: string;
    branchName: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    state: string | null;
  }) => void | Promise<void>;
};

export function CreateBranchDialog({
  userId,
  organizationId,
  organizationName,
  open,
  onOpenChange,
  onCreated,
}: CreateBranchDialogProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [stateValue, setStateValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const parsed = createBranchSchema.parse({
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        state: stateValue.trim() || undefined,
      })!;

      const orgRow = await OrganizationModel.findOne({
        where: { id: organizationId },
      });
      if (!orgRow || extractOwnerId(orgRow.owner) !== userId) {
        throw new Error("Only the organization owner can create branches");
      }

      const [branch] = await BranchModel.create({
        data: {
          organization: organizationId,
          bid: generateBranchId(),
          name: parsed.name,
          phone: parsed.phone ?? null,
          email: parsed.email ?? null,
          address: parsed.address ?? null,
          state: parsed.state ?? null,
          timezone: orgRow.timezone || "UTC",
          isMain: false,
          status: "active",
        },
      });

      const created = {
        branchId: branch!.id,
        branchBid: branch!.bid,
        branchName: branch!.name,
        email: parsed.email ?? null,
        phone: parsed.phone ?? null,
        address: parsed.address ?? null,
        state: parsed.state ?? null,
      };
      setName("");
      setPhone("");
      setEmail("");
      setAddress("");
      setStateValue("");
      onOpenChange(false);
      if (onCreated) {
        await onCreated(created);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create branch",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!loading) onOpenChange(nextOpen);
      }}
    >
      <SheetContent side="right" className="w-full p-0 sm:max-w-md">
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <SheetTitle>Create Branch</SheetTitle>
          <SheetDescription>
            Add a new branch under {organizationName}.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="branch-name">Branch name</Label>
                <Input
                  id="branch-name"
                  className="w-full"
                  placeholder="e.g. Downtown Branch"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="branch-phone">Phone (optional)</Label>
                <Input
                  id="branch-phone"
                  type="tel"
                  className="w-full"
                  placeholder="+1 555 019 2834"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="branch-email">Email (optional)</Label>
                <Input
                  id="branch-email"
                  type="email"
                  className="w-full"
                  placeholder="branch@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="branch-address">Address (optional)</Label>
                <Input
                  id="branch-address"
                  className="w-full"
                  placeholder="Street address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="branch-state">State (optional)</Label>
                <Input
                  id="branch-state"
                  className="w-full"
                  placeholder="California"
                  value={stateValue}
                  onChange={(e) => setStateValue(e.target.value)}
                />
              </div>
            </div>
          </ScrollArea>

          <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Create Branch
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
