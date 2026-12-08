"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { Bold, Heading3, Italic, List, ListOrdered, Quote, Strikethrough, Underline } from "lucide-react";

/**
 * Rich text with exactly the PRD's formatting set: bold, italic, underline,
 * strikethrough, bullet/numbered lists, blockquote, one heading level.
 * No links, images, code or tables. Client-side limits are a convenience only;
 * the server sanitises and validates again.
 */
export function RichEditor({
  onChange,
  maxChars,
  invalid,
}: {
  onChange: (html: string, textLength: number) => void;
  maxChars: number;
  invalid?: boolean;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: false,
        dropcursor: false,
      }),
      Placeholder.configure({ placeholder: "Write what's on your heart…" }),
    ],
    editorProps: {
      attributes: {
        "aria-label": "Your prayer request",
        role: "textbox",
        "aria-multiline": "true",
        class: "prose-prayer px-4 py-3 text-[15px] leading-relaxed",
      },
      // paste as plain-ish content: strip anything outside the schema (links/images are not in the schema)
      transformPastedHTML: (html) => html.replace(/<img[^>]*>/gi, ""),
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML(), editor.getText().trim().length),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            strike: e.isActive("strike"),
            h3: e.isActive("heading", { level: 3 }),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            quote: e.isActive("blockquote"),
            length: e.getText().trim().length,
          }
        : null,
  });

  const btn = (label: string, active: boolean | undefined, onClick: () => void, Icon: typeof Bold) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={!!active}
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`rounded-md p-1.5 ${active ? "bg-violet-100 text-violet-800" : "text-muted hover:bg-violet-50 hover:text-ink"}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );

  const length = state?.length ?? 0;
  const c = () => editor!.chain().focus();
  return (
    <div className={`overflow-hidden rounded-2xl border bg-white focus-within:ring-4 ${invalid || length > maxChars ? "border-red-300 focus-within:ring-red-100" : "border-line focus-within:border-violet-400 focus-within:ring-violet-100"}`}>
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-0.5 border-b border-line bg-violet-50/40 px-2 py-1">
        {btn("Bold", state?.bold, () => c().toggleBold().run(), Bold)}
        {btn("Italic", state?.italic, () => c().toggleItalic().run(), Italic)}
        {btn("Underline", state?.underline, () => c().toggleUnderline().run(), Underline)}
        {btn("Strikethrough", state?.strike, () => c().toggleStrike().run(), Strikethrough)}
        <span className="mx-1 w-px bg-line" />
        {btn("Heading", state?.h3, () => c().toggleHeading({ level: 3 }).run(), Heading3)}
        {btn("Bullet list", state?.bullet, () => c().toggleBulletList().run(), List)}
        {btn("Numbered list", state?.ordered, () => c().toggleOrderedList().run(), ListOrdered)}
        {btn("Quote", state?.quote, () => c().toggleBlockquote().run(), Quote)}
      </div>
      <EditorContent editor={editor} />
      <p className={`px-4 pb-2 text-right text-xs tabular-nums ${length > maxChars ? "font-semibold text-red-600" : "text-muted"}`} aria-live="polite">
        {length} / {maxChars}
      </p>
    </div>
  );
}
