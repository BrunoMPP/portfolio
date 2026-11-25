import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { renderMarkdown } from './markdown';

type Format = 'bold' | 'italic' | 'code' | 'link' | 'codeblock' | 'h2' | 'h3' | 'quote' | 'ul' | 'ol';
type InlineFormat = Exclude<Format, 'h2' | 'h3' | 'quote' | 'ul' | 'ol'>;
const LINE_PREFIX: Partial<Record<Format, string>> = { h2: '## ', h3: '### ', quote: '> ', ul: '- ', ol: '1. ' };

/** Markdown textarea with a formatting toolbar and a live preview that matches the published page. */
@Component({
  selector: 'app-markdown-editor',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="editor-bar">
      <div class="toolbar" role="toolbar" aria-label="Formatting">
        <button type="button" (click)="format('h2')" title="Heading">H2</button>
        <button type="button" (click)="format('h3')" title="Subheading">H3</button>
        <button type="button" (click)="format('bold')" title="Bold"><strong>B</strong></button>
        <button type="button" (click)="format('italic')" title="Italic"><em>I</em></button>
        <button type="button" (click)="format('link')" title="Link">Link</button>
        <button type="button" (click)="format('code')" title="Inline code">\`code\`</button>
        <button type="button" (click)="format('codeblock')" title="Code block">{{ '{ }' }}</button>
        <button type="button" (click)="format('quote')" title="Quote">“ ”</button>
        <button type="button" (click)="format('ul')" title="Bulleted list">• List</button>
        <button type="button" (click)="format('ol')" title="Numbered list">1. List</button>
      </div>
      <div class="view-toggle" role="tablist">
        <button type="button" [class.active]="view() === 'write'" (click)="view.set('write')">Write</button>
        <button type="button" [class.active]="view() === 'split'" (click)="view.set('split')" class="split-btn">Split</button>
        <button type="button" [class.active]="view() === 'preview'" (click)="view.set('preview')">Preview</button>
      </div>
    </div>
    <div class="editor" [attr.data-view]="view()">
      <textarea #editor class="textarea md" [formControl]="control()" spellcheck="true" [attr.aria-label]="label()"
        [placeholder]="placeholder()"></textarea>
      <div class="preview prose" [innerHTML]="preview()"></div>
    </div>
    <span class="hint">~{{ readingTime() }} min read · Markdown with \`\`\`csharp code blocks</span>
  `,
  styles: `
    :host { display: grid; gap: 6px; }
    .editor-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .toolbar, .view-toggle { display: flex; flex-wrap: wrap; gap: 4px; }
    .toolbar button, .view-toggle button {
      min-height: 32px; padding: 0 10px; border: 1px solid var(--border); border-radius: 8px;
      background: var(--surface); color: var(--text); font: inherit; font-size: .82rem; cursor: pointer;
    }
    .toolbar button:hover, .view-toggle button:hover { border-color: var(--accent); }
    .view-toggle button.active { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); font-weight: 600; }
    .editor { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; min-height: 520px; }
    .editor[data-view='write'] { grid-template-columns: 1fr; }
    .editor[data-view='write'] .preview { display: none; }
    .editor[data-view='preview'] { grid-template-columns: 1fr; }
    .editor[data-view='preview'] .md { display: none; }
    .md { min-height: 520px; font-family: var(--font-mono); font-size: .9rem; line-height: 1.65; resize: vertical; }
    .preview { min-height: 520px; max-height: 80vh; overflow-y: auto; padding: 4px 20px; border: 1px dashed var(--border);
      border-radius: var(--radius-sm); background: var(--surface); font-size: 1rem; }
    .hint { font-size: .8rem; color: var(--muted); }
    @media (max-width: 1100px) {
      .editor { grid-template-columns: 1fr; }
      .editor[data-view='split'] .preview { display: none; }
      .split-btn { display: none; }
    }
  `
})
export class MarkdownEditor {
  readonly control = input.required<FormControl<string>>();
  readonly label = input('Content (Markdown)');
  readonly placeholder = input('Write in Markdown.');

  protected readonly view = signal<'write' | 'preview' | 'split'>('split');
  private readonly editor = viewChild<ElementRef<HTMLTextAreaElement>>('editor');
  private readonly content = signal('');

  protected readonly preview = computed(() => renderMarkdown(this.content()));
  protected readonly readingTime = computed(() => Math.max(1, Math.ceil((this.content().match(/\S+/g)?.length ?? 0) / 200)));

  constructor() {
    effect(onCleanup => {
      const control = this.control();
      this.content.set(control.value);
      const subscription = control.valueChanges.subscribe(value => this.content.set(value));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected format(kind: Format): void {
    const textarea = this.editor()?.nativeElement;
    if (!textarea) return;

    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const selection = value.slice(start, end);
    const prefix = LINE_PREFIX[kind];

    if (prefix) {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const block = value.slice(lineStart, end);
      textarea.setRangeText(block.split('\n').map(line => prefix + line).join('\n'), lineStart, end, 'end');
    } else {
      const replacement: Record<InlineFormat, string> = {
        bold: `**${selection || 'bold text'}**`,
        italic: `_${selection || 'italic text'}_`,
        code: `\`${selection || 'code'}\``,
        link: `[${selection || 'link text'}](https://)`,
        codeblock: `\n\`\`\`csharp\n${selection || '// code'}\n\`\`\`\n`
      };
      textarea.setRangeText(replacement[kind as InlineFormat], start, end, selection ? 'end' : 'select');
    }

    this.control().setValue(textarea.value);
    this.control().markAsDirty();
    textarea.focus();
  }
}
