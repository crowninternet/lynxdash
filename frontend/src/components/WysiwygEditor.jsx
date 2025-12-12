import React, { useCallback, useState, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import { sanitizeSvg } from '../utils/sanitize';

function WysiwygEditor({ value, onChange, placeholder = 'Enter your note content...', readOnly = false }) {
  const [isHtmlMode, setIsHtmlMode] = useState(false);
  const [htmlContent, setHtmlContent] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState(null);
  
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Configure paragraph spacing
        paragraph: {
          HTMLAttributes: {
            class: 'editor-paragraph',
          },
        },
        // Shift+Enter creates hard break (<br>), Enter creates paragraph
        hardBreak: {
          keepMarks: true,
        },
      }),
      Placeholder.configure({
        placeholder: placeholder,
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-blue-600 underline cursor-pointer',
        },
      }),
    ],
    content: value || '',
    editable: !readOnly,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChange(html);
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm sm:prose lg:prose-lg xl:prose-2xl mx-auto focus:outline-none min-h-[200px] p-4',
      },
    },
  });

  // Update editor content when value prop changes
  React.useEffect(() => {
    if (editor && value !== editor.getHTML() && !isHtmlMode) {
      editor.commands.setContent(value || '');
    }
  }, [value, editor, isHtmlMode]);

  // Handle copy to clipboard for code blocks in read-only mode
  useEffect(() => {
    if (!readOnly) return;

    const handleCopyClick = (e) => {
      const copyButton = e.target.closest('.copy-code-button');
      if (copyButton) {
        const codeBlock = copyButton.closest('pre');
        if (codeBlock) {
          const codeElement = codeBlock.querySelector('code');
          const textToCopy = codeElement ? codeElement.textContent : codeBlock.textContent;
          
          navigator.clipboard.writeText(textToCopy).then(() => {
            const codeId = copyButton.dataset.codeId;
            setCopiedCodeId(codeId);
            setTimeout(() => setCopiedCodeId(null), 2000);
          }).catch(err => {
            console.error('Failed to copy:', err);
          });
        }
      }
    };

    document.addEventListener('click', handleCopyClick);
    return () => document.removeEventListener('click', handleCopyClick);
  }, [readOnly]);

  // Add copy buttons to code blocks in read-only mode
  useEffect(() => {
    if (!readOnly || !editor) return;

    const addCopyButtons = () => {
      const editorElement = document.querySelector('.wysiwyg-editor .ProseMirror');
      if (editorElement) {
        const codeBlocks = editorElement.querySelectorAll('pre');
        codeBlocks.forEach((pre, index) => {
          if (!pre.querySelector('.copy-code-button')) {
            const copyButton = document.createElement('button');
            copyButton.className = 'copy-code-button';
            copyButton.dataset.codeId = `code-${index}`;
            const checkIcon = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>';
            const copyIcon = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>';
            copyButton.innerHTML = sanitizeSvg(copiedCodeId === `code-${index}` ? checkIcon : copyIcon);
            copyButton.title = copiedCodeId === `code-${index}` ? 'Copied!' : 'Copy code';
            pre.style.position = 'relative';
            pre.appendChild(copyButton);
          } else {
            const existingButton = pre.querySelector('.copy-code-button');
            const checkIcon = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>';
            const copyIcon = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>';
            existingButton.innerHTML = sanitizeSvg(copiedCodeId === `code-${index}` ? checkIcon : copyIcon);
            existingButton.title = copiedCodeId === `code-${index}` ? 'Copied!' : 'Copy code';
          }
        });
      }
    };

    // Wait for editor to render
    const timeout = setTimeout(addCopyButtons, 100);
    return () => clearTimeout(timeout);
  }, [readOnly, editor, value, copiedCodeId]);

  // Handle HTML mode toggle
  const handleToggleHtmlMode = () => {
    if (editor) {
      if (isHtmlMode) {
        // Switching from HTML to Visual
        editor.commands.setContent(htmlContent);
        setIsHtmlMode(false);
      } else {
        // Switching from Visual to HTML
        setHtmlContent(editor.getHTML());
        setIsHtmlMode(true);
      }
    }
  };

  // Handle HTML content change
  const handleHtmlChange = (e) => {
    const newHtml = e.target.value;
    setHtmlContent(newHtml);
    onChange(newHtml);
  };

  // Handle link insertion
  const handleAddLink = () => {
    if (editor) {
      const url = window.prompt('Enter URL:');
      if (url) {
        if (editor.isActive('link')) {
          editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
        } else {
          editor.chain().focus().setLink({ href: url }).run();
        }
      }
    }
  };

  // Handle link removal
  const handleRemoveLink = () => {
    if (editor) {
      editor.chain().focus().unsetLink().run();
    }
  };

  if (readOnly) {
    return (
      <div className="wysiwyg-editor">
        <EditorContent editor={editor} />
        <style jsx global>{`
          .wysiwyg-editor .ProseMirror {
            min-height: 200px;
            font-size: 16px;
            line-height: 1.6;
            color: inherit;
            padding: 12px;
            border: 1px solid #e5e7eb;
            border-radius: 6px;
            background-color: #f9fafb;
          }
          .wysiwyg-editor .ProseMirror p {
            margin-bottom: 1.2em !important;
            margin-top: 0 !important;
          }
          .wysiwyg-editor .ProseMirror p + p {
            margin-top: 1.2em !important;
          }
          .wysiwyg-editor .ProseMirror p:last-child {
            margin-bottom: 0 !important;
          }
          /* Code block styling for read-only mode */
          .wysiwyg-editor .ProseMirror pre {
            background-color: #1e293b;
            border: 1px solid #334155;
            border-radius: 8px;
            padding: 1.25em;
            margin: 1em 0;
            overflow-x: auto;
            font-family: 'Courier New', 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
            font-size: 0.875em;
            line-height: 1.6;
            color: #e2e8f0;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
            position: relative;
          }
          .wysiwyg-editor .ProseMirror pre:hover .copy-code-button {
            opacity: 1;
          }
          .wysiwyg-editor .ProseMirror .copy-code-button {
            position: absolute;
            top: 0.75em;
            right: 0.75em;
            background-color: rgba(30, 41, 59, 0.8);
            border: 1px solid #475569;
            border-radius: 6px;
            padding: 0.5em;
            cursor: pointer;
            opacity: 0;
            transition: opacity 0.2s, background-color 0.2s;
            color: #e2e8f0;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10;
          }
          .wysiwyg-editor .ProseMirror .copy-code-button:hover {
            background-color: rgba(51, 65, 85, 0.9);
            border-color: #64748b;
          }
          .wysiwyg-editor .ProseMirror .copy-code-button:active {
            background-color: rgba(71, 85, 105, 0.9);
          }
          .dark .wysiwyg-editor .ProseMirror .copy-code-button {
            background-color: rgba(15, 23, 42, 0.8);
            border-color: #1e293b;
          }
          .dark .wysiwyg-editor .ProseMirror .copy-code-button:hover {
            background-color: rgba(30, 41, 59, 0.9);
            border-color: #334155;
          }
          .wysiwyg-editor .ProseMirror pre code {
            background: transparent;
            padding: 0;
            border-radius: 0;
            font-size: inherit;
            color: inherit;
            font-family: inherit;
            display: block;
            white-space: pre;
            word-wrap: normal;
          }
          /* Inline code styling */
          .wysiwyg-editor .ProseMirror code:not(pre code) {
            background-color: #f1f5f9;
            padding: 0.2em 0.4em;
            border-radius: 4px;
            font-family: 'Courier New', 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
            font-size: 0.9em;
            color: #0f172a;
            border: 1px solid #cbd5e1;
          }
          .dark .wysiwyg-editor .ProseMirror {
            background-color: #1F2937;
            border-color: #374151;
            color: #F3F4F6;
          }
          .dark .wysiwyg-editor .ProseMirror pre {
            background-color: #0f172a;
            border-color: #1e293b;
            color: #e2e8f0;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
          }
          .dark .wysiwyg-editor .ProseMirror code:not(pre code) {
            background-color: #1e293b;
            color: #fbbf24;
            border-color: #334155;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="wysiwyg-editor">
      {editor && !isHtmlMode && (
        <div className="editor-toolbar border-b border-gray-200 dark:border-gray-700 p-2 flex flex-wrap gap-1 bg-gray-50 dark:bg-gray-800">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={`px-3 py-1 rounded text-sm font-semibold ${
              editor.isActive('bold')
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={`px-3 py-1 rounded text-sm font-semibold ${
              editor.isActive('italic')
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            <em>I</em>
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            className={`px-3 py-1 rounded text-sm ${
              editor.isActive('underline')
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            <u>U</u>
          </button>
          <div className="border-l border-gray-300 dark:border-gray-600 mx-1" />
          <button
            type="button"
            onClick={handleAddLink}
            className={`px-3 py-1 rounded text-sm ${
              editor.isActive('link')
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
            title="Add/Edit Link"
          >
            🔗 Link
          </button>
          {editor.isActive('link') && (
            <button
              type="button"
              onClick={handleRemoveLink}
              className="px-3 py-1 rounded text-sm bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600"
              title="Remove Link"
            >
              Unlink
            </button>
          )}
          <div className="border-l border-gray-300 dark:border-gray-600 mx-1" />
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={`px-3 py-1 rounded text-sm ${
              editor.isActive('bulletList')
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            • List
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={`px-3 py-1 rounded text-sm ${
              editor.isActive('orderedList')
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            1. List
          </button>
          <div className="border-l border-gray-300 dark:border-gray-600 mx-1" />
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={`px-3 py-1 rounded text-sm ${
              editor.isActive('heading', { level: 1 })
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            H1
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={`px-3 py-1 rounded text-sm ${
              editor.isActive('heading', { level: 2 })
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            H2
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={`px-3 py-1 rounded text-sm ${
              editor.isActive('heading', { level: 3 })
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
          >
            H3
          </button>
          <div className="border-l border-gray-300 dark:border-gray-600 mx-1" />
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            className={`px-3 py-1 rounded text-sm ${
              editor.isActive('codeBlock')
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            }`}
            title="Code Block"
          >
            {'</>'} Code
          </button>
          <div className="border-l border-gray-300 dark:border-gray-600 mx-1" />
          <button
            type="button"
            onClick={handleToggleHtmlMode}
            className="px-3 py-1 rounded text-sm bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600"
            title="Switch to HTML Editor"
          >
            &lt;/&gt; HTML
          </button>
        </div>
      )}
      {isHtmlMode ? (
        <div className="html-editor-container">
          <div className="flex justify-between items-center mb-2 pb-2 border-b border-gray-300 dark:border-gray-600 p-2 bg-gray-50 dark:bg-gray-800">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">HTML Editor</span>
            <button
              type="button"
              onClick={handleToggleHtmlMode}
              className="px-3 py-1 text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              title="Switch to Visual Editor"
            >
              Visual
            </button>
          </div>
          <textarea
            value={htmlContent}
            onChange={handleHtmlChange}
            placeholder={placeholder}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono text-sm"
            style={{ minHeight: '200px', maxHeight: '500px', overflowY: 'auto' }}
          />
        </div>
      ) : (
        <EditorContent editor={editor} />
      )}
      <style jsx global>{`
        .wysiwyg-editor {
          border: 1px solid #e5e7eb;
          border-radius: 6px;
          overflow: hidden;
          background-color: white;
        }
        .dark .wysiwyg-editor {
          border-color: #374151;
          background-color: #1F2937;
        }
        .wysiwyg-editor .ProseMirror {
          min-height: 200px;
          font-size: 16px;
          line-height: 1.6;
          color: inherit;
          padding: 12px;
          outline: none;
        }
        .wysiwyg-editor .ProseMirror p {
          margin-bottom: 1.2em !important;
          margin-top: 0 !important;
        }
        .wysiwyg-editor .ProseMirror p + p {
          margin-top: 1.2em !important;
        }
        .wysiwyg-editor .ProseMirror p:last-child {
          margin-bottom: 0 !important;
        }
        .wysiwyg-editor .ProseMirror p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          float: left;
          color: #9ca3af;
          pointer-events: none;
          height: 0;
        }
        .dark .wysiwyg-editor .ProseMirror {
          color: #F3F4F6;
        }
        .dark .wysiwyg-editor .ProseMirror p.is-editor-empty:first-child::before {
          color: #6b7280;
        }
        .wysiwyg-editor .ProseMirror:focus {
          outline: none;
        }
        .wysiwyg-editor .ProseMirror ul,
        .wysiwyg-editor .ProseMirror ol {
          padding-left: 1.5em;
          margin: 1em 0;
        }
        .wysiwyg-editor .ProseMirror h1,
        .wysiwyg-editor .ProseMirror h2,
        .wysiwyg-editor .ProseMirror h3 {
          font-weight: bold;
          margin-top: 1em;
          margin-bottom: 0.5em;
        }
        .wysiwyg-editor .ProseMirror h1 {
          font-size: 2em;
        }
        .wysiwyg-editor .ProseMirror h2 {
          font-size: 1.5em;
        }
        .wysiwyg-editor .ProseMirror h3 {
          font-size: 1.25em;
        }
        .wysiwyg-editor .ProseMirror a {
          color: #2563eb;
          text-decoration: underline;
          cursor: pointer;
        }
        .wysiwyg-editor .ProseMirror a:hover {
          color: #1d4ed8;
        }
        .dark .wysiwyg-editor .ProseMirror a {
          color: #60a5fa;
        }
        .dark .wysiwyg-editor .ProseMirror a:hover {
          color: #93c5fd;
        }
        .wysiwyg-editor .ProseMirror pre {
          background-color: #f3f4f6;
          border-radius: 6px;
          padding: 1em;
          margin: 1em 0;
          overflow-x: auto;
          font-family: 'Courier New', Courier, monospace;
          font-size: 0.9em;
          line-height: 1.5;
        }
        .dark .wysiwyg-editor .ProseMirror pre {
          background-color: #1f2937;
          color: #f3f4f6;
        }
        .wysiwyg-editor .ProseMirror pre code {
          background: transparent;
          padding: 0;
          border-radius: 0;
          font-size: inherit;
        }
        .wysiwyg-editor .ProseMirror code {
          background-color: #f3f4f6;
          padding: 0.2em 0.4em;
          border-radius: 3px;
          font-family: 'Courier New', Courier, monospace;
          font-size: 0.9em;
        }
        .dark .wysiwyg-editor .ProseMirror code {
          background-color: #374151;
          color: #fbbf24;
        }
      `}</style>
    </div>
  );
}

export default WysiwygEditor;
