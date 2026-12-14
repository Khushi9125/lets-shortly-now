import { useEffect, useState } from "react";
import {
  createShortUrl,
  deleteShortUrl,
  getShortId,
  getToken,
  saveToken,
  clearToken,
} from "./api/shorturl.js";
import { login, register, getMe } from "./api/auth.js";
import AuthForm from "./components/AuthForm.jsx";
import ShortenForm from "./components/ShortenForm.jsx";
import ResultCard from "./components/ResultCard.jsx";
import RecentLinks from "./components/RecentLinks.jsx";
import MyLinks from "./components/MyLinks.jsx";
import "./App.css";

const STORAGE_KEY = "recentLinks";
const MAX_RECENT = 10; // links beyond this drop off the list (and their delete key with them)

// ─────────────────────────────────────────────────────────────
// App = the "brain". It holds the STATE and passes pieces of it
// down to child components as PROPS.
//
//   App (state: user, result, error, loading, recent)
//    ├─ AuthForm     ← gets onSubmit (login/register), shown when you click "Log in"
//    ├─ ShortenForm  ← gets onShorten + loading
//    ├─ ResultCard   ← gets the result
//    └─ MyLinks (logged in) OR RecentLinks (guest) ← gets onDelete
// ─────────────────────────────────────────────────────────────
export default function App() {
  const [result, setResult] = useState(null);   // last created link, or null
  const [error, setError] = useState("");       // error message to show, or ""
  const [loading, setLoading] = useState(false);// true while waiting for backend
  const [user, setUser] = useState(null);       // { id, name, email } when logged in
  const [showAuth, setShowAuth] = useState(false); // is the login form open?
  // Bump this number to tell MyLinks "reload your list" (after create/delete)
  const [reloadKey, setReloadKey] = useState(0);

  // Load saved links from the browser's localStorage ONCE, on first render.
  // (Passing a function to useState = only run it the first time.)
  const [recent, setRecent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
      return [];
    }
  });

  // useEffect = "after rendering, do this side job".
  // [recent] = only re-run when `recent` changes → save it to localStorage.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
  }, [recent]);

  // On first load: if we saved a token last time, ask the backend "who is this?".
  // [] = run only once, when the page opens.
  useEffect(() => {
    if (!getToken()) return;
    let ignore = false; // same race-condition guard as in RecentLinks
    getMe()
      .then((data) => {
        if (!ignore) setUser(data.user);
      })
      .catch(() => {
        clearToken(); // token expired or fake → forget it, carry on as a guest
      });
    return () => {
      ignore = true;
    };
  }, []);

  const logout = () => {
    clearToken();
    setUser(null);
  };

  // Called by AuthForm. mode = "login" | "register"
  const handleAuth = async (mode, { name, email, password }) => {
    setError("");
    setLoading(true);
    try {
      const data =
        mode === "register" ? await register(name, email, password) : await login(email, password);
      saveToken(data.token); // remember the "ID card" for next requests and refreshes
      setUser(data.user);
      setShowAuth(false);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Called by ShortenForm. Returns true/false so the form knows whether to clear.
  const handleShorten = async (url, customName, expiresIn) => {
    setError("");
    setLoading(true);
    try {
      const data = await createShortUrl(url, customName, expiresIn); // talks to the backend
      const link = {
        shortUrl: data.shortUrl,
        originalUrl: data.originalUrl,
        expiresAt: data.expiresAt,     // null = never
        deleteToken: data.deleteToken, // secret: the ONLY copy is here, in this browser
      };
      setResult(link);
      // Add to the front, keep only the latest MAX_RECENT.
      // Never change state directly (recent.push ❌); always make a NEW array.
      setRecent((prev) => [link, ...prev].slice(0, MAX_RECENT));
      setReloadKey((k) => k + 1); // logged in → MyLinks reloads and shows it
      return true;
    } catch (err) {
      setResult(null);
      setError(err.message);                    // your backend's friendly message
      if (err.status === 401) logout();         // login expired → back to guest mode
      return false;
    } finally {
      setLoading(false);                        // runs on success AND on error
    }
  };

  // Called by RecentLinks or MyLinks when you click 🗑 on a link.
  // We can really delete it if we have its key (guest link) OR we're logged in
  // (the backend then checks we're the owner).
  const handleDelete = async (link) => {
    const canDelete = Boolean(link.deleteToken || user);
    // window.confirm shows the browser's OK/Cancel box. Deleting can't be undone!
    const message = canDelete
      ? `Delete ${link.shortUrl}? It will stop working for everyone.`
      : `Remove ${link.shortUrl} from this list? (It was made before deleting was possible, so the link itself keeps working.)`;
    if (!window.confirm(message)) return;

    setError("");
    if (canDelete) {
      try {
        await deleteShortUrl(getShortId(link.shortUrl), link.deleteToken);
      } catch (err) {
        // Already gone (deleted or expired)? Fine: still remove it from the list.
        if (!/doesn't exist/i.test(err.message)) {
          setError(err.message);
          return; // keep it in the list so the user can try again
        }
      }
    }

    // .filter() makes a NEW array without that link
    setRecent((prev) => prev.filter((l) => l.shortUrl !== link.shortUrl));
    // If it's the one shown in the result card, hide the card too
    setResult((prev) => (prev?.shortUrl === link.shortUrl ? null : prev));
    setReloadKey((k) => k + 1); // refresh MyLinks too
  };

  return (
    <main className="container">
      {/* Top bar: who's logged in, or a button to log in */}
      <nav className="auth-bar">
        {user ? (
          <>
            <span>
              Hi, <strong>{user.name}</strong> 👋
            </span>
            <button type="button" className="link-button" onClick={logout}>
              Log out
            </button>
          </>
        ) : (
          !showAuth && (
            <button type="button" className="link-button" onClick={() => setShowAuth(true)}>
              Log in / Sign up
            </button>
          )
        )}
      </nav>

      <header>
        <h1>Lets Shortly Now!</h1>
        <p className="tagline">Turn long, messy links into short ones you can share.</p>
      </header>

      {showAuth && !user && (
        <AuthForm
          onSubmit={handleAuth}
          onCancel={() => {
            setShowAuth(false);
            setError("");
          }}
          loading={loading}
        />
      )}

      <ShortenForm onShorten={handleShorten} loading={loading} />

      {/* "condition && <X/>" = show X only if condition is true */}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <ResultCard
          shortUrl={result.shortUrl}
          originalUrl={result.originalUrl}
          expiresAt={result.expiresAt}
        />
      )}

      {/* Logged in → links from your account. Guest → links saved in this browser. */}
      {user ? (
        <MyLinks reloadKey={reloadKey} onDelete={handleDelete} />
      ) : (
        <RecentLinks links={recent} onDelete={handleDelete} />
      )}
    </main>
  );
}
