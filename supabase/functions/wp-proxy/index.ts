import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const WP_BASE = "https://zwandako.com/wp-json/wp/v2";
const WP_ADMIN_USER = (Deno.env.get("WP_ADMIN_USER") || "").trim();
const WP_ADMIN_APP_PASSWORD = (Deno.env.get("WP_ADMIN_APP_PASSWORD") || "")
  .replace(/\s+/g, "");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ||
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";

type ProfileRow = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email?: string | null;
  wp_user_id: number | null;
  wp_user_password: string | null; // hydrated from wp_credentials via getWpAppPassword()
};

async function getWpAppPassword(supabase: any, userId: string): Promise<string | null> {
  const { data } = await supabase
    .from("wp_credentials")
    .select("wp_app_password")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as any)?.wp_app_password || null;
}

async function setWpAppPassword(supabase: any, userId: string, password: string): Promise<void> {
  await supabase
    .from("wp_credentials")
    .upsert({ user_id: userId, wp_app_password: password, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
}

type WpActor = {
  userId: number;
  username: string;
  authHeader: string;
  mode: "user" | "admin_fallback";
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function profileName(profile: ProfileRow) {
  return `${profile.first_name || ""} ${profile.last_name || ""}`.trim() ||
    buildWpUsername(profile.phone);
}

function withPublisherInfo(content: string, profile: ProfileRow) {
  const name = escapeHtml(profileName(profile));
  const phone = escapeHtml(profile.phone || "Non renseigné");
  return `${content.trim()}\n\n<p><strong>Publié par :</strong> ${name}</p>\n<p><strong>Contact :</strong> ${phone}</p>`;
}

function wpPublicLink(postJson: any) {
  return postJson?.link || (postJson?.id ? `https://zwandako.com/?p=${postJson.id}` : null);
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function adminAuthHeader() {
  return "Basic " + btoa(`${WP_ADMIN_USER}:${WP_ADMIN_APP_PASSWORD}`);
}

function jwtHasSubject(authHeader: string) {
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  try {
    const payload = JSON.parse(atob(token.split(".")[1] || ""));
    return typeof payload?.sub === "string" && payload.sub.length > 0 && payload.role !== "anon";
  } catch {
    return false;
  }
}

function userAuthHeader(username: string, appPassword: string) {
  return "Basic " + btoa(`${username.trim()}:${appPassword.replace(/\s+/g, "")}`);
}

function normalizePhoneDigits(phone: string | null | undefined) {
  return (phone || "").replace(/[^0-9]/g, "");
}

function buildWpUsername(phone: string | null | undefined) {
  const digits = normalizePhoneDigits(phone);
  if (!digits) throw new Error("Profile has no phone number");
  return `u${digits}`;
}

function isWpUserCreationBlocked(status: number, bodyText: string) {
  return status === 401 ||
    /rest_cannot_create_user|not allowed to create new users/i.test(bodyText);
}

function wpErrorCode(bodyText: string) {
  try {
    return JSON.parse(bodyText)?.code || "";
  } catch {
    return "";
  }
}

function isWpPermissionError(status: number, bodyText: string) {
  const code = wpErrorCode(bodyText);
  return status === 401 || status === 403 ||
    /rest_cannot_create|rest_cannot_create_user|rest_not_logged_in|not allowed/i.test(code) ||
    /rest_cannot_create|rest_cannot_create_user|rest_not_logged_in|not allowed/i.test(bodyText);
}

async function createPropertyWithFallback(
  postBody: Record<string, unknown>,
  wpActor: WpActor,
) {
  // All listings arrive as "pending" so an admin can review/edit before publishing.
  const attempts = [
    { path: "/properties", authHeader: adminAuthHeader(), status: "pending" },
    { path: "/properties", authHeader: wpActor.authHeader, status: "pending" },
  ];

  let last: { res: Response; json: any; text: string } | null = null;

  for (const attempt of attempts) {
    const result = await fetchWpJson(attempt.path, {
      method: "POST",
      headers: {
        Authorization: attempt.authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...postBody, status: attempt.status }),
    });
    last = result;
    if (result.res.ok && result.json?.id) {
      return { ...result, authHeader: attempt.authHeader, path: attempt.path };
    }
    if (!isWpPermissionError(result.res.status, result.text)) break;
    console.warn(`WP create attempt failed ${attempt.path} [${result.res.status}]: ${result.text}`);
  }

  if (!last) throw new Error("WP property create was not attempted");
  return { ...last, authHeader: adminAuthHeader(), path: "" };
}

async function fetchWpJson(path: string, init: RequestInit) {
  const res = await fetch(`${WP_BASE}${path}`, init);
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { res, text, json };
}

async function getAdminActor(): Promise<WpActor> {
  return {
    userId: 0,
    username: WP_ADMIN_USER,
    authHeader: adminAuthHeader(),
    mode: "admin_fallback",
  };
}

async function getAdminCapabilities() {
  const { res, json, text } = await fetchWpJson(`/users/me?context=edit`, {
    headers: { Authorization: adminAuthHeader() },
  });

  return {
    ok: res.ok,
    status: res.status,
    code: wpErrorCode(text),
    username: json?.username || WP_ADMIN_USER,
    roles: json?.roles || [],
    canCreatePosts: Boolean(json?.capabilities?.publish_posts),
    canCreateProperties: Boolean(json?.capabilities?.publish_properties),
  };
}

async function lookupExistingWpUser(username: string) {
  const { res, json, text } = await fetchWpJson(
    `/users?search=${encodeURIComponent(username)}&context=edit`,
    {
      headers: { Authorization: adminAuthHeader() },
    },
  );

  if (!res.ok || !Array.isArray(json)) {
    throw new Error(`WP user lookup failed [${res.status}]: ${text}`);
  }

  return json.find((u: any) =>
    u.slug === username || u.username === username
  ) || null;
}

async function lookupExistingWpUserByEmail(email: string) {
  if (!email) return null;
  const { res, json, text } = await fetchWpJson(
    `/users?search=${encodeURIComponent(email)}&context=edit&per_page=20`,
    { headers: { Authorization: adminAuthHeader() } },
  );
  if (!res.ok || !Array.isArray(json)) {
    throw new Error(`WP user email lookup failed [${res.status}]: ${text}`);
  }
  return json.find((u: any) => (u?.email || "").toLowerCase() === email.toLowerCase()) || null;
}

async function createWpApplicationPassword(wpUserId: number) {
  const { res, json, text } = await fetchWpJson(
    `/users/${wpUserId}/application-passwords`,
    {
      method: "POST",
      headers: {
        Authorization: adminAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "WhatHouse App" }),
    },
  );

  if (!res.ok || !json?.password) {
    throw new Error(`WP app-password create failed [${res.status}]: ${text}`);
  }

  return json.password as string;
}

async function promoteWpUserToEditor(wpUserId: number) {
  try {
    const { res, text } = await fetchWpJson(`/users/${wpUserId}`, {
      method: "POST",
      headers: {
        Authorization: adminAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ roles: ["editor"] }),
    });
    if (!res.ok) {
      console.warn(`promote user ${wpUserId} failed [${res.status}]: ${text}`);
    }
  } catch (e) {
    console.warn(`promote user ${wpUserId} threw:`, e);
  }
}

async function validateWpPassword(login: string, password: string): Promise<{ ok: boolean; status: number; details?: string; json?: any }> {
  // wp-login.php is hidden/blocked on zwandako.com (returns 404). Use the
  // JWT Auth plugin endpoint instead, which accepts username OR email.
  try {
    const res = await fetch("https://zwandako.com/wp-json/jwt-auth/v1/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: login, password }),
    });
    const text = await res.text().catch(() => "");
    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }
    return { ok: res.ok, status: res.status, details: res.ok ? undefined : text.slice(0, 200), json };
  } catch (e) {
    return { ok: false, status: 0, details: String(e) };
  }
}

