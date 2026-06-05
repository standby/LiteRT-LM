/**
 * Copyright 2026 The ODML Authors.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {css, html, LitElement, unsafeCSS} from 'lit';
import {customElement, property} from 'lit/decorators.js';
import {unsafeHTML} from 'lit/directives/unsafe-html.js';
import {marked} from 'marked';


import {LlmChatStateController} from '../state_controller.js';
import type {StoredMessage} from '../state_controller.js';
import {sharedStyles} from '../styles/shared_styles.js';

import {hljs} from './hljs_util.js';
import hljsStyles from 'highlight.js/styles/github-dark.css?inline';

// Configure marked custom renderer inside component scope for lossless code headers formatting
interface HighlightFn {
  (code: string, options: { language: string }): { value: string };
  (language: string, code: string): { value: string };
}

const customRenderer = new marked.Renderer();
customRenderer.code = (arg1: unknown, arg2?: string) => {
  const code = typeof arg1 === 'string' ? arg1 : (arg1 as {text: string}).text;
  let language = typeof arg1 === 'string' ? arg2 : (arg1 as {lang?: string}).lang;
  language = language ? language.toLowerCase() : '';

  let highlightedCode: string;
  try {
    if (language && hljs.getLanguage(language)) {
      const highlightFn = hljs.highlight as unknown as HighlightFn;
      try {
        highlightedCode = highlightFn(code, { language }).value;
      } catch (e) {
        highlightedCode = highlightFn(language, code).value;
      }
    } else {
      const result = hljs.highlightAuto(code);
      highlightedCode = result.value;
      if (!language) {
        language = result.language || 'code';
      }
    }
  } catch (e) {
    highlightedCode = code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    if (!language) language = 'code';
  }

  const base64Code = btoa(unescape(encodeURIComponent(code)));
  return `<div class="code-container" data-code="${base64Code}" data-lang="${language}"><pre class="code-content-pre"><code class="hljs language-${language}">${highlightedCode}</code></pre></div>`;
};



const markedOptions = { renderer: customRenderer };
/* tslint:disable:no-new-decorators */

/** Component representing a single chat message bubble. */
@customElement('litert-chat-bubble')
export class LitertChatBubble extends LitElement {
  @property({ type: Object })
  message!: StoredMessage;

  @property({ type: Number })
  index!: number;

  @property({ type: Object })
  state!: LlmChatStateController;

