import { useState } from "react";
import { AlertCircleIcon, GitBranch, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createOrganizationBranch,
  normalizeBranchCode,
} from "@/lib/workspace";

type CreateBranchDialogProps = {
  userId: number;
  organizationId: number;
  organizationName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (branch: {
    branchId: number;
    branchCode: string;
    branchName: string;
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
  const [code, setCode] = useState("");
  const [codeEdited, setCodeEdited] = useState(false);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!codeEdited) {
      setCode(value.trim() ? normalizeBranchCode(value) : "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const created = await createOrganizationBranch(userId, organizationId, {
        name,
        code: code || name,
        phone,
        address,
      });
      setName("");
      setCode("");
      setCodeEdited(false);
      setPhone("");
      setAddress("");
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md shadow-none">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-md border bg-muted text-foreground">
              <GitBranch className="size-4" />
            </div>
            <div>
              <DialogTitle>Create Branch</DialogTitle>
              <DialogDescription>
                Add a new branch under {organizationName}.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
              placeholder="e.g. Dhanmondi Branch"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="branch-code">Branch code</Label>
            <Input
              id="branch-code"
              placeholder="e.g. DHANMONDI"
              value={code}
              onChange={(e) => {
                setCodeEdited(true);
                setCode(e.target.value.toUpperCase());
              }}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="branch-phone">Phone (optional)</Label>
            <Input
              id="branch-phone"
              type="tel"
              placeholder="+8801..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="branch-address">Address (optional)</Label>
            <Input
              id="branch-address"
              placeholder="Street, city"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="size-4 animate-spin" />}
              Create Branch
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
