import { BarChart3, MessageCircle, MoreHorizontal, Pencil, Phone, Trash2, Wallet } from "lucide-react";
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
  deleteLabel = "Delete",
  balanceLabel = "Payment / Balance",
  phone,
  whatsappUrl,
  onOverview,
  onEdit,
  onAdjustBalance,
  onDelete,
}: {
  label: string;
  editLabel?: string;
  deleteLabel?: string;
  balanceLabel?: string;
  phone?: string | null;
  whatsappUrl?: string | null;
  onOverview?: () => void;
  onEdit?: () => void;
  onAdjustBalance?: () => void;
  onDelete?: () => void;
}) {
  if (!onOverview && !onEdit && !onAdjustBalance && !onDelete && !phone && !whatsappUrl) {
    return null;
  }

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
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            {onOverview && (
              <DropdownMenuItem onClick={onOverview}>
                <BarChart3 />
                <span className="whitespace-nowrap">Customer Overview</span>
              </DropdownMenuItem>
            )}
            {onAdjustBalance && (
              <DropdownMenuItem onClick={onAdjustBalance}>
                <Wallet />
                <span className="whitespace-nowrap">{balanceLabel}</span>
              </DropdownMenuItem>
            )}
            {whatsappUrl && (
              <DropdownMenuItem
                onClick={() => window.open(whatsappUrl, "_blank", "noopener,noreferrer")}
              >
                <MessageCircle />
                <span className="whitespace-nowrap">WhatsApp Reminder</span>
              </DropdownMenuItem>
            )}
            {phone && (
              <DropdownMenuItem
                onClick={() => {
                  window.location.href = `tel:${phone}`;
                }}
              >
                <Phone />
                <span className="whitespace-nowrap">Call Customer</span>
              </DropdownMenuItem>
            )}
            {onEdit && (
              <DropdownMenuItem onClick={onEdit}>
                <Pencil />
                <span className="whitespace-nowrap">{editLabel}</span>
              </DropdownMenuItem>
            )}
            {(onEdit || onAdjustBalance) && onDelete && (
              <DropdownMenuSeparator />
            )}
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
