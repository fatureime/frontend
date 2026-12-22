import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { Mark, mergeAttributes } from '@tiptap/core';
import { isWordHtml, sanitizeWordHtml, docxFileToHtml, isDocxFile } from './wordPaste';
import './WysiwygEditor.scss';

/**
 * {{placeholder}} inline mark — renders as a highlighted chip in the editor
 * and serializes to <span data-placeholder="name">{{name}}</span> in the HTML,
 * which the backend regex /\{\{\s*(\w+)\s*\}\}/ extracts in order.
 */
const PlaceholderMark = Mark.create({
  name: 'placeholder',

  addAttributes() {
    return {
      name: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-placeholder]' }];
  },

  renderHTML({ mark, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-placeholder': mark.attrs.name,
        class: 'ph',
      }),
      `{{${mark.attrs.name}}}`,
    ];
  },

  addCommands() {
    return {
      insertPlaceholder:
        (name: string) =>
        ({ commands }: any) => {
          // allow unicode letters (ë, ç), digits, underscores, spaces and
          // an optional :type suffix (text|currency|date): {{cmimi:currency}}
          if (!/^[\p{L}\p{N}_ ]+(:\s*(text|currency|date))?$/iu.test(name)) return false;
          return commands.insertContent({
            type: 'text',
            text: `{{${name}}}`,
            marks: [{ type: this.name, attrs: { name } }],
          });
        },
    } as any;
  },
});

interface WysiwygEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const WysiwygEditor = ({ content, onChange, placeholder }: WysiwygEditorProps) => {
  const editor = useEditor({
    extensions: [
      StarterKit,
      PlaceholderMark,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content,
    immediatelyRender: false,
    onUpdate: ({ editor }: { editor: Editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'wysiwyg-editor__content',
        'data-placeholder': placeholder || 'Shkruaj dokumentin...',
      },
      // Preserve formatting when pasting from Word (mso- HTML) and
      // accept .docx files pasted/dropped directly (converted via mammoth)
      handlePaste: (_view, event) => {
        const ed = editor;
        if (!ed) return false;
        const files = Array.from(event.clipboardData?.files ?? []);
        const docx = files.find(isDocxFile);
        if (docx) {
          event.preventDefault();
          docxFileToHtml(docx).then((html) => {
            ed.chain().focus().insertContent(html).run();
          });
          return true;
        }
        const html = event.clipboardData?.getData('text/html') ?? '';
        if (html && isWordHtml(html)) {
          event.preventDefault();
          ed.chain().focus().insertContent(sanitizeWordHtml(html)).run();
          return true;
        }
        return false;
      },
      handleDrop: (view, event) => {
        const ed = editor;
        if (!ed) return false;
        const files = Array.from(event.dataTransfer?.files ?? []);
        const docx = files.find(isDocxFile);
        if (!docx) return false;
        event.preventDefault();
        docxFileToHtml(docx).then((html) => {
          const pos = view.posAtCoords({ left: (event as DragEvent).clientX, top: (event as DragEvent).clientY })?.pos;
          ed.chain().focus().insertContentAt(pos ?? ed.state.selection.anchor, html).run();
        });
        return true;
      },
    },
  });

  const addVariable = () => {
    if (!editor) return;
    const name = window.prompt('Emri i variablës, me tip opsional (p.sh. bleresi ose cmimi:currency, data:date):');
    if (name && /^[\p{L}\p{N}_ ]+(:\s*(text|currency|date))?$/iu.test(name.trim())) {
      (editor.chain().focus() as any).insertPlaceholder(name.trim()).run();
    }
  };

  const btn = (active: boolean) => `wysiwyg-tb${active ? ' on' : ''}`;

  return (
    <div className="wysiwyg">
      <div className="wysiwyg-bar">
        <button type="button" className={btn(editor?.isActive('bold') ?? false)} onClick={() => editor?.chain().focus().toggleBold().run()} title="Bold"><b>B</b></button>
        <button type="button" className={btn(editor?.isActive('italic') ?? false)} onClick={() => editor?.chain().focus().toggleItalic().run()} title="Italic"><i>I</i></button>
        <button type="button" className={btn(editor?.isActive('strike') ?? false)} onClick={() => editor?.chain().focus().toggleStrike().run()} title="Strike"><s>S</s></button>
        <span className="wysiwyg-sep" />
        <button type="button" className={btn(editor?.isActive('heading', { level: 1 }) ?? false)} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()} title="Heading 1">H1</button>
        <button type="button" className={btn(editor?.isActive('heading', { level: 2 }) ?? false)} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2">H2</button>
        <span className="wysiwyg-sep" />
        <button type="button" className={btn(editor?.isActive('bulletList') ?? false)} onClick={() => editor?.chain().focus().toggleBulletList().run()} title="Bullet list">•</button>
        <button type="button" className={btn(editor?.isActive('orderedList') ?? false)} onClick={() => editor?.chain().focus().toggleOrderedList().run()} title="Ordered list">1.</button>
        <span className="wysiwyg-sep" />
        <button type="button" className={btn(editor?.isActive({ textAlign: 'left' }) ?? true)} onClick={() => editor?.chain().focus().setTextAlign('left').run()} title="Majtas">⯇</button>
        <button type="button" className={btn(editor?.isActive({ textAlign: 'center' }) ?? false)} onClick={() => editor?.chain().focus().setTextAlign('center').run()} title="Mes">☰</button>
        <button type="button" className={btn(editor?.isActive({ textAlign: 'right' }) ?? false)} onClick={() => editor?.chain().focus().setTextAlign('right').run()} title="Djathtas">⯈</button>
        <span className="wysiwyg-sep" />
        <button type="button" onClick={() => editor?.chain().focus().undo().run()} title="Undo">↶</button>
        <button type="button" onClick={() => editor?.chain().focus().redo().run()} title="Redo">↷</button>
        <button type="button" className="wysiwyg-var" onClick={addVariable} title="Shto variabël {{...}}">{'{{+}}'} variabël</button>
      </div>
      <EditorContent editor={editor} className="wysiwyg-editor" />
    </div>
  );
};

export default WysiwygEditor;