function normalizePhone(phone: string | null | undefined) {
  const digits = normalizePhoneDigits(phone);
  return digits ? `+${digits}` : "";
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function findAuthUserByEmail(supabase: any, email: string) {
  const target = email.trim().toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Auth user lookup failed: ${error.message}`);
    const found = data?.users?.find((u: any) => (u.email || "").toLowerCase() === target);
    if (found) return found;
    if (!data?.users || data.users.length < 1000) break;
  }
  return null;
}

async function mirrorAuthUserFromWp(
  supabase: any,
  input: { email: string; password: string; firstName?: string; lastName?: string; phone?: string; wpUserId: number; wpAppPassword?: string | null },
) {
  const email = input.email.trim().toLowerCase();
  const phone = normalizePhone(input.phone || "");
  const userMetadata = {
    first_name: input.firstName || "",
    last_name: input.lastName || "",
    phone,
    wp_user_id: input.wpUserId,
  };

  const existing = await findAuthUserByEmail(supabase, email);
  let authUser = existing;
  if (existing?.id) {
    const { data, error } = await supabase.auth.admin.updateUserById(existing.id, {
      password: input.password,
      user_metadata: { ...(existing.user_metadata || {}), ...userMetadata },
    });
    if (error) throw new Error(`Auth mirror update failed: ${error.message}`);
    authUser = data.user;
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: userMetadata,
    });
    if (error || !data?.user) throw new Error(`Auth mirror create failed: ${error?.message || "unknown"}`);
    authUser = data.user;
  }

  const { error: profileError } = await supabase.from("profiles").upsert({
    user_id: authUser.id,
    first_name: input.firstName || "",
    last_name: input.lastName || "",
    phone: phone || null,
    email,
    wp_user_id: input.wpUserId,
  }, { onConflict: "user_id" });
  if (profileError) throw new Error(`Profile mirror failed: ${profileError.message}`);
  if (input.wpAppPassword) {
    await setWpAppPassword(supabase, authUser.id, input.wpAppPassword);
  }

  return authUser;
}

async function ensureWpActor(supabase: any, userId: string): Promise<WpActor> {
  // Pull profile + auth email so we can mirror the *real* email/password on WP.
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "user_id, first_name, last_name, phone, email, wp_user_id",
    )
    .eq("user_id", userId)
    .single();

  const profile = data as ProfileRow | null;
  if (error || !profile) throw new Error("Profile not found");
  profile.wp_user_password = await getWpAppPassword(supabase, userId);

  // Resolve the user's real auth email (may be the synthetic phone_xxx@whathouse.app).
  const { data: authUser } = await supabase.auth.admin.getUserById(userId);
  const authEmail = ((authUser?.user?.email || profile.email || "") as string).trim().toLowerCase();
  const isSynthetic = !authEmail || authEmail.startsWith("phone_") ||
    authEmail.endsWith("@whathouse.app");

  if (profile.wp_user_id) {
    const existingById = await fetchWpJson(`/users/${profile.wp_user_id}?context=edit`, {
      headers: { Authorization: adminAuthHeader() },
    }).catch(() => null);
    const username = existingById?.json?.username || existingById?.json?.slug || (!isSynthetic ? authEmail : buildWpUsername(profile.phone));
    await promoteWpUserToEditor(profile.wp_user_id);
    // Best-effort: keep the WP user's email + phone meta in sync.
    await syncWpUserMeta(profile.wp_user_id, profile, authEmail, isSynthetic);
    if (!profile.wp_user_password) {
      try {
        const appPassword = await createWpApplicationPassword(profile.wp_user_id);
        await setWpAppPassword(supabase, userId, appPassword);
        profile.wp_user_password = appPassword;
      } catch (e) {
        console.warn("WP app-password create for existing actor failed, using admin auth:", e);
        return { userId: profile.wp_user_id, username, authHeader: adminAuthHeader(), mode: "admin_fallback" };
      }
    }
    return {
      userId: profile.wp_user_id,
      username,
      authHeader: userAuthHeader(username, profile.wp_user_password!),
      mode: "user",
    };
  }

  const username = buildWpUsername(profile.phone);
  const phoneDigits = normalizePhoneDigits(profile.phone);
  // Prefer the user's real email over the synthetic phone-based one so they
  // can log into zwandako.com directly with the same credentials.
  const wpEmail = !isSynthetic ? authEmail : `${phoneDigits}@zwandako.com`;
  const fullName =
    `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || username;
  const accountPassword = crypto.randomUUID() + crypto.randomUUID();

  const existingByEmail = !isSynthetic ? await lookupExistingWpUserByEmail(wpEmail).catch(() => null) : null;
  let createRes: Response;
  let createText = "";
  let createJson: any = null;

  if (existingByEmail?.id) {
    createRes = new Response("{}", { status: 400 });
    createText = "exists_by_email";
    createJson = null;
  } else {
    const created =
    await fetchWpJson(`/users`, {
      method: "POST",
      headers: {
        Authorization: adminAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username,
        email: wpEmail,
        password: accountPassword,
        name: fullName,
        first_name: profile.first_name || "",
        last_name: profile.last_name || "",
        roles: ["author"],
        meta: {
          phone: profile.phone || "",
          fave_author_phone: profile.phone || "",
          fave_author_whatsapp: profile.phone || "",
        },
      }),
    });
    createRes = created.res;
    createText = created.text;
    createJson = created.json;
  }

  let wpUserId: number | null = null;
  let actorUsername = username;

  if (existingByEmail?.id) {
    wpUserId = existingByEmail.id;
    actorUsername = existingByEmail.username || existingByEmail.slug || existingByEmail.email || username;
  } else if (createRes.ok && createJson?.id) {
    wpUserId = createJson.id;
    actorUsername = createJson.username || createJson.slug || username;
  } else if (createRes.status === 400 && /exists/i.test(createText)) {
    const existing = await lookupExistingWpUser(username);
    if (existing?.id) {
      wpUserId = existing.id;
      actorUsername = existing.username || existing.slug || username;
    }
  } else if (isWpUserCreationBlocked(createRes.status, createText)) {
    console.warn(
      "WP user creation blocked, falling back to admin publisher account",
    );
    return await getAdminActor();
  }

  if (!wpUserId) {
    throw new Error(
      `WP user create failed [${createRes.status}]: ${createText}`,
    );
  }

  // Make sure phone meta + email are saved (fave_author_phone / whatsapp).
  await syncWpUserMeta(wpUserId, profile, authEmail, isSynthetic);

  const appPassword = await createWpApplicationPassword(wpUserId);

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ wp_user_id: wpUserId })
    .eq("user_id", userId);

  if (updateError) {
    throw new Error(`Profile update failed: ${updateError.message}`);
  }
  await setWpAppPassword(supabase, userId, appPassword);

  return {
    userId: wpUserId,
    username: actorUsername,
    authHeader: userAuthHeader(actorUsername, appPassword),
    mode: "user",
  };
}

