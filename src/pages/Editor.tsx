import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { api, type DocumentDetail } from "../api";
import QuillEditor from "../components/QuillEditor";
import SharePanel from "../components/SharePanel";

const AUTOSAVE_DELAY_MS = 1500;

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const documentId = Number(id);
  const navigate = useNavigate();

  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [title, setTitle] = useState("");
  const [titleDirty, setTitleDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "dirty" | "saving" | "saved">("idle");

  const htmlRef = useRef<string>("");
  const htmlDirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getDocument(documentId)
      .then((loaded) => {
        if (cancelled) return;
        setDoc(loaded);
        setTitle(loaded.title);
        htmlRef.current = loaded.content_html;
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load");
      });
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  const save = async () => {
    if (!doc) return;
    setSaveState("saving");
    try {
      const updated = await api.updateDocument(doc.id, {
        ...(htmlDirtyRef.current ? { content_html: htmlRef.current } : {}),
        ...(titleDirty ? { title } : {}),
      });
      htmlDirtyRef.current = false;
      setTitleDirty(false);
      setDoc(updated);
      setTitle(updated.title);
      setSaveState("saved");
    } catch (err) {
      setSaveState("dirty");
      setError(err instanceof Error ? err.message : "Save failed");
    }
  };

  const scheduleSave = () => {
    setSaveState("dirty");
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void save();
    }, AUTOSAVE_DELAY_MS);
  };

  const readOnly = doc !== null && doc.role === "viewer";

  if (error && !doc) {
    return (
      <div className="app-shell">
        <p className="error-text" role="alert">{error}</p>
        <Link to="/">Back to documents</Link>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="app-shell">
        <p className="hint-text">Loading document...</p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="topbar">
        <Link to="/">&larr; All documents</Link>
        <span className={`badge ${doc.role}`}>{doc.role}</span>
      </div>

      {readOnly && (
        <p className="readonly-banner" role="status">
          Read only - this document is shared with you as a viewer. Ask the owner
          ({doc.owner_email}) for edit access to make changes.
        </p>
      )}

      <div className="editor-header">
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setTitleDirty(true);
            if (!readOnly) scheduleSave();
          }}
          aria-label="Document title"
        />
        {!readOnly && (
          <>
            <span className="save-state" data-testid="save-state">
              {saveState === "saving"
                ? "Saving..."
                : saveState === "dirty"
                  ? "Unsaved changes"
                  : saveState === "saved"
                    ? "Saved"
                    : ""}
            </span>
            <button className="btn" onClick={() => void save()}>
              Save now
            </button>
            <button
              className="btn secondary"
              onClick={() => {
                const hasUnsaved =
                  htmlDirtyRef.current || titleDirty || saveState === "dirty";
                if (!hasUnsaved || window.confirm("Discard unsaved changes and close?")) {
                  navigate("/");
                }
              }}
            >
              Close
            </button>
          </>
        )}
      </div>

      {error && doc && <p className="error-text" role="alert">{error}</p>}

      <QuillEditor
        initialHtml={doc.content_html}
        readOnly={readOnly}
        onChange={(html) => {
          htmlDirtyRef.current = true;
          htmlRef.current = html;
          scheduleSave();
        }}
      />

      {doc.role === "owner" && <SharePanel documentId={doc.id} />}
    </div>
  );
}
