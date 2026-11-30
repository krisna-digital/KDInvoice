import { getSupabase, getSession, signOut } from "../services/supabase.js";

export async function requireAuth() {
  try {
    const session = await getSession();
    if (!session) {
      window.location.href = "/login.html";
      return null;
    }
    return session;
  } catch (e) {
    window.location.href = "/login.html";
    return null;
  }
}

export async function redirectIfAuthed() {
  try {
    const session = await getSession();
    if (session) {
      window.location.href = "/dashboard.html";
      return true;
    }
  } catch (e) {}
  return false;
}

export async function login(email, password) {
  const sb = getSupabase();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function logout() {
  await signOut();
  window.location.href = "/login.html";
}

export async function resetPassword(email) {
  const sb = getSupabase();
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + "/login.html",
  });
  if (error) throw error;
}

export async function currentUser() {
  try {
    return await (await import("../services/supabase.js")).getUser();
  } catch (e) {
    return null;
  }
}