async function syncWpUserMeta(
  wpUserId: number,
  profile: ProfileRow,
  authEmail: string,
  isSynthetic: boolean,
) {
  try {
    const body: Record<string, unknown> = {
      meta: {
        phone: profile.phone || "",
        fave_author_phone: profile.phone || "",
        fave_author_whatsapp: profile.phone || "",
      },
    };
    if (!isSynthetic && authEmail) body.email = authEmail;
    const { res, text } = await fetchWpJson(`/users/${wpUserId}`, {
      method: "POST",
      headers: {
        Authorization: adminAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) console.warn(`WP user meta sync non-fatal [${res.status}]: ${text}`);
  } catch (e) {
    console.warn("WP user meta sync threw:", e);
  }
}

async function uploadMedia(authHeader: string, fileUrl: string) {
  const imgRes = await fetch(fileUrl);
  if (!imgRes.ok) throw new Error(`fetch image failed [${imgRes.status}]`);

  const blob = await imgRes.blob();
  const filename = fileUrl.split("/").pop()?.split("?")[0] ||
    `image-${Date.now()}.jpg`;

  const { res, json, text } = await fetchWpJson(`/media`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Type": blob.type || "image/jpeg",
    },
    body: blob,
  });

  if (!res.ok || !json?.id) {
    throw new Error(`WP media upload failed [${res.status}]: ${text}`);
  }

  return { id: json.id as number, source_url: json.source_url as string };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!WP_ADMIN_USER || !WP_ADMIN_APP_PASSWORD) {
      throw new Error("WordPress credentials not configured");
    }
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !SUPABASE_ANON_KEY) {
      throw new Error("Backend credentials not configured");
    }

    const body = await req.json().catch(() => null);
    const action = body?.action;
    const payload = body?.payload || {};

    if (!action) {
      return jsonResponse({ error: "action required" }, 400);
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Public actions: no Supabase auth required (used during login/signup flow).
    const PUBLIC_ACTIONS = new Set([
      "wp_login_check",
      "phone_login_check",
      "signup_mirror",
      "list_posts",
      "list_demandes",
      "list_leads",
    ]);

    let uid = "";
    if (!PUBLIC_ACTIONS.has(action)) {
      const authHeader = req.headers.get("Authorization") || "";
      if (!authHeader.startsWith("Bearer ") || !jwtHasSubject(authHeader)) {
        return jsonResponse({ error: "unauthorized" }, 401);
      }
      const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData, error: userError } = await userClient.auth.getUser();
      uid = userData?.user?.id || "";
      if (userError || !uid) {
        return jsonResponse({ error: "unauthorized" }, 401);
      }
    }

    if (action === "ensure_user") {
      const wpActor = await ensureWpActor(supabase, uid);
      // Optional: set the user's real WP password so they can log into zwandako.com
      // with the same email + password they use on WhatHouse.
      const realPassword = (payload?.password || "").trim();
      if (realPassword.length >= 6 && wpActor.userId) {
        try {
          const { res, text } = await fetchWpJson(`/users/${wpActor.userId}`, {
            method: "POST",
            headers: {
              Authorization: adminAuthHeader(),
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ password: realPassword }),
          });
          if (!res.ok) console.warn(`WP user password set non-fatal [${res.status}]: ${text}`);
        } catch (e) {
          console.warn("WP user password set threw:", e);
        }
      }
      return jsonResponse({
        ok: true,
        wp_user_id: wpActor.userId,
        username: wpActor.username,
        mode: wpActor.mode,
      });
    }

    if (action === "signup_mirror") {
      // WhatHouse account creation is independent from zwandako.com: the
      // Zwandako author is created later, on first publication (ensureWpActor).
      const email = (payload?.email || "").trim().toLowerCase();
      const password = (payload?.password || "").trim();
      const firstName = (payload?.first_name || "").trim();
      const lastName = (payload?.last_name || "").trim();
      const agencyName = String(payload?.agency_name || "").trim();
      const phone = normalizePhone(payload?.phone || "");
      if (!isValidEmail(email) || password.length < 6 || !firstName || !lastName || !phone || !agencyName || agencyName.length > 120) {
        return jsonResponse({ ok: false, error: "invalid signup payload", reason: "invalid" }, 400);
      }

      const { data: phoneOwner } = await supabase
        .from("profiles").select("user_id").eq("phone", phone).limit(1).maybeSingle();
      if (phoneOwner?.user_id) {
        return jsonResponse({ ok: false, error: "duplicate", reason: "duplicate_phone" }, 409);
      }
      const existingAuth = await findAuthUserByEmail(supabase, email);
      if (existingAuth?.id) {
        return jsonResponse({ ok: false, error: "duplicate", reason: "duplicate_email" }, 409);
      }

      const { data: agencyOwner } = await supabase.from("profiles").select("user_id").ilike("agency_name", agencyName.replace(/[\%_]/g, "\\$&")).limit(1).maybeSingle();
      if (agencyOwner) return jsonResponse({ ok: false, reason: "duplicate_agency" }, 409);

      const { data: created, error: createError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { first_name: firstName, last_name: lastName, phone, agency_name: agencyName },
      });
      if (createError || !created?.user) {
        const msg = createError?.message || "unknown";
        if (/profiles_agency_name_unique/i.test(msg)) return jsonResponse({ ok: false, reason: "duplicate_agency" }, 409);
        const dup = /already|registered|exists/i.test(msg);
        console.error("signup createUser failed:", msg);
        return jsonResponse({ ok: false, error: dup ? "duplicate" : "create_failed", reason: dup ? "duplicate_email" : "unknown", details: msg }, dup ? 409 : 500);
      }
      const { error: profileError } = await supabase.from("profiles").upsert({
        user_id: created.user.id,
        first_name: firstName,
        last_name: lastName,
        phone,
        email,
      }, { onConflict: "user_id" });
      if (profileError) console.error("signup profile upsert failed:", profileError.message);

      return jsonResponse({ ok: true, auth_user_id: created.user.id });
    }

    if (action === "phone_login_check") {
      const phone = normalizePhone(payload?.phone || "");
      const password = (payload?.password || "").trim();
      if (!phone || !password) return jsonResponse({ ok: false, error: "phone and password required" }, 400);

      const { data: profile } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, phone, email, wp_user_id")
        .eq("phone", phone)
        .limit(1)
        .maybeSingle();
      if (!profile?.user_id) {
        return jsonResponse({ ok: false, error: "invalid credentials" }, 401);
      }
      // The sign-in email is the auth account's email (the profile copy can be empty).
      const { data: authData } = await supabase.auth.admin.getUserById(profile.user_id);
      const email = String(authData?.user?.email || profile.email || "").trim().toLowerCase();
      if (!email) return jsonResponse({ ok: false, error: "invalid credentials" }, 401);

      const signIn = async () => {
        const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
        const { data } = await anon.auth.signInWithPassword({ email, password });
        return data?.session || null;
      };

      // 1. WhatHouse password — no Zwandako involved.
      let session = await signIn();

      // 2. Older accounts that only know their zwandako.com password.
      if (!session) {
        try {
          const check = await validateWpPassword(email, password);
          if (check.ok) {
            const wpUser = profile.wp_user_id ? { id: profile.wp_user_id } : await lookupExistingWpUserByEmail(email).catch(() => null);
            if (wpUser?.id) {
              await mirrorAuthUserFromWp(supabase, {
                email,
                password,
                firstName: profile.first_name || "",
                lastName: profile.last_name || "",
                phone,
                wpUserId: wpUser.id,
                wpAppPassword: (await getWpAppPassword(supabase, profile.user_id)) || null,
              });
              session = await signIn();
            }
          }
        } catch (e) {
          console.warn("phone login zwandako fallback failed:", e);
        }
      }

      if (!session) return jsonResponse({ ok: false, error: "invalid credentials" }, 401);
      return jsonResponse({ ok: true, access_token: session.access_token, refresh_token: session.refresh_token });
    }

    if (action === "wp_login_check") {
      const email = (payload?.email || "").trim().toLowerCase();
      const password = (payload?.password || "").trim();
      if (!email || !password) {
        return jsonResponse({ ok: false, error: "email and password required" }, 400);
      }

      const directCheck = await validateWpPassword(email, password);
      if (!directCheck.ok) {
        return jsonResponse({
          ok: false,
          error: "invalid credentials",
          details: `jwt-auth status=${directCheck.status}`,
        }, 401);
      }

      const lookupUrl = `https://zwandako.com/wp-json/wp/v2/users?search=${encodeURIComponent(email)}&context=edit&per_page=20`;
      const lookupRes = await fetch(lookupUrl, { headers: { Authorization: adminAuthHeader() } });
      const lookupText = await lookupRes.text();
      let lookupJson: any = null;
      try { lookupJson = JSON.parse(lookupText); } catch { /* ignore */ }
      if (!lookupRes.ok || !Array.isArray(lookupJson)) {
        return jsonResponse({ ok: false, error: "user lookup failed", details: lookupText }, 401);
      }
      const wpUser = lookupJson.find((u: any) =>
        (u?.email || "").toLowerCase() === email
      ) || lookupJson[0];
      if (!wpUser?.id) {
        return jsonResponse({ ok: false, error: "no account with this email" }, 401);
      }
      const wpUsername: string = wpUser.username || wpUser.slug || email;
      let wpAppPassword: string | null = null;
      try { wpAppPassword = await createWpApplicationPassword(wpUser.id); } catch (e) { console.warn("WP app-password for mirror failed:", e); }
      const firstName = wpUser.first_name || directCheck.json?.user_firstname || "";
      const lastName = wpUser.last_name || directCheck.json?.user_lastname || "";
      const phone = wpUser.meta?.phone || wpUser.meta?.fave_author_phone || wpUser.meta?.fave_author_whatsapp || "";
      const authUser = await mirrorAuthUserFromWp(supabase, { email, password, firstName, lastName, phone, wpUserId: wpUser.id, wpAppPassword });

      return jsonResponse({
        ok: true,
        auth_user_id: authUser.id,
        wp_user: {
          id: wpUser.id,
          email: wpUser.email,
          username: wpUsername,
          first_name: firstName,
          last_name: lastName,
          phone,
        },
      });
    }

    if (action === "publish_listing") {
      const { title, content, image_urls, listing_id } = payload;
      // Android / multi-group publish support: accept `group_id` or `group_ids`
      // so a listing published from the mobile app also lands in the group(s)
      // on the Lovable web site. Single source of truth = public.listings.
      const rawGroupIds: string[] = Array.isArray(payload?.group_ids)
        ? payload.group_ids.filter((g: unknown) => typeof g === "string" && g)
        : (typeof payload?.group_id === "string" && payload.group_id ? [payload.group_id] : []);
      const source: string = typeof payload?.source === "string" ? payload.source : "";
      if (!title || !content) {
        return jsonResponse({ error: "title and content required" }, 400);
      }
      if (!Array.isArray(image_urls) || image_urls.length === 0) {
        return jsonResponse({ error: "at least one image is required" }, 400);
      }

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, phone, email, wp_user_id")
        .eq("user_id", uid)
        .single();
      if (profileError || !profileData) throw new Error("Profile not found");
      const profile = profileData as ProfileRow;
      profile.wp_user_password = await getWpAppPassword(supabase, uid);
      const wpActor = await ensureWpActor(supabase, uid);
      const mediaIds: number[] = [];
      let featured: number | null = null;

      for (const url of image_urls) {
        try {
          const media = await uploadMedia(wpActor.authHeader, url);
          mediaIds.push(media.id);
          if (featured === null) featured = media.id;
        } catch (userUploadError) {
          console.warn("media upload with user failed, retrying admin:", userUploadError);
          try {
            const media = await uploadMedia(adminAuthHeader(), url);
            mediaIds.push(media.id);
            if (featured === null) featured = media.id;
          } catch (adminUploadError) {
            console.error("media upload error:", adminUploadError);
          }
        }
      }

      if (!featured) {
        throw new Error("WordPress media upload failed: at least one image is required");
      }

      // Build the property payload. We deliberately omit `author` here:
      // the admin REST user may not have the `edit_others_properties` cap
      // required to assign a property to a different user at creation time.
      // We re-assign the author in a follow-up request below (best effort).
      const postBody: Record<string, unknown> = {
        title,
        content: withPublisherInfo(String(content), profile),
        status: "pending",
      };

      // Assign author so the listing appears under the user's name in
      // "À la une" / featured sections on Zwandako, not under "admin".
      if (wpActor.userId) {
        postBody.author = wpActor.userId;
      }

      if (featured) {
        postBody.featured_media = featured;
      }

      const createResult = await createPropertyWithFallback(postBody, wpActor);
      const postAuth = createResult.authHeader;
      const postRes = createResult.res;
      const postJson = createResult.json;
      const postText = createResult.text;

      // Best-effort: re-assign author if the create call dropped it.
      if (postRes.ok && postJson?.id && wpActor.userId && postJson.author !== wpActor.userId) {
        try {
          await fetchWpJson(`/properties/${postJson.id}`, {
            method: "POST",
            headers: {
              Authorization: adminAuthHeader(),
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ author: wpActor.userId }),
          });
        } catch (e) {
          console.warn("author reassign failed:", e);
        }
      }

      if (!postRes.ok && isWpPermissionError(postRes.status, postText)) {
        const admin = await getAdminCapabilities();
        console.error("WP permission error:", { status: postRes.status, body: postText, admin });

        if (listing_id) {
          await supabase
            .from("listings")
            .update({ zwandako_url: null })
            .eq("id", listing_id);
        }

        return jsonResponse({
          ok: true,
          wp_post_id: null,
          link: null,
          media_ids: mediaIds,
          mode: wpActor.mode,
          wp_sync_failed: true,
          error: "WordPress credentials or property permissions are invalid",
          details: admin,
        });
      }

      if (!postRes.ok || !postJson?.id) {
        throw new Error(
          `WP property create failed [${postRes.status}]: ${postText}`,
        );
      }

      // Attach all uploaded images to this property so the gallery is linked
      // to this specific listing (not orphaned in the media library).
      for (const mediaId of mediaIds) {
        try {
          await fetchWpJson(`/media/${mediaId}`, {
            method: "POST",
            headers: {
              Authorization: postAuth,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ post: postJson.id }),
          });
        } catch (e) {
          console.error("media attach error:", e);
        }
      }

      // Save the gallery on the property using Houzez's expected meta keys.
      // IMPORTANT: Houzez stores fave_property_images as an ARRAY OF STRINGS
      // (attachment IDs as strings), not integers. Sending integers makes the
      // gallery invisible on the front-end — only the featured image shows up.
      if (mediaIds.length > 0) {
        const mediaIdStrings = mediaIds.map((id) => String(id));
        try {
          const { res: upRes, text: upText } = await fetchWpJson(
            `/properties/${postJson.id}`,
            {
              method: "POST",
              headers: {
                Authorization: postAuth,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                meta: {
                  fave_property_images: mediaIdStrings,
                  fave_attachments: mediaIdStrings,
                },
              }),
            },
          );
          if (!upRes.ok) {
            console.warn(
              `property gallery update non-fatal [${upRes.status}]: ${upText}`,
            );
            // Fallback: try the admin auth header in case the user lacks the
            // edit_property_meta cap.
            await fetchWpJson(`/properties/${postJson.id}`, {
              method: "POST",
              headers: {
                Authorization: adminAuthHeader(),
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                meta: {
                  fave_property_images: mediaIdStrings,
                  fave_attachments: mediaIdStrings,
                },
              }),
            });
          }
        } catch (e) {
          console.error("property update error:", e);
        }
      }

      const zwandakoUrl = wpPublicLink(postJson);
      const createdListingIds: string[] = [];

      if (listing_id) {
        // Web flow: the client already inserted the row(s); just sync WP fields.
        const { error: updateError } = await supabase
          .from("listings")
          .update({
            wp_post_id: postJson.id,
            wp_media_ids: mediaIds,
            zwandako_url: zwandakoUrl,
          })
          .eq("id", listing_id);

        if (updateError) {
          throw new Error(`Listing sync failed: ${updateError.message}`);
        }
      } else if (rawGroupIds.length > 0) {
        // Android / external flow: insert one listing row per group so the
        // annonce appears in each group on the Lovable web site. We verify
        // membership server-side (service role bypasses RLS).
        const { data: memberRows, error: memberErr } = await supabase
          .from("group_members")
          .select("group_id")
          .eq("user_id", uid)
          .in("group_id", rawGroupIds);
        if (memberErr) throw new Error(`Group membership check failed: ${memberErr.message}`);
        const allowedGroupIds = (memberRows || []).map((r: any) => r.group_id);

        for (const gid of allowedGroupIds) {
          // Avoid duplicates: if a row for this wp_post_id already exists in this group, update it.
          const { data: existing } = await supabase
            .from("listings")
            .select("id")
            .eq("group_id", gid)
            .eq("wp_post_id", postJson.id)
            .maybeSingle();

          if (existing?.id) {
            await supabase
              .from("listings")
              .update({
                title,
                description: String(content),
                images: image_urls,
                wp_media_ids: mediaIds,
                zwandako_url: zwandakoUrl,
              })
              .eq("id", existing.id);
            createdListingIds.push(existing.id);
          } else {
            const { data: inserted, error: insertErr } = await supabase
              .from("listings")
              .insert({
                group_id: gid,
                user_id: uid,
                title,
                description: String(content),
                images: image_urls,
                wp_post_id: postJson.id,
                wp_media_ids: mediaIds,
                zwandako_url: zwandakoUrl,
              })
              .select("id")
              .single();
            if (insertErr) {
              console.error("android listing insert failed:", insertErr);
              continue;
            }
            if (inserted?.id) createdListingIds.push(inserted.id);
          }
        }
      }

      return jsonResponse({
        ok: true,
        wp_post_id: postJson.id,
        link: zwandakoUrl,
        media_ids: mediaIds,
        mode: wpActor.mode,
        source: source || undefined,
        listing_ids: createdListingIds,
      });
    }

    if (action === "list_posts") {
      const page = payload?.page || 1;
      const perPage = payload?.per_page || 20;
      const search = payload?.search ? `&search=${encodeURIComponent(payload.search)}` : "";
      const categories = payload?.categories ? `&categories=${encodeURIComponent(payload.categories)}` : "";
      const orderby = payload?.orderby ? `&orderby=${encodeURIComponent(payload.orderby)}` : "";
      const { res, json, text } = await fetchWpJson(
        `/posts?_embed&per_page=${perPage}&page=${page}${search}${categories}${orderby}`,
        {
          headers: { Authorization: adminAuthHeader() },
        },
      );

      if (!res.ok) {
        console.warn(`WP post list failed [${res.status}] — returning empty fallback`);
        return jsonResponse({ ok: true, posts: [], fallback: true, status: res.status });
      }

      return jsonResponse({ ok: true, posts: Array.isArray(json) ? json : [] });
    }

    if (action === "list_demandes") {
      // Fetch demandes immobilières from Zwandako.
      // Try common approaches: category slug then search fallback.
      const page = payload?.page || 1;
      const perPage = payload?.per_page || 30;
      const search = payload?.search ? `&search=${encodeURIComponent(payload.search)}` : "";

      // Attempt 1: resolve category "demandes-immobilieres"
      let posts: any[] = [];
      try {
        const catRes = await fetchWpJson(
          `/categories?slug=demandes-immobilieres`,
          { headers: { Authorization: adminAuthHeader() } },
        );
        const catId = Array.isArray(catRes.json) && catRes.json[0]?.id;
        if (catId) {
          const { res, json } = await fetchWpJson(
            `/posts?_embed&per_page=${perPage}&page=${page}&categories=${catId}${search}`,
            { headers: { Authorization: adminAuthHeader() } },
          );
          if (res.ok && Array.isArray(json)) posts = json;
        }
      } catch (_) { /* fall through */ }

      // Fallback: keyword search
      if (posts.length === 0) {
        const { res, json } = await fetchWpJson(
          `/posts?_embed&per_page=${perPage}&page=${page}&search=${encodeURIComponent(payload?.search || "recherche")}`,
          { headers: { Authorization: adminAuthHeader() } },
        );
        if (res.ok && Array.isArray(json)) posts = json;
      }

      return jsonResponse({ ok: true, posts });
    }

    if (action === "list_leads") {
      // Real Zwandako client requests (leads) — public endpoint.
      const perPage = payload?.per_page || 40;
      const page = payload?.page || 1;
      try {
        const res = await fetch(
          `https://zwandako.com/wp-json/zwandako/v1/requests/public?per_page=${perPage}&page=${page}`,
          { headers: { Accept: "application/json" } },
        );
        const text = await res.text();
        let json: any = null;
        try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
        if (!res.ok) {
          return jsonResponse({ ok: false, error: `zwandako leads [${res.status}]: ${text.slice(0, 200)}`, items: [] }, 200);
        }
        const items = json?.data?.items || json?.items || [];
        return jsonResponse({ ok: true, items });
      } catch (e) {
        return jsonResponse({ ok: false, error: String(e), items: [] }, 200);
      }
    }


    if (action === "me_access") {
      const actor = await ensureWpActor(supabase, uid);
      const abs = await fetch(`https://zwandako.com/wp-json/zwandako/v1/me/access`, {
        headers: { Authorization: actor.authHeader, Accept: 'application/json' },
      });
      const absText = await abs.text();
      let absJson: any = null;
      try { absJson = absText ? JSON.parse(absText) : null; } catch { /* ignore */ }
      if (!abs.ok) return jsonResponse({ ok: false, error: `access [${abs.status}]: ${absText.slice(0,200)}` }, 200);
      return jsonResponse({ ok: true, access: absJson });
    }

    if (action === "take_lead") {
      const leadId = Number(payload?.lead_id);
      if (!leadId) return jsonResponse({ ok: false, error: "lead_id required" }, 400);
      const actor = await ensureWpActor(supabase, uid);
      const res = await fetch(`https://zwandako.com/wp-json/zwandako/v1/requests/${leadId}/claim`, {
        method: "POST",
        headers: { Authorization: actor.authHeader, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({}),
      });
      const text = await res.text();
      let json: any = null;
      try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
      if (!res.ok) return jsonResponse({ ok: false, error: json?.message || text.slice(0,300), code: json?.code, status: res.status }, 200);
      return jsonResponse({ ok: true, claim: json });
    }

    if (action === "list_my_leads") {
      const actor = await ensureWpActor(supabase, uid);
      const page = payload?.page || 1;
      const perPage = payload?.per_page || 40;
      const status = payload?.status ? `&status=${encodeURIComponent(payload.status)}` : "";
      const res = await fetch(`https://zwandako.com/wp-json/zwandako/v1/requests/my?per_page=${perPage}&page=${page}${status}`, {
        headers: { Authorization: actor.authHeader, Accept: "application/json" },
      });
      const text = await res.text();
      let json: any = null;
      try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
      if (!res.ok) return jsonResponse({ ok: false, error: text.slice(0,300), items: [] }, 200);
      const items = json?.data?.items || json?.items || json || [];
      return jsonResponse({ ok: true, items });
    }

    if (action === "mark_contacted") {
      const leadId = Number(payload?.lead_id);
      const newStatus = (payload?.status || "contacted").toString();
      const reason = (payload?.reason || "").toString();
      if (!leadId) return jsonResponse({ ok: false, error: "lead_id required" }, 400);
      const actor = await ensureWpActor(supabase, uid);
      const res = await fetch(`https://zwandako.com/wp-json/zwandako/v1/requests/${leadId}/status`, {
        method: "POST",
        headers: { Authorization: actor.authHeader, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ status: newStatus, reason }),
      });
      const text = await res.text();
      let json: any = null;
      try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
      if (!res.ok) return jsonResponse({ ok: false, error: text.slice(0,300) }, 200);
      return jsonResponse({ ok: true, result: json });
    }

    if (action === "debug_admin") {
      const capabilities = await getAdminCapabilities();
      return jsonResponse({ ...capabilities, request_ok: true });
    }

    return jsonResponse({ error: "unknown action" }, 400);
  } catch (err) {
    console.error("wp-proxy error:", err);
    const msg = err instanceof Error ? err.message : String(err);
    return jsonResponse({ ok: false, error: msg }, 500);
  }
});
