import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api, ApiError, type DocumentSummary } from "../api";
import { useAuth } from "../auth";

const ALLOWED_UPLOAD_EXTENSIONS = [".txt", ".md"];
const ALLOWED_UPLOAD_LABEL = "Only .txt and .md files can be imported.";

function RenameDialog({
  currentTitle,
  onCancel,
  onSave,
}: {
  currentTitle: string;
  onCancel: () => void;
  onSave: (title: string) => void;
}) {
  const [title, setTitle] = useState(currentTitle);
  return (
    <div className="dialog-backdrop" data-testid="rename-dialog">
      <div className="dialog-card">
        <h2>Rename document</h2>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Document title"
        />
        <button className="btn secondary" onClick={onCancel}>
          Cancel
        </button>{" "}
        <button className="btn" onClick={() => onSave(title)}>
          Save name
        </button>
      </div>
    </div>
  );
}

export default function DocumentsPage() {
  const { email, logout } = useAuth();
  const navigate = useNavigate();
  const [docs, setDocs] = useState<DocumentSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<DocumentSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refresh = async () => {
    try {
      setDocs(await api.listDocuments());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents");
    }
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const owned = (docs ?? []).filter((d) => d.role === "owner");
  const shared = (docs ?? []).filter((d) => d.role !== "owner");

  const onCreate = async () => {
    const doc = await api.createDocument();
    navigate(`/documents/${doc.id}`);
  };

  const onDelete = async (doc: DocumentSummary) => {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    await api.deleteDocument(doc.id);
    void refresh();
  };

  const onFileChosen = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    if (!ALLOWED_UPLOAD_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
      setError(`"${file.name}" was not imported. ${ALLOWED_UPLOAD_LABEL}`);
      return;
    }
    try {
      const created = await api.importFile(file);
      navigate(`/documents/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        setError(err.detail);
      } else {
        setError(err instanceof Error ? err.message : "Import failed");
      }
    }
  };

  return (
    <div className="app-shell">
      <div className="topbar">
        <h1>Mini Docs</h1>
        <div>
          <span className="hint-text">Signed in as {email ?? "..."}</span>{" "}
          <button className="btn secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      </div>

      <div>
        <button className="btn" onClick={() => void onCreate().catch((e) => setError(String(e)))}>
          New document
        </button>{" "}
        <button className="btn secondary" onClick={() => fileInputRef.current?.click()}>
          Import .txt / .md file
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md"
          style={{ display: "none" }}
          onChange={(e) => void onFileChosen(e)}
          aria-label="Import file"
        />
        <p className="hint-text">{ALLOWED_UPLOAD_LABEL}</p>
      </div>

      {error && (
        <p className="error-text" role="alert" data-testid="upload-error">
          {error}
        </p>
      )}

      <h2 className="section-heading">Owned documents</h2>
      {docs === null ? (
        <p className="hint-text">Loading...</p>
      ) : owned.length === 0 ? (
        <p className="hint-text">No owned documents yet.</p>
      ) : (
        <ul className="doc-list" data-testid="owned-list">
          {owned.map((doc) => (
            <li className="doc-row" key={doc.id}>
              <a className="doc-title-link" href={`/documents/${doc.id}`}>
                {doc.title}
              </a>
              <span>
                <span className="badge owner">owner</span>{" "}
                <button className="btn link" onClick={() => setRenaming(doc)}>
                  Rename
                </button>{" "}
                <button className="btn link danger-text" onClick={() => void onDelete(doc)}>
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="section-heading">Shared with you</h2>
      {docs === null ? (
        <p className="hint-text">Loading...</p>
      ) : shared.length === 0 ? (
        <p className="hint-text" data-testid="shared-empty">
          Nothing has been shared with you yet.
        </p>
      ) : (
        <ul className="doc-list" data-testid="shared-list">
          {shared.map((doc) => (
            <li className="doc-row" key={doc.id}>
              <a className="doc-title-link" href={`/documents/${doc.id}`}>
                {doc.title}
              </a>
              <span>
                <span className={`badge ${doc.role}`}>
                  {doc.role === "editor" ? "can edit" : "can view"}
                </span>{" "}
                <span className="hint-text">shared by {doc.owner_email}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {renaming && (
        <RenameDialog
          currentTitle={renaming.title}
          onCancel={() => setRenaming(null)}
          onSave={async (title) => {
            const target = renaming;
            setRenaming(null);
            await api.updateDocument(target.id, { title });
            void refresh();
          }}
        />
      )}
    </div>
  );
}
