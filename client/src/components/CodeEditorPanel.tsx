import React, { useEffect, useRef } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { python } from '@codemirror/lang-python';
import { sql } from '@codemirror/lang-sql';
import { json } from '@codemirror/lang-json';

interface CodeEditorPanelProps {
  value: string;
  onChange: (next: string) => void;
  language: 'python' | 'sql' | 'json';
  snippets?: string[];
  heightClass?: string;
}

export const CodeEditorPanel: React.FC<CodeEditorPanelProps> = ({
  value,
  onChange,
  language,
  snippets = [],
  heightClass = 'h-56',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const langExt = language === 'sql' ? sql() : language === 'json' ? json() : python();
    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        langExt,
        oneDark,
        EditorView.updateListener.of((u) => {
          if (u.docChanged) onChangeRef.current(u.state.doc.toString());
        }),
        EditorView.theme({
          '&': { height: '100%', fontSize: '13px', backgroundColor: '#0B0E14' },
          '.cm-scroller': { fontFamily: 'JetBrains Mono, monospace', overflow: 'auto' },
        }),
      ],
    });
    const view = new EditorView({ state, parent: host });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [language]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  const insertSnippet = (snip: string) => {
    const view = viewRef.current;
    if (!view) return;
    const pos = view.state.selection.main.head;
    view.dispatch({ changes: { from: pos, to: pos, insert: snip } });
    view.focus();
  };

  return (
    <div className="overflow-hidden rounded-lg border border-[#2B3546] bg-[#0B0E14]">
      {snippets.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#2B3546] bg-[#171D27] px-2 py-1.5">
          <span className="font-mono-tech shrink-0 px-1 text-[10px] uppercase text-[#6B7688]">Tap Insert:</span>
          {snippets.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => insertSnippet(s)}
              className="font-mono-tech min-h-[34px] shrink-0 rounded border border-[#2B3546] bg-[#0B0E14] px-2 text-[11px] text-[#EAE4D7] hover:border-[#F2A65A]"
            >
              {s.trim()}
            </button>
          ))}
        </div>
      )}
      <div ref={hostRef} className={`w-full ${heightClass}`} />
    </div>
  );
};