  static override styles = [
    sharedStyles, unsafeCSS(hljsStyles), css`
      :host {
        display: flex;
        flex-direction: column;
        width: 100%;
      }

      .message-bubble {
        display: flex;
        flex-direction: column;
        max-width: 75%;
        padding: 12px 16px;
        border-radius: 12px;
        font-size: 0.9375rem;
        line-height: 1.5;
        word-wrap: break-word;
        animation: fadeIn 0.2s ease-out;
        position: relative;
      }

      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .message-bubble.user {
        align-self: flex-end;
        background-color: var(--slate-bubble-user);
        border: 1px solid var(--border);
        border-bottom-right-radius: 2px;
      }

      .message-bubble.assistant {
        align-self: flex-start;
        background-color: var(--slate-bubble-bot);
        border: 1px solid var(--border);
        border-bottom-left-radius: 2px;
      }

      .message-sender {
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-bottom: 4px;
      }

      .message-sender.user { color: var(--blue); }
      .message-sender.assistant { color: var(--teal); }

      /* CoT Thought Process Blocks */
      .thought-details {
        background-color: rgba(255, 255, 255, 0.03);
        border-left: 3px solid var(--teal);
        border-radius: 4px;
        padding: 10px 14px;
        margin-bottom: 12px;
        box-sizing: border-box;
      }

      .thought-summary {
        font-size: 0.7rem;
        font-weight: bold;
        color: var(--teal);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        cursor: pointer;
        outline: none;
        user-select: none;
      }

      .thought-content {
        font-size: 0.78rem;
        line-height: 1.5;
        color: var(--text-muted);
        font-style: italic;
        margin-top: 8px;
        padding: 0;
      }

      .thought-content p {
        margin: 4px 0;
        font-style: italic;
      }

      .message-user-text {
        white-space: pre-wrap; 
      }
      
      .message-content {
        white-space: normal; 
      }

      .message-content code {
        font-family: ui-monospace, monospace;
        background-color: rgba(0, 0, 0, 0.3);
        padding: 2px 4px;
        border-radius: 4px;
        font-size: 0.875em;
      }

      .message-content pre {
        font-family: ui-monospace, monospace;
        background-color: rgba(0, 0, 0, 0.4);
        padding: 12px;
        border-radius: 8px;
        overflow-x: auto;
        font-size: 0.875rem;
        margin: 8px 0;
      }

      /* Styled Code Blocks & Previews */
      .code-container {
        margin-top: 12px;
        margin-bottom: 12px;
        border: 1px solid var(--border);
        border-radius: 8px;
        overflow: hidden;
        background-color: var(--bg-input);
      }

      .code-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background-color: var(--slate-bubble-user);
        padding: 6px 16px;
        border-bottom: 1px solid var(--border);
        font-family: ui-monospace, monospace;
        font-size: 0.75rem;
        color: var(--text-muted);
        line-height: 1.2;
      }

      .code-lang {
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .btn-preview-code {
        background-color: var(--teal);
        color: #0b0f19;
        border: none;
        border-radius: 4px;
        padding: 4px 10px;
        font-size: 0.7rem;
        font-weight: 700;
        cursor: pointer;
        transition: background-color 0.15s;
        line-height: 1;
      }

      .btn-preview-code:hover {
        background-color: #00c99ed9;
      }

      .btn-copy-code {
        background-color: #1e293b;
        border: 1px solid var(--border);
        color: var(--text-muted);
        border-radius: 4px;
        padding: 4px 10px;
        font-size: 0.7rem;
        font-weight: 700;
        cursor: pointer;
        transition: background-color 0.15s, color 0.15s;
        line-height: 1;
      }

      .btn-copy-code:hover {
        background-color: var(--teal);
        color: var(--bg-dark) !important;
      }

      .code-content-pre {
        margin: 0;
        padding: 16px;
        overflow-x: auto;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        font-size: 0.85rem;
        line-height: 1.4;
        color: #cbd5e1;
        background-color: transparent !important;
        border-radius: 0 !important;
      }

      .message-actions {
        display: flex;
        gap: 8px;
        margin-top: 8px;
        border-top: 1px dashed rgba(255, 255, 255, 0.1);
        padding-top: 6px;
        justify-content: flex-end;
        align-items: center; 
      }

      .btn-action {
        background: none;
        border: none;
        color: var(--text-muted);
        cursor: pointer;
        font-size: 0.7rem;
        font-family: inherit;
        display: inline-flex;
        align-items: center;
        justify-content: center; 
        width: 58px; 
        height: 20px;
        box-sizing: border-box;
        padding: 0;
        border-radius: 4px;
        transition: color 0.15s, background-color 0.15s;
      }

      .btn-action:hover {
        color: var(--teal);
        background-color: var(--bg-input);
      }

      .message-stats {
        font-size: 0.68rem;
        color: var(--text-muted);
        font-family: ui-monospace, monospace;
        display: inline-flex;
        align-items: center;
        gap: 12px;
        margin-right: auto;
        opacity: 0.65;
        user-select: none;
      }

      .message-stats b {
        color: var(--teal);
        white-space: nowrap; 
      }
    `
  ];

  override updated() {
    const codeContainers = this.renderRoot.querySelectorAll('.code-container');
    codeContainers.forEach(container => {
      if (container.querySelector('.code-header')) return;

      const base64Code = container.getAttribute('data-code') || '';
      const language = container.getAttribute('data-lang') || '';
      
      const header = document.createElement('div');
      header.className = 'code-header';
      
      const langSpan = document.createElement('span');
      langSpan.className = 'code-lang';
      langSpan.textContent = language;
      header.appendChild(langSpan);
      
      const btnGroup = document.createElement('div');
      btnGroup.style.display = 'flex';
      btnGroup.style.gap = '6px';
      
      const isHtml = language === 'html' || language === 'xml';
      if (isHtml && base64Code) {
        const previewBtn = document.createElement('button');
        previewBtn.className = 'btn-preview-code';
        previewBtn.textContent = 'Preview HTML ⚡';
        previewBtn.setAttribute('data-code', base64Code);
        previewBtn.addEventListener('click', () => {
          if (window.previewHtml) window.previewHtml(previewBtn);
        });
        btnGroup.appendChild(previewBtn);
      }
      
      const copyBtn = document.createElement('button');
      copyBtn.className = 'btn-copy-code';
      copyBtn.textContent = 'Copy';
      copyBtn.setAttribute('data-code', base64Code);
      copyBtn.addEventListener('click', () => {
        if (window.copyCodeBlock) window.copyCodeBlock(copyBtn);
      });
      btnGroup.appendChild(copyBtn);
      
      header.appendChild(btnGroup);
      container.insertBefore(header, container.firstChild);
    });
  }

