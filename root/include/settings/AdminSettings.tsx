import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AuthUser } from "@/auth/session";
import { ADMIN_PERMISSIONS, perm } from "@/lib/permissions";

export function AdminSettings({ user }: { user: AuthUser }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">System Settings</h2>
        <p className="text-xs text-muted-foreground">
          Platform configuration and admin permissions.
        </p>
      </div>

      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="permissions">Permissions</TabsTrigger>
          <TabsTrigger value="billing">Usage Rates</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-4">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Platform Identity</CardTitle>
              <CardDescription>
                Core Xanifly platform configuration.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Platform Name</Label>
                <Input defaultValue="Xanifly" readOnly />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Signed-in Admin</Label>
                <Input
                  defaultValue={user.email ?? user.phone ?? user.name ?? ""}
                  readOnly
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions" className="mt-4">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Admin Permissions</CardTitle>
              <CardDescription>
                Modules enabled on your admin account.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {ADMIN_PERMISSIONS.map((item) => {
                const granted = perm.has(item.key);
                return (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-3 rounded-md border p-3"
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-medium">{item.label}</span>
                      <p className="text-[11px] text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                    <Badge variant={granted ? "default" : "secondary"}>
                      {granted ? "Allowed" : "Restricted"}
                    </Badge>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing" className="mt-4">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Metered Usage Types</CardTitle>
              <CardDescription>
                Rates are stored in UserRateSchema (`user_rates`).
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Badge variant="outline">db_read</Badge>
              <Badge variant="outline">db_write</Badge>
              <Badge variant="outline">ai_input_token</Badge>
              <Badge variant="outline">ai_output_token</Badge>
              <Badge variant="outline">ai_voice_second</Badge>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
