import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useUserPermissions, PERMISSION_KEYS, PERMISSION_LABELS, PermissionKey } from "@/hooks/usePermissions";
import { Separator } from "@/components/ui/separator";
import { Trash2 } from "lucide-react";
import ProfileComplianceRecords from "@/components/compliance/ProfileComplianceRecords";

interface Profile {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
}

interface Account {
  id: string;
  name: string;
  code: string;
}

interface ProfileDetailsDialogProps {
  profile: Profile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
  onDeleted: (userId: string) => void;
}

type AppRole = "admin" | "master_admin" | "client_facing";

const readFunctionError = async (error: unknown, data: unknown, fallback: string) => {
  const dataError = (data as { error?: unknown } | null)?.error;
  if (typeof dataError === "string" && dataError) return dataError;
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null) as { error?: unknown } | null;
    if (typeof body?.error === "string" && body.error) return body.error;
  }
  return error instanceof Error ? error.message : fallback;
};

export const ProfileDetailsDialog = ({
  profile,
  open,
  onOpenChange,
  onUpdate,
  onDeleted,
}: ProfileDetailsDialogProps) => {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingRoles, setIsSavingRoles] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Account access state
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [userAccountAccess, setUserAccountAccess] = useState<string[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [isSavingAccess, setIsSavingAccess] = useState(false);

  // Permissions hook
  const { 
    permissions: userPermissions, 
    isLoading: isLoadingPermissions, 
    isSaving: isSavingPermissions,
    setPermission,
    setAllPermissions 
  } = useUserPermissions(profile?.id || null);

  useEffect(() => {
    if (profile && open) {
      setFullName(profile.full_name || "");
      setEmail(profile.email);
      fetchUserRoles();
      fetchAccounts();
      fetchUserAccountAccess();
    }
  }, [profile, open]);

  const fetchUserRoles = async () => {
    if (!profile) return;
    
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", profile.id);

    if (!error && data) {
      setRoles(data.map((r) => r.role as AppRole));
    }
  };

  const fetchAccounts = async () => {
    setIsLoadingAccounts(true);
    try {
      const { data, error } = await supabase
        .from("accounts")
        .select("id, name, code")
        .order("name");

      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error("Error fetching accounts:", error);
    } finally {
      setIsLoadingAccounts(false);
    }
  };

  const fetchUserAccountAccess = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from("account_access")
        .select("account_id")
        .eq("user_id", profile.id);

      if (error) throw error;
      setUserAccountAccess(data?.map(a => a.account_id) || []);
    } catch (error) {
      console.error("Error fetching account access:", error);
    }
  };

  const handleAccountAccessToggle = async (accountId: string, checked: boolean) => {
    if (!profile) return;
    setIsSavingAccess(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      if (checked) {
        // Grant access
        const { error } = await supabase
          .from("account_access")
          .insert({
            account_id: accountId,
            user_id: profile.id,
            granted_by: user.id
          });

        if (error) throw error;
        setUserAccountAccess([...userAccountAccess, accountId]);
        toast.success("Account access granted");
      } else {
        // Revoke access
        const { error } = await supabase
          .from("account_access")
          .delete()
          .eq("account_id", accountId)
          .eq("user_id", profile.id);

        if (error) throw error;
        setUserAccountAccess(userAccountAccess.filter(id => id !== accountId));
        toast.success("Account access revoked");
      }
    } catch (error: any) {
      console.error("Error updating account access:", error);
      toast.error(error.message || "Failed to update account access");
    } finally {
      setIsSavingAccess(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!profile) return;
    setIsLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const response = await supabase.functions.invoke('update-admin-profile', {
        body: {
          userId: profile.id,
          fullName,
          email,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      const responseError = response.error || (response.data as { error?: unknown } | null)?.error
        ? await readFunctionError(response.error, response.data, "Failed to update profile")
        : "";
      if (responseError) {
        if (/user not found/i.test(responseError)) {
          onDeleted(profile.id);
          toast.info("This profile was already deleted and has been removed from the list.");
          return;
        }
        throw new Error(responseError);
      }

      toast.success("Profile updated successfully");
      onUpdate();
    } catch (error: any) {
      console.error("Error updating profile:", error);
      toast.error(error.message || "Failed to update profile");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!profile || !newPassword) return;
    
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    setIsResettingPassword(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const { error } = await supabase.functions.invoke('reset-admin-password', {
        body: {
          userId: profile.id,
          newPassword,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error) throw error;

      toast.success("Password reset successfully");
      setNewPassword("");
    } catch (error: any) {
      console.error("Error resetting password:", error);
      toast.error(error.message || "Failed to reset password");
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleRoleToggle = async (role: AppRole, checked: boolean) => {
    if (!profile) return;
    if (role === "client_facing" && !checked) {
      toast.info("When the authorised appointment ends, use End appointment to permanently delete this person's profile and personal records.");
      return;
    }
    setIsSavingRoles(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      if (checked) {
        const { error } = await supabase.rpc('assign_user_role', {
          _user_id: profile.id,
          _role: role
        });
        if (error) throw error;
        setRoles([...roles, role]);
      } else {
        const { error } = await supabase.rpc('remove_user_role', {
          _user_id: profile.id,
          _role: role
        });
        if (error) throw error;
        setRoles(roles.filter(r => r !== role));
      }

      toast.success(`Role ${checked ? 'assigned' : 'removed'} successfully`);
      onUpdate();
    } catch (error: any) {
      console.error("Error updating role:", error);
      toast.error(error.message || "Failed to update role");
    } finally {
      setIsSavingRoles(false);
    }
  };

  const handleSendPasswordResetEmail = async () => {
    if (!profile) return;
    setIsResettingPassword(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
        redirectTo: `${window.location.origin}/admin/reset-password`,
      });

      if (error) throw error;

      toast.success("Password reset email sent successfully");
    } catch (error: any) {
      console.error("Error sending reset email:", error);
      toast.error(error.message || "Failed to send reset email");
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleDeleteProfile = async () => {
    if (!profile) return;
    setIsDeleting(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const response = await supabase.functions.invoke('delete-admin-profile', {
        body: { userId: profile.id },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      const responseError = response.error || (response.data as { error?: unknown } | null)?.error
        ? await readFunctionError(response.error, response.data, "Failed to delete profile")
        : "";
      if (responseError) throw new Error(responseError);

      toast.success("Profile deleted successfully");
      onDeleted(profile.id);
    } catch (error: any) {
      console.error("Error deleting profile:", error);
      toast.error(error.message || "Failed to delete profile");
    } finally {
      setIsDeleting(false);
    }
  };

  if (!profile) return null;

  const isMasterAdminProfile = roles.includes("master_admin");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dark bg-black border-2 border-red-600 text-white max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-white text-xl flex items-center justify-between">
            <span>Manage Profile</span>
            {!isMasterAdminProfile && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-400 hover:bg-red-600/20"
                    disabled={isDeleting}
                  >
                    <Trash2 className="w-4 h-4" />
                    {roles.includes("client_facing") && <span className="ml-2">End appointment</span>}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-black border-2 border-red-600">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-white">{roles.includes("client_facing") ? "End appointment and delete profile" : "Delete Admin Profile"}</AlertDialogTitle>
                    <AlertDialogDescription className="text-gray-400">
                      <div className="space-y-3">
                        <p>
                          Are you sure you want to delete <strong className="text-white">{profile.full_name || profile.email}</strong>?
                        </p>
                        <div className="p-3 bg-yellow-600/10 border border-yellow-600/50 rounded-lg">
                          <p className="text-yellow-400 text-sm">
                            <strong>Note:</strong> This will immediately revoke login access and permanently delete the person's profile, roles, permissions, account access, signed registration undertakings, identity details and copies, signatures, digital signing evidence and profile activity records. Operational screening documents and reports belonging to other candidates will remain in the system. Confirm this when the person is no longer appointed to the position requiring access.
                          </p>
                        </div>
                        <p className="text-red-400 font-medium">
                          This action cannot be undone.
                        </p>
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="border-gray-600 text-white hover:bg-gray-800">
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteProfile}
                      disabled={isDeleting}
                      className="bg-red-600 hover:bg-red-700 text-white"
                    >
                      {isDeleting ? "Deleting..." : roles.includes("client_facing") ? "End appointment and delete" : "Delete Profile"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            Edit profile details, assign roles, and manage account access.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="details" className="w-full">
          <TabsList className="grid w-full grid-cols-5 bg-black border border-red-600">
            <TabsTrigger value="details" className="data-[state=active]:bg-red-600 text-xs">Details</TabsTrigger>
            <TabsTrigger value="roles" className="data-[state=active]:bg-red-600 text-xs">Roles</TabsTrigger>
            <TabsTrigger value="permissions" className="data-[state=active]:bg-red-600 text-xs">Permissions</TabsTrigger>
            <TabsTrigger value="accounts" className="data-[state=active]:bg-red-600 text-xs">Accounts</TabsTrigger>
            <TabsTrigger value="password" className="data-[state=active]:bg-red-600 text-xs">Password</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="space-y-4 mt-4">
            <div>
              <Label htmlFor="fullName" className="text-white">Full Name</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="bg-black border-red-600 text-white"
              />
            </div>
            <div>
              <Label htmlFor="email" className="text-white">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-black border-red-600 text-white"
              />
            </div>
            <div className="text-gray-400 text-sm">
              <p>Created: {new Date(profile.created_at).toLocaleString()}</p>
              <p>User ID: {profile.id}</p>
            </div>
            <Button
              onClick={handleUpdateProfile}
              disabled={isLoading}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              {isLoading ? "Saving..." : "Save Changes"}
            </Button>
            <ProfileComplianceRecords userId={profile.id} />
          </TabsContent>

          <TabsContent value="roles" className="space-y-4 mt-4">
            <p className="text-gray-400 text-sm mb-4">
              Assign roles to this user. Master Admin has full access to all features.
            </p>
            <div className="space-y-3">
              <div className="flex items-center space-x-3 p-3 border border-red-600/50 rounded-lg">
                <Checkbox
                  id="role-admin"
                  checked={roles.includes("admin")}
                  onCheckedChange={(checked) => handleRoleToggle("admin", checked as boolean)}
                  disabled={isSavingRoles}
                  className="border-red-600 data-[state=checked]:bg-red-600"
                />
                <div>
                  <Label htmlFor="role-admin" className="text-white font-medium">Admin</Label>
                  <p className="text-gray-400 text-xs">Can access features based on permissions set in the Permissions tab</p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-3 border border-red-600/50 rounded-lg">
                <Checkbox
                  id="role-master-admin"
                  checked={roles.includes("master_admin")}
                  onCheckedChange={(checked) => handleRoleToggle("master_admin", checked as boolean)}
                  disabled={isSavingRoles}
                  className="border-red-600 data-[state=checked]:bg-red-600"
                />
                <div>
                  <Label htmlFor="role-master-admin" className="text-white font-medium">Master Admin</Label>
                  <p className="text-gray-400 text-xs">Full access to all features including user and permission management</p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-3 border border-emerald-600/50 rounded-lg">
                <Checkbox
                  id="role-client-facing"
                  checked={roles.includes("client_facing")}
                  onCheckedChange={(checked) => handleRoleToggle("client_facing", checked as boolean)}
                  disabled={isSavingRoles}
                  className="border-emerald-600 data-[state=checked]:bg-emerald-600"
                />
                <div>
                  <Label htmlFor="role-client-facing" className="text-white font-medium">Client Facing</Label>
                  <p className="text-gray-400 text-xs">
                    Read-only view of Risk Assessments: screening progress, account search, released reports and
                    indemnities. No costs, invoicing, supplier reports or edits.
                  </p>
                </div>
              </div>
            </div>
            {!roles.includes("master_admin") && (
              <div className="mt-4 p-3 bg-yellow-600/10 border border-yellow-600/50 rounded-lg">
                <p className="text-yellow-400 text-xs">
                  💡 For Admin role users, configure granular access in the Permissions tab.
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="permissions" className="space-y-4 mt-4">
            {roles.includes("master_admin") ? (
              <div className="p-4 border border-green-600/50 rounded-lg bg-green-600/10">
                <p className="text-green-400 text-sm">
                  ✓ This user has the Master Admin role and automatically has access to all features.
                </p>
              </div>
            ) : (
              <>
                <div className="flex justify-between items-center">
                  <p className="text-gray-400 text-sm">
                    Configure what features this user can access.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAllPermissions(true)}
                      disabled={isSavingPermissions}
                      className="text-xs border-green-600 text-green-400 hover:bg-green-600/20"
                    >
                      Grant All
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAllPermissions(false)}
                      disabled={isSavingPermissions}
                      className="text-xs border-red-600 text-red-400 hover:bg-red-600/20"
                    >
                      Revoke All
                    </Button>
                  </div>
                </div>

                {isLoadingPermissions ? (
                  <p className="text-gray-400">Loading permissions...</p>
                ) : (
                  <ScrollArea className="h-[300px] pr-4">
                    <div className="space-y-4">
                      {/* Group permissions by category */}
                      {Object.entries(
                        Object.entries(PERMISSION_LABELS).reduce((acc, [key, value]) => {
                          if (!acc[value.category]) acc[value.category] = [];
                          acc[value.category].push({ key: key as PermissionKey, ...value });
                          return acc;
                        }, {} as Record<string, Array<{ key: PermissionKey; label: string; description: string; category: string }>>)
                      ).map(([category, perms]) => (
                        <div key={category}>
                          <h4 className="text-white font-medium text-sm mb-2">{category}</h4>
                          <div className="space-y-2">
                            {perms.map((perm) => (
                              <div 
                                key={perm.key}
                                className="flex items-center space-x-3 p-2 border border-red-600/30 rounded-lg hover:bg-red-600/10"
                              >
                                <Checkbox
                                  id={`perm-${perm.key}`}
                                  checked={userPermissions[perm.key] === true}
                                  onCheckedChange={(checked) => setPermission(perm.key, checked as boolean)}
                                  disabled={isSavingPermissions}
                                  className="border-red-600 data-[state=checked]:bg-red-600"
                                />
                                <div className="flex-1">
                                  <Label htmlFor={`perm-${perm.key}`} className="text-white text-sm cursor-pointer">
                                    {perm.label}
                                  </Label>
                                  <p className="text-gray-500 text-xs">{perm.description}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                          <Separator className="my-3 bg-red-600/20" />
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="accounts" className="space-y-4 mt-4">
            <p className="text-gray-400 text-sm mb-4">
              Select which accounts this user can access in Reports & Accounts.
            </p>
            {isLoadingAccounts ? (
              <p className="text-gray-400">Loading accounts...</p>
            ) : accounts.length === 0 ? (
              <p className="text-gray-400">No accounts found. Create accounts in Reports & Accounts first.</p>
            ) : (
              <ScrollArea className="h-[250px] pr-4">
                <div className="space-y-2">
                  {accounts.map((account) => (
                    <div 
                      key={account.id} 
                      className="flex items-center space-x-3 p-3 border border-red-600/50 rounded-lg hover:bg-red-600/10"
                    >
                      <Checkbox
                        id={`account-${account.id}`}
                        checked={userAccountAccess.includes(account.id)}
                        onCheckedChange={(checked) => handleAccountAccessToggle(account.id, checked as boolean)}
                        disabled={isSavingAccess}
                        className="border-red-600 data-[state=checked]:bg-red-600"
                      />
                      <div className="flex-1">
                        <Label htmlFor={`account-${account.id}`} className="text-white font-medium cursor-pointer">
                          {account.name}
                        </Label>
                        <p className="text-gray-400 text-xs">Code: {account.code}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
            <div className="pt-2 border-t border-red-600/30">
              <p className="text-gray-500 text-xs">
                {userAccountAccess.length} of {accounts.length} accounts assigned
              </p>
            </div>
          </TabsContent>

          <TabsContent value="password" className="space-y-4 mt-4">
            <div className="p-4 border border-yellow-600/50 rounded-lg bg-yellow-600/10">
              <p className="text-yellow-400 text-sm">
                <strong>Note:</strong> Passwords are securely hashed and cannot be viewed. 
                You can set a new password or send a reset email to the user.
              </p>
            </div>
            
            <div className="space-y-3">
              <Label htmlFor="newPassword" className="text-white">Set New Password</Label>
              <Input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password (min 8 characters)"
                className="bg-black border-red-600 text-white"
              />
              <Button
                onClick={handleResetPassword}
                disabled={isResettingPassword || !newPassword}
                className="w-full bg-red-600 hover:bg-red-700"
              >
                {isResettingPassword ? "Resetting..." : "Set New Password"}
              </Button>
            </div>

            <div className="border-t border-red-600/30 pt-4">
              <p className="text-gray-400 text-sm mb-3">
                Or send a password reset email to the user:
              </p>
              <Button
                onClick={handleSendPasswordResetEmail}
                disabled={isResettingPassword}
                variant="outline"
                className="w-full border-red-600 text-white hover:bg-red-600/20"
              >
                Send Password Reset Email
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
