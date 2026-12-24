import { useEffect, useState } from "react";

import { api, ApiError, type Share, type SharePermission } from "../api";

interface SharePanelProps {
  documentId: number;
}

export default function SharePanel({ documentId }: SharePanelProps) {
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<SharePermission>("view");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    try {
      setShares(await api.listShares(documentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shares");
    }
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  const grant = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setError(null);
    try {
      setShares(await api.grantShare(documentId, email, permission));
      setMessage(`Shared with ${email} as ${permission === "edit" ? "editor" : "viewer"}.`);
      setEmail("");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : err instanceof Error
            ? err.message
            : "Sharing failed",
      );
    }
  };

  const changePermission = async (share: Share, next: SharePermission) => {
    setError(null);
    try {
      setShares(await api.updateShare(documentId, share.id, next));
      setMessage(`Updated ${share.user_email} to ${next === "edit" ? "editor" : "viewer"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  const revoke = async (share: Share) => {
    if (!window.confirm(`Revoke access for ${share.user_email}?`)) return;
    setError(null);
    try {
      setShares(await api.revokeShare(documentId, share.id));
      setMessage(`Revoked access for ${share.user_email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed");
    }
  };

  return (
    <section className="share-panel" aria-label="Sharing">
      <h2>Sharing</h2>
      {error && <p className="error-text" role="alert">{error}</p>}
      {message && <p className="hint-text" role="status">{message}</p>}
      <form className="share-form" onSubmit={grant}>
        <input
          type="email"
          placeholder="Share with (email)"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Share with email"
          required
        />
        <select
          value={permission}
          onChange={(e) => setPermission(e.target.value as SharePermission)}
          aria-label="Share permission"
        >
          <option value="view">Can view</option>
          <option value="edit">Can edit</option>
        </select>
        <button className="btn" type="submit">
          Share
        </button>
      </form>
      <ul className="doc-list">
        {(shares ?? []).map((share) => (
          <li className="share-row" key={share.id}>
            <span>
              {share.user_email}{" "}
              <span className={`badge ${share.permission}`}>
                {share.permission === "edit" ? "editor" : "viewer"}
              </span>
            </span>
            <span>
              <select
                value={share.permission}
                onChange={(e) =>
                  void changePermission(share, e.target.value as SharePermission)
                }
                aria-label={`Permission for ${share.user_email}`}
              >
                <option value="view">Can view</option>
                <option value="edit">Can edit</option>
              </select>{" "}
              <button className="btn link danger-text" onClick={() => void revoke(share)}>
                Revoke
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