  private renderMarkdown(text: string): string {
    if (!text) return '';
    try {
      return marked.parse(text, markedOptions) as string;
    } catch (e) {
      console.error('[LiteRT-LM] Failed to parse markdown:', e);
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');
    }
  }

  private handleCopyMessage(e: Event) {
    const targetBtn = e.target as HTMLButtonElement;
    navigator.clipboard.writeText(this.message.text)
      .then(() => {
        targetBtn.innerText = 'Copied!';
        setTimeout(() => { targetBtn.innerText = 'Copy'; }, 2000);
      })
      .catch(err => console.error('[LiteRT-LM] Failed to copy message:', err));
  }

  private async handleRewindEdit() {
    const originalPrompt =
        await this.state.chatSession.rewindAndEdit(this.index);
    if (originalPrompt) {
      this.dispatchEvent(new CustomEvent('edit-prompt', {
        detail: {prompt: originalPrompt},
        bubbles: true,
        composed: true,
      }));
    }
  }

  override render() {
    const msg = this.message;
    const isUser = msg.role === 'user';

    // Clean size-free model names for bubble headers
    let senderName = msg.senderName;
    if (!isUser) {
      senderName = senderName
        .replace(/,\s*\d+(\.\d+)?\s*GB\)$/, ')')
        .replace(/\s*\(\d+(\.\d+)?\s*GB\)$/, '');
    }

    return html`
      <div class="message-bubble ${msg.role}" data-raw-text="${msg.text}">
        <span class="message-sender ${msg.role}">${
        isUser ? 'User' : senderName}</span>
        
        <div class="message-content">
          <!-- Thought block rendering -->
          ${
        msg.thoughtText ? html`
            <details class="thought-details" open>
              <summary class="thought-summary">Thought Process</summary>
              <div class="thought-content">${
                              unsafeHTML(this.renderMarkdown(
                                  msg.thoughtText || ''))}</div>
            </details>
          ` :
                          ''}
          
          <!-- Main message bubble content -->
          ${
        isUser ? html`<div class="message-user-text">${msg.text}</div>` :
                 html`<div>${
                     unsafeHTML(
                         this.renderMarkdown(msg.text || ''))}</div>`}
        </div>

        <!-- Message actions bar (Edit / Copy & Retry) -->
        <div class="message-actions">
          ${
        isUser ? html`
            <!-- User stats telemetry (Token count only!) -->
            ${
                     msg.tokensCount ? html`
              <div class="message-stats">
                <span>Tokens: <b>${msg.tokensCount}</b></span>
              </div>
            ` :
                                       ''}
            <!-- User Edit trigger -->
            <button class="btn-action" style="width: 58px;" @click=${
                     this.handleRewindEdit}>✎ Edit</button>
          ` :
                 html`
            <!-- Assistant stats telemetry (prefilled auto-left!) -->
            ${
                     msg.prefillSpeed || msg.decodeSpeed ? html`
              <div class="message-stats">
                <span>Prefill: <b>${msg.prefillSpeed || '-'}</b></span>
                <span>Decode: <b>${msg.decodeSpeed || '-'}</b></span>
                <span>Tokens: <b>${msg.tokensCount || '-'}</b></span>
              </div>
            ` :
                                                           ''}
            
            <!-- Copy & Retry triggers -->
            <button class="btn-action" style="width: 58px;" @click=${
                     this.handleCopyMessage}>Copy</button>
            <button class="btn-action" style="width: 58px;" @click=${
                     () => this.state.chatSession.redoResponse(
                         this.index)}>⟲ Retry</button>
          `}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'litert-chat-bubble': LitertChatBubble;
  }
}
