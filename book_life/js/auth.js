// Session with Supabase Auth: sign in, sign out and ask who is inside.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js";

const AUTH_STORAGE_KEY = "book_life_auth";

// The session lives only while the tab is open. After closing it the person has
// to sign in again, because this book is private and may be opened on shared
// computers. If sessionStorage is blocked, the session stays in memory and is
// lost on reload.
function create_session_only_storage() {
  const memory = new Map();
  return {
    getItem(key) {
      try {
        return globalThis.sessionStorage.getItem(key);
      } catch {
        return memory.get(key) ?? null;
      }
    },
    setItem(key, value) {
      try {
        globalThis.sessionStorage.setItem(key, value);
      } catch {
        memory.set(key, value);
      }
    },
    removeItem(key) {
      try {
        globalThis.sessionStorage.removeItem(key);
      } catch {
        memory.delete(key);
      }
    },
  };
}

// The session used to be stored permanently and survived closing the browser.
// That trace is deleted so that no old session is left on the device.
try {
  globalThis.localStorage.removeItem(AUTH_STORAGE_KEY);
} catch {
  // Without available storage there is nothing to delete.
}

// Single client for the whole application. The other modules import it from
// here. The storage key carries the project prefix so as not to clash with
// other projects on the same domain.
export const supabase_client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storageKey: AUTH_STORAGE_KEY,
    storage: create_session_only_storage(),
    persistSession: true,
    autoRefreshToken: true,
  },
});

// Returns the stored session or null. It never throws: if something fails, it
// is treated as "no session".
export async function get_current_session() {
  try {
    const { data, error } = await supabase_client.auth.getSession();
    if (error) return null;
    return data.session;
  } catch {
    return null;
  }
}

// Returns { ok: true } or { ok: false, message } with the message ready to
// show.
export async function sign_in(email, password) {
  try {
    const { error } = await supabase_client.auth.signInWithPassword({
      email,
      password,
    });
    if (error) return { ok: false, message: translate_auth_error(error) };
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.",
    };
  }
}

export async function sign_out() {
  try {
    await supabase_client.auth.signOut();
  } catch {
    // Even if the network fails, the local session is deleted so that the
    // screen goes back to sign-in.
    await supabase_client.auth.signOut({ scope: "local" });
  }
}

// Tells when the session changes (sign in, sign out, expiry). It returns the
// function to stop listening.
export function on_session_change(callback) {
  const { data } = supabase_client.auth.onAuthStateChange((event, session) => {
    // It is deferred so as not to call Supabase inside its own callback, which
    // can block it.
    setTimeout(() => callback(event, session), 0);
  });
  return () => data.subscription.unsubscribe();
}

// Name shown in the application. If it cannot be read, it returns null and the
// UI uses a generic greeting.
export async function get_display_name(user_id) {
  try {
    const { data, error } = await supabase_client
      .from("profiles")
      .select("display_name")
      .eq("id", user_id)
      .maybeSingle();
    if (error || !data) return null;
    return data.display_name;
  } catch {
    return null;
  }
}

function translate_auth_error(error) {
  const code = error.code || "";
  const text = (error.message || "").toLowerCase();

  if (
    code === "invalid_credentials" || text.includes("invalid login credentials")
  ) {
    return "Correo o contraseña incorrectos.";
  }
  if (code === "over_request_rate_limit" || error.status === 429) {
    return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
  }
  if (text.includes("failed to fetch") || text.includes("network")) {
    return "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.";
  }
  return "No se pudo iniciar sesión. Inténtalo de nuevo.";
}
