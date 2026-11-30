import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { purgeClientProfileData } from "../_shared/purge-client-profile-data.ts";
import { z } from "npm:zod@3.25.76";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userId } = z.object({ userId: z.string().uuid() }).parse(await req.json());

    if (!userId) {
      return new Response(
        JSON.stringify({ error: "User ID is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get the authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create Supabase client with service role for admin operations
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Verify the requesting user
    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: claimsError } = await supabaseAdmin.auth.getUser(token);
    
    if (claimsError || !claims?.user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const requestingUserId = claims.user.id;

    // Check if the requesting user is a master admin
    const { data: roleData } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", requestingUserId)
      .eq("role", "master_admin")
      .single();

    if (!roleData) {
      return new Response(
        JSON.stringify({ error: "Unauthorized: Only master admins can delete profiles" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Prevent deleting own profile
    if (userId === requestingUserId) {
      return new Response(
        JSON.stringify({ error: "You cannot delete your own profile" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if target user is a master admin - cannot delete master admins
    const { data: targetRoleData } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "master_admin")
      .single();

    if (targetRoleData) {
      return new Response(
        JSON.stringify({ error: "Cannot delete a Master Admin profile. Remove their Master Admin role first." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Disable access first: a failed purge must never leave the departing holder signed in.
    const { error: disableError } = await supabaseAdmin.auth.admin.updateUserById(userId, { ban_duration: '876000h' });
    if (disableError && !/not found/i.test(disableError.message)) throw new Error('Unable to disable the profile. Nothing was deleted.');
    const { error: revokeApprovalError } = await supabaseAdmin.from('client_profile_compliance').update({ status: 'rejected', review_note: 'Appointment ended; profile deletion in progress.' }).eq('user_id', userId).in('status', ['approved', 'pending']);
    if (revokeApprovalError) throw new Error('Profile login disabled but access approval could not be revoked. Retry deletion.');

    // Purge private registration files before the profile cascade removes their references.
    const pendingFolders = [String(userId)];
    const complianceFiles: string[] = [];
    while (pendingFolders.length) {
      const folder = pendingFolders.pop();
      if (!folder) continue;
      for (let offset = 0; ; offset += 100) {
        const { data: items, error: listError } = await supabaseAdmin.storage.from('client-profile-compliance').list(folder, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } });
        if (listError) throw new Error('Could not inspect private registration files. Profile was not deleted.');
        for (const item of items ?? []) {
          const path = `${folder}/${item.name}`;
          if (item.id) complianceFiles.push(path); else pendingFolders.push(path);
        }
        if ((items ?? []).length < 100) break;
      }
    }
    for (let i = 0; i < complianceFiles.length; i += 100) {
      const { error: removeError } = await supabaseAdmin.storage.from('client-profile-compliance').remove(complianceFiles.slice(i, i + 100));
      if (removeError) throw new Error('Could not remove private registration files. Profile was not deleted.');
    }
    await purgeClientProfileData(supabaseAdmin, userId);

    // Auth deletion cascades the profile and signed registration records.
    const { error: authFirstError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authFirstError && !/not found/i.test(authFirstError.message)) {
      console.error("Error deleting auth user:", authFirstError);
      return new Response(
        JSON.stringify({ error: "Failed to delete auth user: " + authFirstError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Delete user roles (this doesn't affect data they uploaded)
    const { error: rolesError } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", userId);

    if (rolesError) {
      console.error("Error deleting user roles:", rolesError);
    }

    // Delete user permissions
    const { error: permissionsError } = await supabaseAdmin
      .from("user_permissions")
      .delete()
      .eq("user_id", userId);

    if (permissionsError) {
      console.error("Error deleting user permissions:", permissionsError);
    }

    // Delete account access
    const { error: accessError } = await supabaseAdmin
      .from("account_access")
      .delete()
      .eq("user_id", userId);

    if (accessError) {
      console.error("Error deleting account access:", accessError);
    }

    // Delete the profile record
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .delete()
      .eq("id", userId);

    if (profileError) {
      console.error("Error deleting profile:", profileError);
      return new Response(
        JSON.stringify({ error: "Failed to delete profile: " + profileError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }


    return new Response(
      JSON.stringify({ success: true, message: "Profile deleted successfully" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("Error in delete-admin-profile:", error);
    const errorMessage = error instanceof Error ? error.message : "An unexpected error occurred";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
