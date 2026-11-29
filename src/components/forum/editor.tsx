"use client";

import { mergeAttributes, Node } from "@tiptap/core";
import { type Editor, EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { cn } from "cn";
import {
  Bold,
  Code,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Strikethrough,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import type { BodyDoc } from "@/lib/content/body";
import { downscale, UPLOAD_MAX_BYTES } from "@/lib/media/downscale";

/** Image uploaded by the member: the page renders it from `mediaId`; `src` is the preview here. */
const ImageNode = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    mediaId: { default: null },
    src: { default: null },
    alt: { default: "" },
  }),
  parseHTML: () => [{ tag: "figure[data-media-id]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "figure",
    mergeAttributes({ "data-media-id": HTMLAttributes.mediaId, class: "mbs-editor-figure" }),
    ["img", { src: HTMLAttributes.src, alt: HTMLAttributes.alt }],
  ],
});

function ToolButton({
  label,
  active,
  onClick,
  disabled,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex size-11 items-center justify-center disabled:opacity-40",
        active ? "bg-foreground text-background" : "hover:bg-granite",
      )}
    >
      {children}
    </button>
  );
}

const isEmpty = (doc: BodyDoc) =>
  !doc.content.length ||
  (doc.content.length === 1 &&
    doc.content[0]!.type === "paragraph" &&
    !doc.content[0]!.content?.length);

function readDraft(key: string | undefined): BodyDoc | null {
  if (!key) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { doc: BodyDoc; at: number };
    // Drafts older than 30 days are dropped.
    if (Date.now() - parsed.at > 30 * 86_400_000) return null;
    return parsed.doc?.type === "doc" && !isEmpty(parsed.doc) ? parsed.doc : null;
  } catch {
    return null;
  }
}

export function clearDraft(key: string | undefined) {
  if (!key) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // storage blocked: nothing to clear
  }
}

/**
 * Simple editor of the forum (D-83): bold, italic, link, lists, quote, code and
 * images (button, drag or paste). Writes the JSON into the hidden field `name`;
 * the server rebuilds it from the allowed blocks. With `draftKey`, the text is
 * kept in this browser until it is sent (automatic draft).
 */
