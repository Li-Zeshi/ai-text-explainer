// ============================================
// AI 划词解释助手 - 内容脚本
// 负责：检测选中文本 → 显示浮动图标 → 弹出解释窗口
// ============================================
(function () {
  'use strict';

  const MIN_SELECTION_LEN = 2;
  const MAX_SELECTION_LEN = 2000;

  // ---- 状态 ----
  let selectedText = '';
  let isPopupOpen = false;
  let position = { x: 0, y: 0 };

  // ---- 构建 Shadow DOM ----
  const host = document.createElement('div');
  host.id = 'ai-ex-host';
  const shadow = host.attachShadow({ mode: 'closed' });

  // 注入样式
  const styleEl = document.createElement('style');
  styleEl.textContent = getStyles();
  shadow.appendChild(styleEl);

  // ---- 浮动图标 ----
  const icon = document.createElement('div');
  icon.className = 'ai-ex-icon';
  icon.setAttribute('role', 'button');
  icon.setAttribute('aria-label', 'AI 解释');
  icon.innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>';
  icon.style.display = 'none';
  shadow.appendChild(icon);

  // ---- 弹出窗口 ----
  const popup = document.createElement('div');
  popup.className = 'ai-ex-popup';
  popup.style.display = 'none';
  popup.innerHTML = `
    <div class="ai-ex-popup-header">
      <div class="ai-ex-popup-header-title">
        <svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
        AI 解释
      </div>
      <button class="ai-ex-popup-close" aria-label="关闭">
        <svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>
      </button>
    </div>
    <div class="ai-ex-popup-selected-text" id="ai-ex-selected-text"></div>
    <div class="ai-ex-popup-body" id="ai-ex-body"></div>
  `;
  shadow.appendChild(popup);

  // ---- DOM 引用 ----
  const selectedTextEl = popup.querySelector('#ai-ex-selected-text');
  const bodyEl = popup.querySelector('#ai-ex-body');
  const closeBtn = popup.querySelector('.ai-ex-popup-close');

  // ---- 将 host 注入页面 ----
  // 使用 MutationObserver 确保 host 始终在 DOM 中（应对 SPA 动态更新）
  function injectHost() {
    if (!document.body.contains(host)) {
      document.body.appendChild(host);
    }
  }
  injectHost();
  const observer = new MutationObserver(injectHost);
  observer.observe(document.body, { childList: true, subtree: false });

  // ---- 获取选中文本和位置 ----
  function getSelectionInfo() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount || sel.rangeCount === 0) {
      return null;
    }

    const text = sel.toString().trim();
    if (!text || text.length < MIN_SELECTION_LEN) return null;

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    // 检查选区是否可见
    if (rect.width === 0 && rect.height === 0) return null;

    return { text, rect };
  }

  // ---- 显示 / 隐藏图标 ----
  function showIcon(rect) {
    const offsetX = 8;
    position = {
      x: rect.right + offsetX,
      y: rect.top - 16
    };
    icon.style.left = position.x + 'px';
    icon.style.top = position.y + 'px';
    icon.style.display = 'flex';
  }

  function hideIcon() {
    icon.style.display = 'none';
  }

  // ---- 显示弹出窗口 ----
  function showPopup() {
    if (!selectedText) return;

    // 使用图标位置计算弹出窗口位置
    let left = position.x - 340;
    let top = position.y + 40;

    // 边界检测 - 不超出视口
    const popupW = 380;
    const popupH = Math.min(480, window.innerHeight - 60);
    if (left < 12) left = 12;
    if (left + popupW > window.innerWidth - 12) {
      left = window.innerWidth - popupW - 12;
    }
    if (top + popupH > window.innerHeight - 12) {
      top = window.innerHeight - popupH - 12;
    }
    if (top < 12) top = 12;

    popup.style.width = popupW + 'px';
    popup.style.maxHeight = popupH + 'px';
    popup.style.left = left + 'px';
    popup.style.top = top + 'px';
    popup.style.display = 'flex';

    // 显示选中的原文（截断）
    const displayText = selectedText.length > 150
      ? selectedText.slice(0, 150) + '...'
      : selectedText;
    selectedTextEl.textContent = '「' + displayText + '」';
    selectedTextEl.title = selectedText;

    // 显示加载状态
    bodyEl.innerHTML = `
      <div class="ai-ex-loading">
        <div class="ai-ex-spinner"></div>
        <div class="ai-ex-loading-text">AI 思考中...</div>
      </div>
    `;

    isPopupOpen = true;

    // 请求 AI 解释
    requestExplanation(selectedText);
  }

  function hidePopup() {
    popup.style.display = 'none';
    isPopupOpen = false;
  }

  // ---- 请求 AI 解释 ----
  async function requestExplanation(text) {
    // 截断过长文本
    const trimmedText = text.length > MAX_SELECTION_LEN
      ? text.slice(0, MAX_SELECTION_LEN) + '...(截断)'
      : text;

    try {
      // 读取配置
      const config = await chrome.storage.sync.get([
        'apiType', 'apiKey', 'modelName', 'systemPrompt'
      ]);

      if (!config.apiKey) {
        showError('请先配置 API Key', '点击插件图标 → 选项，进入设置页完成配置');
        return;
      }

      const result = await chrome.runtime.sendMessage({
        action: 'explain',
        text: trimmedText,
        apiConfig: {
          apiType: config.apiType || 'deepseek',
          apiKey: config.apiKey,
          modelName: config.modelName || '',
          systemPrompt: config.systemPrompt || ''
        }
      });

      if (result.success) {
        bodyEl.innerHTML = '<div class="ai-ex-content">' + renderMarkdown(result.data) + '</div>';
      } else {
        showError('解释失败', result.error);
      }
    } catch (err) {
      showError('请求出错', err.message);
    }
  }

  // ---- 显示错误 ----
  function showError(title, detail) {
    bodyEl.innerHTML = `
      <div class="ai-ex-error">
        <div class="ai-ex-error-text">${escapeHtml(title)}</div>
        <div class="ai-ex-error-detail">${escapeHtml(detail)}</div>
      </div>
    `;
  }

  // ---- 简单的 Markdown 转 HTML ----
  function renderMarkdown(text) {
    // 转义 HTML 特殊字符
    let html = escapeHtml(text);

    // 代码块 (```...```) - 必须在行内代码之前处理
    html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, function (_, lang, code) {
      const langClass = lang ? ' class="language-' + lang + '"' : '';
      return '<pre><code' + langClass + '>' + escapeHtml(code.trim()) + '</code></pre>';
    });

    // 行内代码 (`code`)
    html = html.replace(/`([^`\n]+?)`/g, '<code>$1</code>');

    // 图片 ![alt](url)
    html = html.replace(/!\[([^\]]*)]\(([^)]+)\)/g, '<img alt="$1" src="$2" style="max-width:100%">');

    // 链接 [text](url)
    html = html.replace(/\[([^\]]+)]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    // 加粗和斜体
    html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // 删除线
    html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');

    // 标题 (# ~ ######)
    html = html.replace(/^###### (.+)$/gm, '<h6>$1</h6>');
    html = html.replace(/^##### (.+)$/gm, '<h5>$1</h5>');
    html = html.replace(/^#### (.+)$/gm, '<h4>$1</h4>');
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

    // 无序列表
    html = html.replace(/^(?:[-*+]|\d+\.) (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/s, function (m) {
      // 检测是否以 <li> 开头并可能已被包裹
      if (/^<li>/.test(m)) {
        return '<ul>' + m + '</ul>';
      }
      return m;
    });

    // 段落：连续两个换行分割
    const parts = html.split(/\n\n+/);
    html = parts
      .map(function (part) {
        part = part.trim();
        if (!part) return '';
        // 如果已经是块级元素，不包裹 <p>
        if (/^<(?:h[1-6]|pre|blockquote|ul|ol|li|div|table)/.test(part)) {
          return part;
        }
        return '<p>' + part.replace(/\n/g, '<br>') + '</p>';
      })
      .join('\n');

    return html;
  }

  // ---- HTML 转义 ----
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ---- 事件监听 ----
  // 1. 鼠标释放 → 检测选中文本
  document.addEventListener('mouseup', function (e) {
    // 如果点击在 popup 上，忽略（避免干扰）
    if (popup.style.display !== 'none' && e.composedPath().includes(host)) {
      return;
    }

    const info = getSelectionInfo();
    if (info) {
      selectedText = info.text;
      showIcon(info.rect);
    } else {
      // 如果没选中文本，但当前可能还显示着旧的状态
      if (!isPopupOpen) {
        selectedText = '';
        hideIcon();
      }
    }
  });

  // 2. 图标点击 → 打开弹窗
  icon.addEventListener('click', function (e) {
    e.stopPropagation();
    e.preventDefault();

    if (isPopupOpen) {
      hidePopup();
    } else {
      showPopup();
    }
  });

  // 3. 关闭按钮
  closeBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    hidePopup();
  });

  // 4. 点击外部关闭弹窗
  document.addEventListener('mousedown', function (e) {
    if (!isPopupOpen) return;
    // 点击在 shadow host 内 → 不关闭
    if (e.composedPath().includes(host)) return;
    hidePopup();
  });

  // 5. 键盘 ESC → 关闭
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isPopupOpen) {
      hidePopup();
    }
  });

  // 6. 滚动 → 隐藏图标和弹窗
  window.addEventListener('scroll', function () {
    hideIcon();
    if (isPopupOpen) {
      hidePopup();
    }
  }, true);

  // 7. 窗口大小变化 → 重新调整弹窗位置
  window.addEventListener('resize', function () {
    if (isPopupOpen) {
      hidePopup();
    }
  });

  // ---- CSS（嵌入 Shadow DOM） ----
  function getStyles() {
    return `
