import { useEffect, useState } from "react";
import { Bell, BellRing, CheckCircle2, Mail, ShoppingBag, MessageSquare } from "lucide-react";
import { Auth, Notification } from "xanos";
import { UserProfileModel } from "xanos/db";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";

type OrgNotificationPrefs = {
  toastAlerts: boolean;
  browserPush: boolean;
  orderAlerts: boolean;
  chatHandoffAlerts: boolean;
  emailHighPriority: boolean;
};

const DEFAULT_PREFS: OrgNotificationPrefs = {
  toastAlerts: true,
  browserPush: false,
  orderAlerts: true,
  chatHandoffAlerts: true,
  emailHighPriority: false,
};

export default function OrganizationNotificationsSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const user = Auth.data();
  const profileId = Number((workspace as any)?.profileId ?? 0);

  const [prefs, setPrefs] = useState<OrgNotificationPrefs>(DEFAULT_PREFS);
  const [pushStatus, setPushStatus] = useState<
    "default" | "granted" | "denied" | "unsupported"
  >("default");
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPushStatus("unsupported");
      return;
    }
    setPushStatus(window.Notification.permission);
  }, []);

  useEffect(() => {
    const saved = (workspace?.preferences as any)?.notifications;
    if (saved && typeof saved === "object") {
      setPrefs({ ...DEFAULT_PREFS, ...saved });
    }
  }, [workspace?.preferences]);

  if (!workspace || !user) return null;

  const savePrefs = async (next: OrgNotificationPrefs) => {
    setPrefs(next);
    if (!profileId) return;
    try {
      const current =
        workspace.preferences && typeof workspace.preferences === "object"
          ? workspace.preferences
          : {};
      await UserProfileModel.update({
        where: { id: profileId },
        data: {
          preferences: {
            ...current,
            notifications: next,
          },
        },
      });
    } catch {
      toast.add({
        title: "Failed to save notification preferences.",
        type: "error",
      });
    }
  };

  const handleEnablePush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.add({
        title: "Browser push notifications are not supported here.",
        type: "error",
      });
      return;
    }
    const perm = await window.Notification.requestPermission();
    setPushStatus(perm);
    if (perm === "granted") {
      await savePrefs({ ...prefs, browserPush: true });
      toast.add({
        title: "Browser push notifications enabled!",
        type: "success",
      });
      new window.Notification("Notifications enabled", {
        body: `You will now receive live alerts for ${workspace.org.name}.`,
      });
    } else if (perm === "denied") {
      toast.add({
        title: "Permission blocked in browser settings.",
        type: "error",
      });
    }
  };

  const handleTestNotification = async () => {
    setTesting(true);
    try {
      await Notification.toUser(user.id, {
        orgId: workspace.org.id,
        branchId: workspace.branch.id,
        type: "system.test",
        title: "Test Notification",
        message: `Live alerts are working for ${workspace.org.name}.`,
      });
      toast.add({
        title: "Test notification sent!",
        description: "Check the bell icon (and live toast) in a few seconds.",
        type: "success",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Notifications"
        headingAs="h2"
        description="Manage live toast alerts, browser push notifications, and team event alerts."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={testing}
            onClick={() => void handleTestNotification()}
          >
            <BellRing className="size-3.5" />
            {testing ? "Sending..." : "Send Test"}
          </Button>
        }
      />

      {/* Browser Push Card */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Bell className="size-4 text-rose-500" />
              Browser Push Notifications
            </CardTitle>
            <CardDescription className="text-xs">
              Receive desktop alerts even when the Xanifly tab is in the background.
            </CardDescription>
          </div>
          {pushStatus === "granted" ? (
            <Badge
              variant="secondary"
              className="gap-1 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
            >
              <CheckCircle2 className="size-3" />
              Enabled
            </Badge>
          ) : pushStatus === "denied" ? (
            <Badge variant="destructive">Blocked</Badge>
          ) : (
            <Button size="sm" onClick={() => void handleEnablePush()}>
              Enable Push
            </Button>
          )}
        </CardHeader>
        <CardContent className="border-t pt-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium">Live In-App Toast Alerts</div>
              <div className="text-xs text-muted-foreground">
                Pop up a toast banner whenever a new order or chat handoff arrives.
              </div>
            </div>
            <Switch
              checked={prefs.toastAlerts}
              onCheckedChange={(v) => void savePrefs({ ...prefs, toastAlerts: v })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Team Event Alerts */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">
            Workspace Events
          </CardTitle>
          <CardDescription className="text-xs">
            Choose which workspace events notify you and your team.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y pt-0">
          <div className="flex items-center justify-between gap-4 py-3.5">
            <div className="flex items-start gap-3">
              <ShoppingBag className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium">Order Alerts</div>
                <div className="text-xs text-muted-foreground">
                  New orders, confirmations, cancellations, returns &amp; deliveries.
                </div>
              </div>
            </div>
            <Switch
              checked={prefs.orderAlerts}
              onCheckedChange={(v) => void savePrefs({ ...prefs, orderAlerts: v })}
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div className="flex items-start gap-3">
              <MessageSquare className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium">Chat AI Handoffs</div>
                <div className="text-xs text-muted-foreground">
                  Alert assigned agents &amp; owner when AI requests a human reply.
                </div>
              </div>
            </div>
            <Switch
              checked={prefs.chatHandoffAlerts}
              onCheckedChange={(v) =>
                void savePrefs({ ...prefs, chatHandoffAlerts: v })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium">
                  Email for High-Priority Events
                </div>
                <div className="text-xs text-muted-foreground">
                  Optional email summary for urgent handoffs &amp; cancelled orders.
                </div>
              </div>
            </div>
            <Switch
              checked={prefs.emailHighPriority}
              onCheckedChange={(v) =>
                void savePrefs({ ...prefs, emailHighPriority: v })
              }
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
