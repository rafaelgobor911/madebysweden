"use client";

import { mergeAttributes, Node } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { cn } from "cn";
import {
  Bold,
  Heading2,
  Heading3,
  Images,
  ImageIcon,
  Camera,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
  Video,
} from "lucide-react";
import { useState } from "react";

import type { BodyDoc } from "@/lib/content/body";

import { MediaPicker, type PickedMedia } from "./media-picker";

/*
 * Custom block nodes. The page renders them from `mediaId(s)` with every size;
 * `src`/`previews` exist only for the preview inside the editor.
 */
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

const GalleryNode = Node.create({
  name: "gallery",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ mediaIds: { default: [] }, previews: { default: [] } }),
  parseHTML: () => [{ tag: "div[data-gallery]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    { "data-gallery": "", class: "mbs-editor-gallery" },
    ...((HTMLAttributes.previews as string[]) ?? []).map((src) => ["img", { src, alt: "" }]),
  ],
});

const embed = (name: "youtube" | "instagram", attr: "src" | "url", label: string) =>
  Node.create({
    name,
    group: "block",
    atom: true,
    draggable: true,
    addAttributes: () => ({ [attr]: { default: null } }),
    parseHTML: () => [{ tag: `div[data-${name}]` }],
    renderHTML: ({ HTMLAttributes }) => [
      "div",
      { [`data-${name}`]: "", class: "mbs-editor-embed" },
      `${label}: ${HTMLAttributes[attr] ?? ""}`,
    ],
  });

const YoutubeNode = embed("youtube", "src", "Vídeo do YouTube");
const InstagramNode = embed("instagram", "url", "Publicação do Instagram");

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
        "inline-flex size-10 items-center justify-center disabled:opacity-40",
        active ? "bg-foreground text-background" : "hover:bg-granite",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Rich text editor of the panel (TipTap, D-15). Writes the JSON into a hidden
 * field named `name`, which the Server Action validates.
 */
export function Editor({
  name,
  initial,
  labelId,
}: {
  name: string;
  initial: BodyDoc;
  labelId: string;
}) {
  const [json, setJson] = useState(() => JSON.stringify(initial));
  const [picker, setPicker] = useState<null | "image" | "gallery">(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        underline: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"] },
      }),
      ImageNode,
      GalleryNode,
      YoutubeNode,
      InstagramNode,
    ],
    content: initial,
    editorProps: {
      attributes: {
        class: "prose-mbs min-h-80 max-w-none p-4 outline-none",
        "aria-labelledby": labelId,
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onUpdate: ({ editor: e }) => setJson(JSON.stringify(e.getJSON())),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            strike: e.isActive("strike"),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            quote: e.isActive("blockquote"),
            link: e.isActive("link"),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  const chain = () => editor!.chain().focus();

  const insertPicked = (items: PickedMedia[]) => {
    if (!editor || !items.length) return;
    if (picker === "gallery" && items.length > 1) {
      chain()
        .insertContent({
          type: "gallery",
          attrs: { mediaIds: items.map((i) => i.media.id), previews: items.map((i) => i.preview) },
        })
        .run();
    } else {
      chain()
        .insertContent(
          items.map((i) => ({
            type: "image",
            attrs: { mediaId: i.media.id, src: i.preview, alt: i.media.alt },
          })),
        )
        .run();
    }
  };

  return (
    <div className="border-2 border-foreground">
      <input type="hidden" name={name} value={json} />
      <div
        role="toolbar"
        aria-label="Formatação"
        className="flex flex-wrap gap-0.5 border-b border-border p-1"
      >
        <ToolButton
          label="Título"
          active={state?.h2}
          onClick={() => chain().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="size-5" aria-hidden />
        </ToolButton>
        <ToolButton
          label="Subtítulo"
          active={state?.h3}
          onClick={() => chain().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 className="size-5" aria-hidden />
        </ToolButton>
        <ToolButton label="Negrito" active={state?.bold} onClick={() => chain().toggleBold().run()}>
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
            if (!href.trim()) chain().extendMarkRange("link").unsetLink().run();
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
        <ToolButton label="Separador" onClick={() => chain().setHorizontalRule().run()}>
          <Minus className="size-5" aria-hidden />
        </ToolButton>
        <ToolButton label="Imagem" onClick={() => setPicker("image")}>
          <ImageIcon className="size-5" aria-hidden />
        </ToolButton>
        <ToolButton label="Galeria" onClick={() => setPicker("gallery")}>
          <Images className="size-5" aria-hidden />
        </ToolButton>
        <ToolButton
          label="Vídeo do YouTube"
          onClick={() => {
            const src = window.prompt("Link do vídeo no YouTube");
            if (src?.trim())
              chain()
                .insertContent({ type: "youtube", attrs: { src: src.trim() } })
                .run();
          }}
        >
          <Video className="size-5" aria-hidden />
        </ToolButton>
        <ToolButton
          label="Publicação do Instagram"
          onClick={() => {
            const url = window.prompt("Link da publicação no Instagram");
            if (url?.trim())
              chain()
                .insertContent({ type: "instagram", attrs: { url: url.trim() } })
                .run();
          }}
        >
          <Camera className="size-5" aria-hidden />
        </ToolButton>
        <span className="mx-1 w-px self-stretch bg-border" aria-hidden />
        <ToolButton
          label="Desfazer"
          disabled={!state?.canUndo}
          onClick={() => chain().undo().run()}
        >
          <Undo2 className="size-5" aria-hidden />
        </ToolButton>
        <ToolButton label="Refazer" disabled={!state?.canRedo} onClick={() => chain().redo().run()}>
          <Redo2 className="size-5" aria-hidden />
        </ToolButton>
      </div>
      <EditorContent editor={editor} />
      <MediaPicker
        open={picker !== null}
        multiple={picker === "gallery"}
        onClose={() => setPicker(null)}
        onSelect={insertPicked}
      />
    </div>
  );
}