.ai-ex-icon {
  position: fixed;
  z-index: 2147483647;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0,0,0,0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  user-select: none;
}
.ai-ex-icon:hover {
  transform: scale(1.1);
  box-shadow: 0 4px 16px rgba(0,0,0,0.25);
}
.ai-ex-icon:active {
  transform: scale(0.95);
}
.ai-ex-icon svg {
  display: block;
  width: 18px;
  height: 18px;
  fill: none;
  stroke: #4F46E5;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ai-ex-popup {
  position: fixed;
  z-index: 2147483646;
  width: 380px;
  max-height: 480px;
  background: #ffffff;
  border-radius: 14px;
  box-shadow: 0 4px 6px -1px rgba(0,0,0,0.08), 0 10px 25px -3px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.04);
  flex-direction: column;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif;
  font-size: 14px;
  line-height: 1.6;
  color: #1f2937;
  animation: aiExFadeIn 0.2s ease-out;
}
@keyframes aiExFadeIn {
  from { opacity: 0; transform: translateY(8px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.ai-ex-popup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #f3f4f6;
  flex-shrink: 0;
}
.ai-ex-popup-header-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #6b7280;
}
.ai-ex-popup-header-title svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: #4F46E5;
  stroke-width: 2;
}
.ai-ex-popup-close {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9ca3af;
  transition: background 0.15s, color 0.15s;
  padding: 0;
}
.ai-ex-popup-close:hover {
  background: #f3f4f6;
  color: #6b7280;
}
.ai-ex-popup-close svg {
  width: 14px;
  height: 14px;
}
.ai-ex-popup-body {
  padding: 16px;
  overflow-y: auto;
  flex: 1;
  min-height: 60px;
}
.ai-ex-popup-selected-text {
  padding: 10px 12px;
  margin: 12px 12px 0;
  background: #f9fafb;
  border-radius: 8px;
  border-left: 3px solid #4F46E5;
  font-size: 12px;
  color: #9ca3af;
  line-height: 1.5;
  max-height: 54px;
  overflow-y: auto;
  word-break: break-all;
  flex-shrink: 0;
}
.ai-ex-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 0;
  gap: 12px;
}
.ai-ex-spinner {
  width: 28px;
  height: 28px;
  border: 3px solid #e5e7eb;
  border-top-color: #4F46E5;
  border-radius: 50%;
  animation: aiExSpin 0.7s linear infinite;
}
@keyframes aiExSpin {
  to { transform: rotate(360deg); }
}
.ai-ex-loading-text {
  font-size: 13px;
  color: #9ca3af;
}
.ai-ex-content {
  font-size: 14px;
  line-height: 1.7;
  color: #1f2937;
}
.ai-ex-content p { margin-bottom: 10px; }
.ai-ex-content p:last-child { margin-bottom: 0; }
.ai-ex-content strong { font-weight: 600; color: #111827; }
.ai-ex-content em { font-style: italic; }
.ai-ex-content code {
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 13px;
  padding: 1px 5px;
  background: #f3f4f6;
  border-radius: 4px;
  color: #7c3aed;
}
.ai-ex-content pre {
  margin: 10px 0;
  padding: 12px 14px;
  background: #1e293b;
  border-radius: 8px;
  overflow-x: auto;
}
.ai-ex-content pre code {
  background: transparent;
  padding: 0;
  color: #e2e8f0;
  font-size: 12.5px;
  line-height: 1.5;
}
.ai-ex-content ul, .ai-ex-content ol { padding-left: 20px; margin-bottom: 10px; }
.ai-ex-content li { margin-bottom: 4px; }
.ai-ex-content h1, .ai-ex-content h2, .ai-ex-content h3, .ai-ex-content h4 {
  margin-top: 16px; margin-bottom: 8px; font-weight: 600; color: #111827;
}
.ai-ex-content h1 { font-size: 18px; }
.ai-ex-content h2 { font-size: 16px; }
.ai-ex-content h3 { font-size: 15px; }
.ai-ex-content h4 { font-size: 14px; }
.ai-ex-content blockquote {
  margin: 10px 0; padding: 8px 12px; border-left: 3px solid #4F46E5;
  background: #f9fafb; border-radius: 0 6px 6px 0; color: #6b7280;
}
.ai-ex-content a { color: #4F46E5; text-decoration: none; }
.ai-ex-content a:hover { text-decoration: underline; }
.ai-ex-error {
  display: flex; flex-direction: column; align-items: center;
  justify-content: center; padding: 24px 0; gap: 8px;
}
.ai-ex-error-text { font-size: 13px; color: #ef4444; text-align: center; }
.ai-ex-error-detail { font-size: 12px; color: #9ca3af; text-align: center; max-width: 300px; }
.ai-ex-popup-body::-webkit-scrollbar { width: 5px; }
.ai-ex-popup-body::-webkit-scrollbar-track { background: transparent; }
.ai-ex-popup-body::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 10px; }
.ai-ex-popup-body::-webkit-scrollbar-thumb:hover { background: #9ca3af; }
`;
  }
})();