export function ForumEditor({
  name = "body",
  initial,
  labelId,
  draftKey,
  describedBy,
  invalid,
}: {
  name?: string;
  initial: BodyDoc;
  labelId: string;
  draftKey?: string;
  describedBy?: string;
  invalid?: boolean;
}) {
  const [json, setJson] = useState(() => JSON.stringify(initial));
  const [restored, setRestored] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileId = useId();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Drop and paste handlers are created once; they reach the editor through this ref.
  const editorRef = useRef<Editor | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        horizontalRule: false,
        codeBlock: false,
        underline: false,
        link: { openOnClick: false, autolink: true, protocols: ["http", "https"] },
      }),
      ImageNode,
    ],
    content: initial,
    editorProps: {
      attributes: {
        class: "prose-mbs min-h-44 max-w-none p-4 outline-none",
        "aria-labelledby": labelId,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
        "aria-multiline": "true",
        role: "textbox",
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
          f.type.startsWith("image/"),
        );
        if (!files.length) return false;
        event.preventDefault();
        void uploadFiles(files);
        return true;
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
          f.type.startsWith("image/"),
        );
        if (!files.length) return false;
        void uploadFiles(files);
        return true;
      },
    },
    // A draft from an earlier visit comes back when the editor starts empty.
    onCreate: ({ editor: e }) => {
      if (!draftKey || !isEmpty(initial)) return;
      const draft = readDraft(draftKey);
      if (!draft) return;
      e.commands.setContent(draft);
      setJson(JSON.stringify(draft));
      setRestored(true);
    },
    onUpdate: ({ editor: e }) => {
      const doc = e.getJSON() as BodyDoc;
      setJson(JSON.stringify(doc));
      if (!draftKey) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        try {
          if (isEmpty(doc)) window.localStorage.removeItem(draftKey);
          else window.localStorage.setItem(draftKey, JSON.stringify({ doc, at: Date.now() }));
        } catch {
          // storage full or blocked: the draft just isn't kept
        }
      }, 600);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // Sending the form drops the draft; a save still waiting must not bring it back.
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const form = wrapperRef.current?.closest("form");
    const cancel = () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = null;
    };
    const onSubmit = () => {
      cancel();
      clearDraft(draftKey);
    };
    form?.addEventListener("submit", onSubmit);
    return () => {
      form?.removeEventListener("submit", onSubmit);
      cancel();
    };
  }, [draftKey]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            strike: e.isActive("strike"),
            code: e.isActive("code"),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            quote: e.isActive("blockquote"),
            link: e.isActive("link"),
          }
        : null,
  });

  const chain = () => editor!.chain().focus();

  async function uploadFiles(files: File[]) {
    setError(null);
    for (const file of files.slice(0, 10)) {
      setUploading((n) => n + 1);
      try {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name}: não é uma imagem.`);
        if (file.size > UPLOAD_MAX_BYTES) throw new Error(`${file.name}: passa de 20 MB.`);
        let blob: Blob = file;
        try {
          blob = await downscale(file);
        } catch {
          // HEIC and others the browser cannot draw go as they are.
        }
        const form = new FormData();
        form.set("file", blob, file.name.replace(/\.\w+$/, ".jpg"));
        const res = await fetch("/forum/imagens", { method: "POST", body: form });
        const out = (await res.json().catch(() => ({}))) as {
          id?: string;
          src?: string;
          error?: string;
        };
        if (!res.ok || !out.id) throw new Error(out.error ?? "Não foi possível enviar a imagem.");
        editorRef.current
          ?.chain()
          .focus()
          .insertContent([
            { type: "image", attrs: { mediaId: out.id, src: out.src, alt: "" } },
            { type: "paragraph" },
          ])
          .run();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Não foi possível enviar a imagem.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  return (
    <div ref={wrapperRef} className="grid gap-2">
      <div className={cn("border-2", invalid ? "border-destructive" : "border-foreground")}>
        <input type="hidden" name={name} value={json} />
        <div
          role="toolbar"
          aria-label="Formatação"
          className="flex flex-wrap gap-0.5 border-b border-border p-1"
        >
          <ToolButton
            label="Negrito"
            active={state?.bold}
            onClick={() => chain().toggleBold().run()}
          >
            <Bold className="size-5" aria-hidden />
          </ToolButton>
          <ToolButton
            label="Itálico"
            active={state?.italic}
            onClick={() => chain().toggleItalic().run()}
          >
            <Italic className="size-5" aria-hidden />
          </ToolButton>
          <ToolButton
            label="Tachado"
            active={state?.strike}
            onClick={() => chain().toggleStrike().run()}
          >
            <Strikethrough className="size-5" aria-hidden />
          </ToolButton>
          <ToolButton
            label="Link"
            active={state?.link}
            onClick={() => {
              const previous = editor?.getAttributes("link").href as string | undefined;
              const href = window.prompt(
                "Endereço do link (deixe vazio para remover)",
                previous ?? "https://",
              );
              if (href === null) return;
              if (!href.trim() || href.trim() === "https://")
                chain().extendMarkRange("link").unsetLink().run();
              else chain().extendMarkRange("link").setLink({ href: href.trim() }).run();
            }}
          >
            <Link2 className="size-5" aria-hidden />
          </ToolButton>
          <ToolButton
            label="Lista"
            active={state?.bullet}
            onClick={() => chain().toggleBulletList().run()}
          >
            <List className="size-5" aria-hidden />
          </ToolButton>
          <ToolButton
            label="Lista numerada"
            active={state?.ordered}
            onClick={() => chain().toggleOrderedList().run()}
          >
            <ListOrdered className="size-5" aria-hidden />
          </ToolButton>
          <ToolButton
            label="Citação"
            active={state?.quote}
            onClick={() => chain().toggleBlockquote().run()}
          >
            <Quote className="size-5" aria-hidden />
          </ToolButton>
          <ToolButton
            label="Código"
            active={state?.code}
            onClick={() => chain().toggleCode().run()}
          >
            <Code className="size-5" aria-hidden />
          </ToolButton>
          <label
            htmlFor={fileId}
            title="Imagem"
            className="inline-flex size-11 cursor-pointer items-center justify-center hover:bg-granite has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
          >
            <ImagePlus className="size-5" aria-hidden />
            <span className="sr-only">Enviar imagem</span>
            <input
              id={fileId}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                void uploadFiles(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <EditorContent editor={editor} />
      </div>
      <p className="text-meta text-muted-foreground" aria-live="polite">
        {uploading
          ? "Enviando imagem…"
          : restored
            ? "Rascunho recuperado deste navegador."
            : "Arraste ou cole imagens no texto. Use @apelido para mencionar alguém."}
      </p>
      {error && (
        <p role="alert" className="text-meta font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
