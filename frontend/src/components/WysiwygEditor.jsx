import React, { useMemo } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import 'react-quill/dist/quill.bubble.css';

function WysiwygEditor({ value, onChange, placeholder = 'Enter your note content...', readOnly = false }) {
  // Configure toolbar
  const modules = useMemo(() => ({
    toolbar: [
      [{ 'header': [1, 2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
      [{ 'color': [] }, { 'background': [] }],
      ['link'],
      ['clean']
    ],
  }), []);

  const formats = [
    'header',
    'bold', 'italic', 'underline', 'strike',
    'list', 'bullet',
    'color', 'background',
    'link'
  ];

  return (
    <div className="wysiwyg-editor">
      <ReactQuill
        theme="snow"
        value={value || ''}
        onChange={onChange}
        modules={modules}
        formats={formats}
        placeholder={placeholder}
        readOnly={readOnly}
        className="bg-white dark:bg-gray-800"
      />
      <style jsx global>{`
        .wysiwyg-editor .ql-container {
          font-size: 16px;
          font-family: inherit;
          min-height: 200px;
          max-height: 500px;
          overflow-y: auto;
        }
        .wysiwyg-editor .ql-editor {
          min-height: 200px;
          color: inherit;
        }
        .dark .wysiwyg-editor .ql-editor {
          color: #F3F4F6;
        }
        .dark .wysiwyg-editor .ql-editor.ql-blank::before {
          color: #9CA3AF;
        }
        .dark .wysiwyg-editor .ql-container {
          background-color: #1F2937;
          border-color: #374151;
        }
        .dark .wysiwyg-editor .ql-toolbar {
          background-color: #111827;
          border-color: #374151;
        }
        .dark .wysiwyg-editor .ql-toolbar .ql-stroke {
          stroke: #D1D5DB;
        }
        .dark .wysiwyg-editor .ql-toolbar .ql-fill {
          fill: #D1D5DB;
        }
        .dark .wysiwyg-editor .ql-toolbar button:hover,
        .dark .wysiwyg-editor .ql-toolbar button.ql-active {
          background-color: #374151;
        }
        .dark .wysiwyg-editor .ql-toolbar .ql-picker-label {
          color: #D1D5DB;
        }
        .dark .wysiwyg-editor .ql-toolbar .ql-picker-options {
          background-color: #1F2937;
          border-color: #374151;
        }
      `}</style>
    </div>
  );
}

export default WysiwygEditor;

