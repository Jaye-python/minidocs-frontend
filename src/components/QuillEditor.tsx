import { useEffect, useRef } from "react";
import Quill from "quill";
import "quill/dist/quill.snow.css";

interface QuillEditorProps {
  initialHtml: string;
  readOnly?: boolean;
  onChange?: (html: string) => void;
  onReady?: (quill: Quill) => void;
}

const TOOLBAR_OPTIONS = [
  [{ header: [1, 2, 3, false] }],
  ["bold", "italic", "underline"],
  [{ list: "ordered" }, { list: "bullet" }],
  ["clean"],
];

export default function QuillEditor({
  initialHtml,
  readOnly = false,
  onChange,
  onReady,
}: QuillEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const quillRef = useRef<Quill | null>(null);
  const onChangeRef = useRef(onChange);
  const onReadyRef = useRef(onReady);
  onChangeRef.current = onChange;
  onReadyRef.current = onReady;

  useEffect(() => {
    if (!editorRef.current) return;
    const quill = new Quill(editorRef.current, {
      theme: "snow",
      readOnly,
      modules: { toolbar: TOOLBAR_OPTIONS },
    });
    quill.root.innerHTML = initialHtml || "";
    quill.on("text-change", () => {
      onChangeRef.current?.(quill.root.innerHTML);
    });
    quillRef.current = quill;
    onReadyRef.current?.(quill);
    return () => {
      quillRef.current = null;
      if (editorRef.current) editorRef.current.innerHTML = "";
    };
    // The editor instance is intentionally mounted exactly once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    quillRef.current?.enable(!readOnly);
  }, [readOnly]);

  return (
    <div className="quill-wrapper" data-testid="quill-wrapper">
      <div ref={editorRef} />
    </div>
  );
}
