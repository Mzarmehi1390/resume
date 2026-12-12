'use client';
import { useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code, Code2, Heading2, Heading3, Heading4, ImagePlus, Italic, Link2, List, ListOrdered,
  Minus, Pilcrow, Quote, Redo2, RemoveFormatting, Strikethrough, Underline, Undo2, Unlink, FileCode,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MediaModal } from './media-picker';

function Btn({ on, active, label, children, disabled }: { on: () => void; active?: boolean; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
      className={cn(
        'grid h-9 w-9 place-items-center rounded-xl text-muted transition hover:text-ink disabled:opacity-40',
        active && 'neu-inset-sm text-accent-ink',
      )}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="mx-1 h-6 w-px bg-ink/10" aria-hidden />;

function Toolbar({ editor, onImage, html, toggleHtml }: { editor: Editor; onImage: () => void; html: boolean; toggleHtml: () => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      p: e.isActive('paragraph'),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      h4: e.isActive('heading', { level: 4 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      ul: e.isActive('bulletList'),
      ol: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      pre: e.isActive('codeBlock'),
      link: e.isActive('link'),
      left: e.isActive({ textAlign: 'left' }),
      center: e.isActive({ textAlign: 'center' }),
      right: e.isActive({ textAlign: 'right' }),
      justify: e.isActive({ textAlign: 'justify' }),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  const setLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('نشانی پیوند', prev ?? 'https://');
    if (url === null) return;
    if (!url) return void c().extendMarkRange('link').unsetLink().run();
    c().extendMarkRange('link').setLink({ href: url, target: /^https?:/.test(url) ? '_blank' : null }).run();
  };
  return (
    <div className="sticky top-[72px] z-10 flex flex-wrap items-center gap-0.5 rounded-t-[22px] border-b border-ink/5 bg-canvas/95 p-2 backdrop-blur" role="toolbar" aria-label="ابزار ویرایش">
      <Btn label="پاراگراف" active={s.p} on={() => c().setParagraph().run()} disabled={html}><Pilcrow size={17} /></Btn>
      <Btn label="سرتیتر ۲" active={s.h2} on={() => c().toggleHeading({ level: 2 }).run()} disabled={html}><Heading2 size={17} /></Btn>
      <Btn label="سرتیتر ۳" active={s.h3} on={() => c().toggleHeading({ level: 3 }).run()} disabled={html}><Heading3 size={17} /></Btn>
      <Btn label="سرتیتر ۴" active={s.h4} on={() => c().toggleHeading({ level: 4 }).run()} disabled={html}><Heading4 size={17} /></Btn>
      <Sep />
      <Btn label="پررنگ" active={s.bold} on={() => c().toggleBold().run()} disabled={html}><Bold size={17} /></Btn>
      <Btn label="کج" active={s.italic} on={() => c().toggleItalic().run()} disabled={html}><Italic size={17} /></Btn>
      <Btn label="زیرخط" active={s.underline} on={() => c().toggleUnderline().run()} disabled={html}><Underline size={17} /></Btn>
      <Btn label="خط‌خورده" active={s.strike} on={() => c().toggleStrike().run()} disabled={html}><Strikethrough size={17} /></Btn>
      <Btn label="کد درون‌خطی" active={s.code} on={() => c().toggleCode().run()} disabled={html}><Code size={17} /></Btn>
      <Sep />
      <Btn label="فهرست نقطه‌ای" active={s.ul} on={() => c().toggleBulletList().run()} disabled={html}><List size={17} /></Btn>
      <Btn label="فهرست شماره‌دار" active={s.ol} on={() => c().toggleOrderedList().run()} disabled={html}><ListOrdered size={17} /></Btn>
      <Btn label="نقل‌قول" active={s.quote} on={() => c().toggleBlockquote().run()} disabled={html}><Quote size={17} /></Btn>
      <Btn label="بلوک کد" active={s.pre} on={() => c().toggleCodeBlock().run()} disabled={html}><Code2 size={17} /></Btn>
      <Btn label="خط جداکننده" on={() => c().setHorizontalRule().run()} disabled={html}><Minus size={17} /></Btn>
      <Sep />
      <Btn label="پیوند" active={s.link} on={setLink} disabled={html}><Link2 size={17} /></Btn>
      {s.link && <Btn label="حذف پیوند" on={() => c().unsetLink().run()}><Unlink size={17} /></Btn>}
      <Btn label="افزودن تصویر" on={onImage} disabled={html}><ImagePlus size={17} /></Btn>
      <Sep />
      <Btn label="راست‌چین" active={s.right} on={() => c().setTextAlign('right').run()} disabled={html}><AlignRight size={17} /></Btn>
      <Btn label="وسط‌چین" active={s.center} on={() => c().setTextAlign('center').run()} disabled={html}><AlignCenter size={17} /></Btn>
      <Btn label="چپ‌چین" active={s.left} on={() => c().setTextAlign('left').run()} disabled={html}><AlignLeft size={17} /></Btn>
      <Btn label="تراز دوطرفه" active={s.justify} on={() => c().setTextAlign('justify').run()} disabled={html}><AlignJustify size={17} /></Btn>
      <Btn label="پاک‌کردن قالب‌بندی" on={() => c().unsetAllMarks().clearNodes().run()} disabled={html}><RemoveFormatting size={17} /></Btn>
      <Sep />
      <Btn label="واگرد" on={() => c().undo().run()} disabled={!s.undo || html}><Undo2 size={17} /></Btn>
      <Btn label="ازنو" on={() => c().redo().run()} disabled={!s.redo || html}><Redo2 size={17} /></Btn>
      <span className="ms-auto" />
      <Btn label="ویرایش HTML" active={html} on={toggleHtml}><FileCode size={17} /></Btn>
    </div>
  );
}

/** Rich text editor. Writes its HTML into a hidden input so it works inside plain server-action forms. */
export function RichEditor({ name = 'content', initial = '', placeholder = 'نوشتن را شروع کنید…', dir = 'rtl', minimal }: { name?: string; initial?: string; placeholder?: string; dir?: 'rtl' | 'ltr'; minimal?: boolean }) {
  const [value, setValue] = useState(initial);
  const [picker, setPicker] = useState(false);
  const [html, setHtml] = useState(false);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, defaultProtocol: 'https' } }),
      Image.configure({ HTMLAttributes: { loading: 'lazy' } }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder }),
      CharacterCount,
    ],
    content: initial,
    editorProps: { attributes: { class: cn('prose-neu max-w-none px-6 py-6 sm:px-8', minimal && '!min-h-[220px]'), dir, role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'متن' } },
    onUpdate: ({ editor: e }) => setValue(e.isEmpty ? '' : e.getHTML()),
  });
  const words = editor?.storage.characterCount?.words?.() ?? 0;
  return (
    <div className="neu-inset rounded-[24px]">
      <input type="hidden" name={name} value={value} />
      {editor ? (
        <>
          <Toolbar
            editor={editor}
            onImage={() => setPicker(true)}
            html={html}
            toggleHtml={() => {
              if (html) editor.commands.setContent(value, { emitUpdate: false });
              setHtml(!html);
            }}
          />
          {html ? (
            <textarea value={value} onChange={(e) => setValue(e.target.value)} dir="ltr" spellCheck={false} className="block min-h-[420px] w-full resize-y bg-transparent p-6 font-mono text-[13px] leading-6 outline-none" />
          ) : (
            <EditorContent editor={editor} />
          )}
          <div className="flex justify-between border-t border-ink/5 px-5 py-2.5 text-xs text-subtle">
            <span>{words.toLocaleString('fa-IR')} واژه</span>
            <span>Ctrl+B · Ctrl+I · Ctrl+Z</span>
          </div>
          <MediaModal
            open={picker}
            onClose={() => setPicker(false)}
            onSelect={(m) => editor.chain().focus().setImage({ src: m.url, alt: m.alt || m.original_name }).run()}
          />
        </>
      ) : (
        <div className="min-h-[420px] animate-pulse" />
      )}
    </div>
  );
}
