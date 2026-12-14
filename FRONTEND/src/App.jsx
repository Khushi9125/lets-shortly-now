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
const MAX_RECENT = 10; // older links drop off the list, along with their delete tokens

// Top-level component. Holds the shared state (user, result, error, loading,
// recent links) and passes it down to AuthForm, ShortenForm, ResultCard, and
// either MyLinks (logged in) or RecentLinks (guest).
export default function App() {
  const [result, setResult] = useState(null);   // last created link
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);// true while a request is in flight
  const [user, setUser] = useState(null);       // { id, name, email } when logged in
  const [showAuth, setShowAuth] = useState(false);
  // MyLinks refetches whenever this changes, so we bump it after a create or delete.
  const [reloadKey, setReloadKey] = useState(0);

  // Passing a function to useState means localStorage is only read on the
  // first render, not on every re-render.
  const [recent, setRecent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
      return [];
    }
  });

  // Persist the recent links whenever they change.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
  }, [recent]);

  // On page load, if there's a saved token, ask the backend who it belongs to.
  useEffect(() => {
    if (!getToken()) return;
    let ignore = false; // skip the update if the effect was cleaned up first
    getMe()
      .then((data) => {
        if (!ignore) setUser(data.user);
      })
      .catch(() => {
        clearToken(); // expired or invalid token, so just continue as a guest
      });
    return () => {
      ignore = true;
    };
  }, []);

  const logout = () => {
    clearToken();
    setUser(null);
  };

  // Called by AuthForm. mode is "login" or "register".
  const handleAuth = async (mode, { name, email, password }) => {
    setError("");
    setLoading(true);
    try {
      const data =
        mode === "register" ? await register(name, email, password) : await login(email, password);
      saveToken(data.token);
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

  // Called by ShortenForm. Returns true on success so the form knows to clear its inputs.
  const handleShorten = async (url, customName, expiresIn) => {
    setError("");
    setLoading(true);
    try {
      const data = await createShortUrl(url, customName, expiresIn);
      const link = {
        shortUrl: data.shortUrl,
        originalUrl: data.originalUrl,
        expiresAt: data.expiresAt,     // null means it never expires
        deleteToken: data.deleteToken, // the backend doesn't keep this, so this browser has the only copy
      };
      setResult(link);
      // Newest first, capped at MAX_RECENT. We build a new array instead of
      // pushing into the old one, since state must not be mutated.
      setRecent((prev) => [link, ...prev].slice(0, MAX_RECENT));
      setReloadKey((k) => k + 1); // so MyLinks picks up the new link
      return true;
    } catch (err) {
      setResult(null);
      setError(err.message);
      if (err.status === 401) logout();         // login expired, fall back to guest mode
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Called by RecentLinks or MyLinks. A link can actually be deleted if we have
  // its delete token or we're logged in (the backend then checks ownership).
  // Otherwise it's only removed from the local list.
  const handleDelete = async (link) => {
    const canDelete = Boolean(link.deleteToken || user);
    // Deleting can't be undone, so ask first.
    const message = canDelete
      ? `Delete ${link.shortUrl}? It will stop working for everyone.`
      : `Remove ${link.shortUrl} from this list? (It was made before deleting was possible, so the link itself keeps working.)`;
    if (!window.confirm(message)) return;

    setError("");
    if (canDelete) {
      try {
        await deleteShortUrl(getShortId(link.shortUrl), link.deleteToken);
      } catch (err) {
        // If it's already gone (deleted or expired), still remove it from the list.
        if (!/doesn't exist/i.test(err.message)) {
          setError(err.message);
          return; // leave it in the list so the user can retry
        }
      }
    }

    setRecent((prev) => prev.filter((l) => l.shortUrl !== link.shortUrl));
    // Hide the result card too if it's showing this link.
    setResult((prev) => (prev?.shortUrl === link.shortUrl ? null : prev));
    setReloadKey((k) => k + 1);
  };

  return (
    <main className="container">
      {/* Logged-in user, or a login button */}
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

      {/* Logged in: links from the account. Guest: links saved in this browser. */}
      {user ? (
        <MyLinks reloadKey={reloadKey} onDelete={handleDelete} />
      ) : (
        <RecentLinks links={recent} onDelete={handleDelete} />
      )}
    </main>
  );
}
