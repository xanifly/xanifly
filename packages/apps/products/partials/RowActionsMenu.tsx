import { Copy, MoreHorizontal, Pencil, Printer, Trash2 } from "lucide-react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "xanos/ui";

export function RowActionsMenu({
  label,
  editLabel = "Edit",
  duplicateLabel = "Duplicate",
  printLabel = "Print Label",
  deleteLabel = "Delete",
  onEdit,
  onDuplicate,
  onPrintLabel,
  onDelete,
}: {
  label: string;
  editLabel?: string;
  duplicateLabel?: string;
  printLabel?: string;
  deleteLabel?: string;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onPrintLabel?: () => void;
  onDelete?: () => void;
}) {
  if (!onEdit && !onDuplicate && !onPrintLabel && !onDelete) return null;

  return (
    <div
      className="flex justify-end"
      onClick={(e) => e.stopPropagation()}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Actions for ${label}`}
            />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuGroup>
            {onEdit && (
              <DropdownMenuItem onClick={onEdit}>
                <Pencil />
                <span className="whitespace-nowrap">{editLabel}</span>
              </DropdownMenuItem>
            )}
            {onDuplicate && (
              <DropdownMenuItem onClick={onDuplicate}>
                <Copy />
                <span className="whitespace-nowrap">{duplicateLabel}</span>
              </DropdownMenuItem>
            )}
            {onPrintLabel && (
              <DropdownMenuItem onClick={onPrintLabel}>
                <Printer />
                <span className="whitespace-nowrap">{printLabel}</span>
              </DropdownMenuItem>
            )}
            {(onEdit || onDuplicate || onPrintLabel) && onDelete && <DropdownMenuSeparator />}
            {onDelete && (
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                <Trash2 />
                <span className="whitespace-nowrap">{deleteLabel}</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
