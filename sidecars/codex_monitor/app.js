(() => {
  const NARROW_BP = 540;
  const WIDTH_KEY = 'codex-monitor:sidebar-width';
  const PRESET_KEY = 'codex-monitor:theme-preset';
  const DEFAULT_WIDTH = 232;

  // 官方矢量图标 Path（OpenAI Blossom / Google Gemini Sparkle / Folder）
  const PATH_OPENAI = 'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z';
  const PATH_GEMINI = 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81';

  const ICON_FOLDER = `<svg class="folder-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`;
  const ICON_GEMINI = `<svg viewBox="0 0 24 24" width="13" height="13"><path fill="url(#gemini-official-grad)" d="${PATH_GEMINI}"/></svg>`;
  const ICON_GEMINI_SM = `<svg viewBox="0 0 24 24" width="10" height="10"><path fill="url(#gemini-official-grad)" d="${PATH_GEMINI}"/></svg>`;
  const ICON_OPENAI = `<svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="${PATH_OPENAI}"/></svg>`;
  const ICON_OPENAI_SM = `<svg viewBox="0 0 24 24" width="11" height="11"><path fill="currentColor" d="${PATH_OPENAI}"/></svg>`;

  const state = {
    sessions: [],
    sessionsEtag: '',
    selectedId: null,
    renderedSessionId: null,
    sessionDetail: null,
    detailEtag: '',
    filter: 'all',
    search: '',
    autoFollow: true,
    collapsedGroups: new Set(),
    expandedPrompts: new Set(),
    expandedTools: new Set(),
    config: null,
    codexDefaults: null,
    knownModels: [],
    draftConfig: null,
    env: null,
  };

  const els = {
    sidebar: document.getElementById('sidebar'),
    resizer: document.getElementById('resizer'),
    backdrop: document.getElementById('drawer-backdrop'),
    toggleSidebarBtn: document.getElementById('toggle-sidebar-btn'),
    searchInput: document.getElementById('search-input'),
    sessionTree: document.getElementById('session-tree'),
    detailProject: document.getElementById('detail-project'),
    detailMeta: document.getElementById('detail-meta'),
    envBanner: document.getElementById('env-banner'),
    timeline: document.getElementById('timeline'),
    autoFollow: document.getElementById('auto-follow'),
    openSettingsBtn: document.getElementById('open-settings-btn'),
    sidebarConfigBtn: document.getElementById('sidebar-config-btn'),
    sidebarConfigSummary: document.getElementById('sidebar-config-summary'),
    themeBtn: document.getElementById('theme-btn'),
    themeMenu: document.getElementById('theme-menu'),
    refreshBtn: document.getElementById('refresh-btn'),
    syncText: document.getElementById('sync-text'),
    modal: document.getElementById('settings-modal'),
    closeSettingsBtn: document.getElementById('close-settings-btn'),
    cancelSettingsBtn: document.getElementById('cancel-settings-btn'),
    saveSettingsBtn: document.getElementById('save-settings-btn'),
    cfgModelSelect: document.getElementById('cfg-model-select'),
    cfgModelCustom: document.getElementById('cfg-model-custom'),
    cfgDefaultHint: document.getElementById('cfg-codex-default-hint'),
    cfgEffortSeg: document.getElementById('cfg-effort-seg'),
    cfgReviewEffortSeg: document.getElementById('cfg-review-effort-seg'),
    cfgSandbox: document.getElementById('cfg-sandbox'),
    cfgSkipGit: document.getElementById('cfg-skip-git'),
    cfgCodexPath: document.getElementById('cfg-codex-path'),
    cfgEnvStatus: document.getElementById('cfg-env-status'),
    toast: document.getElementById('toast'),
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==================== 完整离线 Markdown 渲染引擎 ====================
  function renderInlineMd(raw) {
    // 先保护行内代码
    const codes = [];
    let s = esc(raw).replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codes.length;
      codes.push(`<code>${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    // 链接 [text](https://...)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    // 粗体 / 斜体 / 删除线
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');

    // 还原行内代码
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, i) => codes[Number(i)] || '');
    return s;
  }

  function renderMarkdown(mdText) {
    const src = String(mdText ?? '').replace(/\r\n/g, '\n');
    const lines = src.split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Fenced code block ```lang
      const fenceMatch = line.match(/^```(\S*)\s*$/);
      if (fenceMatch) {
        const lang = fenceMatch[1] || 'text';
        const codeLines = [];
        i += 1;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1; // skip closing ```
        const codeText = codeLines.join('\n');
        out.push(
          `<div class="md-code-block"><div class="md-code-header"><span>${esc(lang)}</span><button type="button" class="md-copy-btn" data-copy-code="${esc(codeText)}">复制</button></div><pre><code>${esc(codeText)}</code></pre></div>`
        );
        continue;
      }

      // 空行
      if (!line.trim()) {
        i += 1;
        continue;
      }

      // 分隔线
      if (/^\s*(?:---+|___+|\*\*\*+)\s*$/.test(line)) {
        out.push('<hr>');
        i += 1;
        continue;
      }

      // 标题 #..####
      const headMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (headMatch) {
        const lvl = headMatch[1].length;
        out.push(`<h${lvl}>${renderInlineMd(headMatch[2].trim())}</h${lvl}>`);
        i += 1;
        continue;
      }

      // 表格 | a | b |
      if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
        const parseRow = (r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        const headers = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
          rows.push(parseRow(lines[i]));
          i += 1;
        }
        let tbl = '<div class="md-table-wrap"><table><thead><tr>';
        for (const h of headers) tbl += `<th>${renderInlineMd(h)}</th>`;
        tbl += '</tr></thead><tbody>';
        for (const r of rows) {
          tbl += '<tr>';
          for (let c = 0; c < headers.length; c += 1) {
            tbl += `<td>${renderInlineMd(r[c] ?? '')}</td>`;
          }
          tbl += '</tr>';
        }
        tbl += '</tbody></table></div>';
        out.push(tbl);
        continue;
      }

      // 引用 >
      if (/^\s*>\s?/.test(line)) {
        const qLines = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          qLines.push(lines[i].replace(/^\s*>\s?/, ''));
          i += 1;
        }
        out.push(`<blockquote>${qLines.map((l) => renderInlineMd(l)).join('<br>')}</blockquote>`);
        continue;
      }

      // 无序列表 - / *
      if (/^\s*[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
          i += 1;
        }
        out.push(`<ul>${items.map((it) => `<li>${renderInlineMd(it)}</li>`).join('')}</ul>`);
        continue;
      }

      // 有序列表 1. （保留起始序号，避免嵌套无序项后重置为 1）
      const olStartMatch = line.match(/^\s*(\d+)\.\s+/);
      if (olStartMatch) {
        const startNum = Number(olStartMatch[1]) || 1;
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
          i += 1;
        }
        const startAttr = startNum > 1 ? ` start="${startNum}"` : '';
        out.push(`<ol${startAttr}>${items.map((it) => `<li>${renderInlineMd(it)}</li>`).join('')}</ol>`);
        continue;
      }

      // 普通段落（合并连续文本行）
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(```|#{1,4}\s|\s*[-*+]\s|\s*\d+\.\s|\s*>\s?|\s*(?:---+|___+|\*\*\*+)\s*$)/.test(lines[i])
      ) {
        pLines.push(lines[i]);
        i += 1;
      }
      out.push(`<p>${pLines.map((l) => renderInlineMd(l)).join('<br>')}</p>`);
    }

    return `<div class="md-content">${out.join('')}</div>`;
  }

  function formatTime(msOrIso) {
    const d = typeof msOrIso === 'number' ? new Date(msOrIso) : new Date(msOrIso);
    if (Number.isNaN(d.getTime())) return '';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${mm}-${dd} ${hh}:${mi}`;
  }

  function formatDuration(startIso, endIso) {
    if (!startIso || !endIso) return '';
    const ms = Date.parse(endIso) - Date.parse(startIso);
    if (!Number.isFinite(ms) || ms < 0) return '';
    const sec = Math.round(ms / 1000);
    if (sec < 60) return `${sec} 秒`;
    const min = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${min} 分 ${rem} 秒`;
  }

  function formatTokens(usage) {
    if (!usage) return '';
    const total = (usage.input_tokens || 0) + (usage.output_tokens || 0);
    if (!total) return '';
    if (total >= 1000000) return `${(total / 1000000).toFixed(2)}M tokens`;
    if (total >= 1000) return `${(total / 1000).toFixed(1)}k tokens`;
    return `${total} tokens`;
  }

  // ==================== 侧边栏与可拖拽布局 ====================
  function syncBackdrop() {
    const isNarrow = window.innerWidth <= NARROW_BP;
    const open = !els.sidebar.classList.contains('collapsed');
    els.backdrop.classList.toggle('visible', isNarrow && open);
  }

  function setSidebarOpen(open) {
    els.sidebar.classList.toggle('collapsed', !open);
    syncBackdrop();
  }

  try {
    const savedW = Number(localStorage.getItem(WIDTH_KEY));
    if (savedW >= 176 && savedW <= 360) {
      els.sidebar.style.width = `${savedW}px`;
    }
  } catch { /* ignore */ }

  if (window.innerWidth <= NARROW_BP) {
    setSidebarOpen(false);
  }

  let dragging = false;
  els.resizer.addEventListener('mousedown', (e) => {
    if (window.innerWidth <= NARROW_BP) return;
    dragging = true;
    els.resizer.classList.add('dragging');
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    e.preventDefault();
  });

  els.resizer.addEventListener('dblclick', () => {
    els.sidebar.style.width = `${DEFAULT_WIDTH}px`;
    try { localStorage.setItem(WIDTH_KEY, String(DEFAULT_WIDTH)); } catch { /* ignore */ }
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const next = Math.max(176, Math.min(360, e.clientX));
    els.sidebar.style.width = `${next}px`;
  });

  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    els.resizer.classList.remove('dragging');
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
    try {
      localStorage.setItem(WIDTH_KEY, String(parseInt(els.sidebar.style.width, 10) || DEFAULT_WIDTH));
    } catch { /* ignore */ }
  });

  window.addEventListener('resize', syncBackdrop);

  // ==================== 本机 Codex 环境检测与引导 ====================
  function renderEnvBanner() {
    const env = state.env;
    if (!els.envBanner || !env) return;

    if (env.installed && env.loggedIn) {
      els.envBanner.classList.add('hidden');
      els.envBanner.classList.remove('error');
      els.envBanner.innerHTML = '';
      return;
    }

    els.envBanner.classList.remove('hidden');

    if (!env.installed) {
      els.envBanner.classList.add('error');
      const brewBtn = env.platform === 'darwin'
        ? `<button type="button" class="env-cmd-pill" data-copy-env="${esc(env.brewInstallCmd)}" title="点击复制命令">macOS: ${esc(env.brewInstallCmd)}</button>`
        : '';
      els.envBanner.innerHTML = `
        <div class="env-banner-top">
          <span class="env-banner-title">未检测到本机 Codex CLI</span>
          <div style="display:flex;gap:6px">
            <button type="button" class="link-btn" data-open-settings="1">指定路径</button>
            <button type="button" class="link-btn" data-recheck-env="1">重新检测</button>
          </div>
        </div>
        <div class="env-banner-desc">请先在终端安装 OpenAI Codex CLI，安装后登录即可让 Gemini 派活给 Codex。如果已装在自定义目录，请点右上角「指定路径」填入可执行文件位置。</div>
        <div class="env-cmd-list">
          <button type="button" class="env-cmd-pill" data-copy-env="${esc(env.installCmd)}" title="点击复制安装命令">复制安装命令: ${esc(env.installCmd)}</button>
          ${brewBtn}
        </div>
      `;
      return;
    }

    // 已安装但未登录
    els.envBanner.classList.remove('error');
    els.envBanner.innerHTML = `
      <div class="env-banner-top">
        <span class="env-banner-title">Codex CLI 已就绪（${esc(env.version)}），但尚未登录</span>
        <button type="button" class="link-btn" data-recheck-env="1">重新检测</button>
      </div>
      <div class="env-banner-desc">在任意终端运行下方登录命令（支持 ChatGPT 浏览器登录或 API Key 登录），完成后点「重新检测」即可开始协同。</div>
      <div class="env-cmd-list">
        <button type="button" class="env-cmd-pill" data-copy-env="${esc(env.loginCmd)}" title="点击复制登录命令">ChatGPT 账号登录: ${esc(env.loginCmd)}</button>
        <button type="button" class="env-cmd-pill" data-copy-env="${esc(env.apiKeyLoginCmd)}" title="点击复制 API Key 登录命令">API Key 登录</button>
      </div>
    `;
  }

  function renderEnvStatusInModal() {
    if (!els.cfgEnvStatus) return;
    const env = state.env;
    if (!env) {
      els.cfgEnvStatus.textContent = '正在检测本机 Codex CLI 环境...';
      return;
    }
    if (!env.installed) {
      els.cfgEnvStatus.innerHTML = '状态：<strong>未检测到 Codex CLI</strong>（可在此填入路径或运行 <code>npm install -g @openai/codex</code>）';
    } else if (!env.loggedIn) {
      els.cfgEnvStatus.innerHTML = `已找到 <code>${esc(env.codexPath)}</code>（${esc(env.version)}），但<strong>未登录</strong>，请在终端执行 <code>codex login</code>。`;
    } else {
      els.cfgEnvStatus.innerHTML = `已就绪：<code>${esc(env.codexPath)}</code>（${esc(env.version)} · ${esc(env.loginMethod)}）`;
    }
  }

  async function loadEnv(force = false) {
    try {
      const res = await fetch(`/api/env${force ? '?refresh=1' : ''}`);
      if (!res.ok) return;
      state.env = await res.json();
      renderEnvBanner();
      renderEnvStatusInModal();
    } catch { /* ignore */ }
  }

  // ==================== 派发配置加载与保存 ====================
  function updateSidebarConfigSummary() {
    const c = state.config;
    if (!c) return;
    const modelLabel = c.model || '跟随默认';
    const effLabel = c.reasoningEffort || '默认';
    els.sidebarConfigSummary.textContent = `${modelLabel} · ${effLabel}`;
  }

  async function loadConfig() {
    try {
      const res = await fetch('/api/config');
      if (!res.ok) return;
      const data = await res.json();
      state.config = data.config;
      state.codexDefaults = data.codexDefaults || {};
      state.knownModels = data.knownModels || [];
      if (data.env) {
        state.env = data.env;
        renderEnvBanner();
      }
      updateSidebarConfigSummary();
    } catch { /* ignore */ }
  }

  function syncSegmented(container, val) {
    container.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === val);
    });
  }

  function openSettingsModal() {
    if (!state.config) return;
    state.draftConfig = { ...state.config };

    const models = state.knownModels.length ? state.knownModels : ['gpt-5.4', 'gpt-5.3-codex', 'o3'];
    let opts = `<option value="">跟随 Codex 默认${state.codexDefaults?.model ? `（${esc(state.codexDefaults.model)}）` : ''}</option>`;
    for (const m of models) {
      opts += `<option value="${esc(m)}">${esc(m)}</option>`;
    }
    els.cfgModelSelect.innerHTML = opts;

    const currentModel = state.draftConfig.model || '';
    if (!currentModel || models.includes(currentModel)) {
      els.cfgModelSelect.value = currentModel;
      els.cfgModelCustom.value = '';
    } else {
      els.cfgModelSelect.value = '';
      els.cfgModelCustom.value = currentModel;
    }

    const defM = state.codexDefaults?.model || '未设置';
    const defE = state.codexDefaults?.reasoningEffort || '未设置';
    els.cfgDefaultHint.innerHTML = `检测到本机 <code>~/.codex/config.toml</code> 默认：<code>${esc(defM)}</code> · <code>${esc(defE)}</code>`;

    syncSegmented(els.cfgEffortSeg, state.draftConfig.reasoningEffort || '');
    syncSegmented(els.cfgReviewEffortSeg, state.draftConfig.reviewReasoningEffort || '');
    els.cfgSandbox.value = state.draftConfig.sandbox || 'workspace-write';
    els.cfgSkipGit.checked = Boolean(state.draftConfig.skipGitRepoCheck);
    if (els.cfgCodexPath) els.cfgCodexPath.value = state.draftConfig.codexPath || '';
    renderEnvStatusInModal();

    els.modal.classList.add('open');
    els.modal.setAttribute('aria-hidden', 'false');
  }

  function closeSettingsModal() {
    els.modal.classList.remove('open');
    els.modal.setAttribute('aria-hidden', 'true');
  }

  async function saveSettings() {
    if (!state.draftConfig) return;
    const customModel = els.cfgModelCustom.value.trim();
    const payload = {
      model: customModel || els.cfgModelSelect.value,
      reasoningEffort: state.draftConfig.reasoningEffort,
      reviewReasoningEffort: state.draftConfig.reviewReasoningEffort,
      sandbox: els.cfgSandbox.value,
      skipGitRepoCheck: Boolean(els.cfgSkipGit.checked),
      codexPath: els.cfgCodexPath ? els.cfgCodexPath.value.trim() : '',
    };

    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok && data.config) {
        state.config = data.config;
        if (data.env) {
          state.env = data.env;
          renderEnvBanner();
        }
        updateSidebarConfigSummary();
        closeSettingsModal();
        showToast('派发配置已保存，下次协同自动生效');
      } else {
        showToast(`保存失败：${data.error || '未知错误'}`);
      }
    } catch {
      showToast('保存失败，请检查插件服务状态');
    }
  }

  // ==================== 渲染列表与详情 ====================
  function filteredSessions() {
    const q = state.search.trim().toLowerCase();
    return state.sessions.filter((s) => {
      if (state.filter === 'delegation' && !s.isDelegation) return false;
      if (state.filter === 'running' && s.status !== 'running') return false;
      if (!q) return true;
      return (
        (s.project || '').toLowerCase().includes(q) ||
        (s.title || '').toLowerCase().includes(q) ||
        (s.model || '').toLowerCase().includes(q)
      );
    });
  }

  function renderTree() {
    const list = filteredSessions();
    if (!list.length) {
      els.sessionTree.innerHTML = `<div class="empty-hint">暂无匹配的 Codex 会话</div>`;
      return;
    }

    const groups = new Map();
    for (const s of list) {
      const key = s.project || '未分类会话';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }

    let html = '';
    for (const [project, items] of groups.entries()) {
      const collapsed = state.collapsedGroups.has(project);
      html += `
        <div class="group-block ${collapsed ? 'collapsed' : ''}">
          <div class="group-header" data-group="${esc(project)}">
            <span class="group-left">
              <span class="group-caret">▾</span>
              ${ICON_FOLDER}
              <span class="group-name" title="${esc(project)}">${esc(project)}</span>
            </span>
            <span class="group-count">${items.length}</span>
          </div>
          <div class="group-items-wrap">
            <div class="group-items">
      `;
      for (const s of items) {
        const active = s.id === state.selectedId;
        const routeIcon = s.isDelegation
          ? `<span class="route-icons" title="Antigravity → Codex">${ICON_GEMINI_SM}<span>→</span>${ICON_OPENAI_SM}</span>`
          : `<span class="route-icons" title="Codex CLI">${ICON_OPENAI_SM}</span>`;
        const effort = s.reasoningEffort ? ` · ${esc(s.reasoningEffort)}` : '';
        html += `
          <div class="session-item ${active ? 'active' : ''}" data-id="${esc(s.id)}">
            <div class="session-title-row">
              <span class="session-title" title="${esc(s.title)}">${esc(s.title)}</span>
              <span class="status-dot ${esc(s.status)}" title="${s.status === 'running' ? '运行中' : '已完成'}"></span>
            </div>
            <div class="session-meta-row">
              ${routeIcon}
              <span>${esc(s.model)}${effort}</span>
              <span>· ${s.turnCount}轮</span>
              <span>· ${formatTime(s.updatedAt)}</span>
            </div>
          </div>
        `;
      }
      html += `</div></div></div>`;
    }

    els.sessionTree.innerHTML = html;
  }

  function renderDetail() {
    const s = state.sessionDetail;
    if (!s) {
      els.detailProject.textContent = 'Codex Monitor';
      els.detailMeta.textContent = '请选择左侧会话查看实时执行流';
      return;
    }

    els.detailProject.textContent = s.project || 'Codex 会话';
    const routeTag = s.isDelegation ? 'Antigravity → Codex' : 'Codex CLI';
    const parts = [
      routeTag,
      s.model,
      s.reasoningEffort,
      `${s.turnCount} 轮`,
      `${s.commandCount} 条命令`,
      formatTokens(s.tokenUsage),
    ].filter(Boolean);
    els.detailMeta.textContent = parts.join(' · ');

    if (!s.turns || !s.turns.length) {
      els.timeline.innerHTML = `<div class="empty-state"><div class="empty-state-title">会话已建立，等待首个指令...</div></div>`;
      return;
    }

    let html = '';
    for (const turn of s.turns) {
      html += `<div class="turn-block">`;

      if (turn.prompt) {
        const sender = turn.isDelegation
          ? `<span class="sender-avatar" title="Antigravity / Gemini">${ICON_GEMINI}</span><span>Antigravity</span>`
          : `<span>用户</span>`;
        html += `
          <div class="prompt-wrap">
            <div class="prompt-meta">
              <div class="prompt-meta-left">
                <span class="sender-badge">${sender}</span>
                <span class="round-pill">第 ${turn.index} 轮清单</span>
              </div>
              <div class="prompt-meta-right">
                <span>${formatTime(turn.timestamp)}</span>
                <button type="button" class="prompt-copy-btn" data-copy-text="${esc(turn.prompt)}" title="复制本轮内容">复制</button>
              </div>
            </div>
            <div class="prompt-card">
              <div class="prompt-body">${renderMarkdown(turn.prompt)}</div>
            </div>
          </div>
        `;
      }

      const dur = formatDuration(turn.timestamp, turn.completedAt);
      const statusLabel =
        turn.status === 'running'
          ? `正在执行 · ${turn.commandCount} 条命令`
          : turn.status === 'aborted'
            ? `已中止 · ${turn.commandCount} 条命令${dur ? ' · ' + dur : ''}`
            : `已完成 · ${turn.commandCount} 条命令${dur ? ' · ' + dur : ''}`;

      const turnToolKeys = [];
      turn.steps.forEach((st, idx) => {
        if (st.kind === 'tool') turnToolKeys.push(`${s.id}:${turn.index}:${idx}`);
      });
      const allToolsExpanded = turnToolKeys.length > 0 && turnToolKeys.every((k) => state.expandedTools.has(k));

      let lastAssistantIdx = -1;
      turn.steps.forEach((st, idx) => {
        if (st.kind === 'assistant' || st.kind === 'agent_msg') lastAssistantIdx = idx;
      });

      html += `
        <div class="codex-wrap">
          <div class="codex-header">
            <div class="codex-header-left">
              <span class="codex-avatar" title="OpenAI Codex">${ICON_OPENAI}</span>
              <span class="codex-name">Codex</span>
              <span class="codex-model">${esc(s.model)}${s.reasoningEffort ? ' · ' + esc(s.reasoningEffort) : ''}</span>
            </div>
            <div class="codex-header-right">
              <span class="codex-status-pill">
                <span class="status-dot ${esc(turn.status)}"></span>
                <span>${statusLabel}</span>
              </span>
              ${turnToolKeys.length >= 2
                ? `<button type="button" class="link-btn" data-toggle-all-tools="${esc(turnToolKeys.join(','))}" data-expand-all="${allToolsExpanded ? '0' : '1'}">${allToolsExpanded ? '收起输出' : '展开全部'}</button>`
                : ''}
            </div>
          </div>
          <div class="codex-steps">
      `;

      if (!turn.steps.length) {
        html += `<div class="assistant-msg commentary"><div class="md-content"><p>正在思考与准备执行...</p></div></div>`;
      } else {
        turn.steps.forEach((step, idx) => {
          if (step.kind === 'assistant' || step.kind === 'agent_msg') {
            const isCommentary = idx < lastAssistantIdx;
            html += `<div class="assistant-msg ${isCommentary ? 'commentary' : ''}">${renderMarkdown(step.text)}</div>`;
          } else if (step.kind === 'tool') {
            const toolKey = `${s.id}:${turn.index}:${idx}`;
            const expanded = state.expandedTools.has(toolKey);
            let badgeCls = 'pending';
            let badgeText = '运行中';
            if (step.done) {
              const code = step.exitCode ?? 0;
              badgeCls = code === 0 ? 'ok' : 'err';
              const sec = step.wallSeconds != null ? ` · ${step.wallSeconds}s` : '';
              badgeText = `退出 ${code}${sec}`;
            }
            const outText = step.output || (step.done ? '(无输出)' : '(正在执行，暂无输出...)');
            html += `
              <div class="tool-row ${expanded ? 'expanded' : ''}" data-tool-key="${esc(toolKey)}">
                <div class="tool-row-header">
                  <span class="tool-cmd-wrap">
                    <span class="tool-chevron">▸</span>
                    <span class="tool-cmd" title="${esc(step.command)}">$ ${esc(step.command)}</span>
                  </span>
                  <span class="tool-badge ${badgeCls}">${badgeText}</span>
                </div>
                <div class="tool-output-wrap">
                  <div class="tool-output-inner">
                    <pre class="tool-output">${esc(outText)}</pre>
                  </div>
                </div>
              </div>
            `;
          }
        });
      }

      html += `</div></div></div>`;
    }

    const isSessionSwitch = state.renderedSessionId !== s.id;
    state.renderedSessionId = s.id;
    const prevScrollTop = els.timeline.scrollTop;
    const prevBottomGap = els.timeline.scrollHeight - els.timeline.scrollTop - els.timeline.clientHeight;

    els.timeline.classList.toggle('switching', isSessionSwitch);
    els.timeline.innerHTML = html;

    if (state.autoFollow || isSessionSwitch || prevBottomGap < 60) {
      els.timeline.scrollTop = els.timeline.scrollHeight;
    } else {
      els.timeline.scrollTop = prevScrollTop;
    }
  }

  // ==================== 轮询同步 ====================
  async function fetchSessions(force = false) {
    try {
      const qs = !force && state.sessionsEtag ? `?etag=${encodeURIComponent(state.sessionsEtag)}` : '';
      const res = await fetch(`/api/sessions${qs}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.unchanged) return;

      state.sessionsEtag = data.etag || '';
      state.sessions = data.sessions || [];

      if (!state.selectedId && state.sessions.length > 0) {
        const running = state.sessions.find((s) => s.status === 'running');
        state.selectedId = (running || state.sessions[0]).id;
      } else if (state.autoFollow && state.sessions.length > 0) {
        const newestRunning = state.sessions.find((s) => s.status === 'running' && s.isDelegation);
        if (newestRunning && newestRunning.id !== state.selectedId) {
          const current = state.sessions.find((s) => s.id === state.selectedId);
          if (!current || current.status !== 'running') {
            state.selectedId = newestRunning.id;
            state.detailEtag = '';
          }
        }
      }

      renderTree();
      if (state.selectedId) {
        await fetchDetail(state.selectedId, force);
      }
      els.syncText.textContent = '实时同步';
    } catch {
      els.syncText.textContent = '重连中...';
    }
  }

  async function fetchDetail(id, force = false) {
    if (!id) return;
    try {
      const qs = !force && state.detailEtag ? `&etag=${encodeURIComponent(state.detailEtag)}` : '';
      const res = await fetch(`/api/session?id=${encodeURIComponent(id)}${qs}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.unchanged) return;
      state.detailEtag = data.etag || '';
      state.sessionDetail = data.session;
      renderDetail();
    } catch { /* ignore */ }
  }

  async function copyToClipboard(text, btn, doneLabel = '已复制 ✓') {
    try {
      await navigator.clipboard.writeText(text);
      if (btn) {
        const prev = btn.textContent;
        btn.textContent = doneLabel;
        setTimeout(() => { btn.textContent = prev; }, 1400);
      } else {
        showToast('已复制到剪贴板');
      }
    } catch {
      showToast('复制失败');
    }
  }

  // ==================== 事件绑定 ====================
  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderTree();
  });

  document.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.filter = btn.dataset.filter || 'all';
      renderTree();
    });
  });

  els.sessionTree.addEventListener('click', (e) => {
    const groupHdr = e.target.closest('.group-header');
    if (groupHdr) {
      const g = groupHdr.dataset.group;
      if (state.collapsedGroups.has(g)) state.collapsedGroups.delete(g);
      else state.collapsedGroups.add(g);
      groupHdr.closest('.group-block')?.classList.toggle('collapsed');
      return;
    }

    const item = e.target.closest('.session-item');
    if (item) {
      const id = item.dataset.id;
      if (id && id !== state.selectedId) {
        state.selectedId = id;
        state.detailEtag = '';
        renderTree();
        fetchDetail(id, true);
      }
      if (window.innerWidth <= NARROW_BP) {
        setSidebarOpen(false);
      }
    }
  });

  els.timeline.addEventListener('click', (e) => {
    const copyCodeBtn = e.target.closest('[data-copy-code]');
    if (copyCodeBtn) {
      copyToClipboard(copyCodeBtn.dataset.copyCode, copyCodeBtn);
      return;
    }

    const copyTextBtn = e.target.closest('[data-copy-text]');
    if (copyTextBtn) {
      copyToClipboard(copyTextBtn.dataset.copyText, copyTextBtn);
      return;
    }

    const expandBtn = e.target.closest('[data-prompt-key]');
    if (expandBtn) {
      const k = expandBtn.dataset.promptKey;
      const lines = expandBtn.dataset.promptLines || '';
      const card = expandBtn.closest('.prompt-card');
      const body = card?.querySelector('.prompt-body');
      const nextExpanded = !state.expandedPrompts.has(k);
      if (nextExpanded) state.expandedPrompts.add(k);
      else state.expandedPrompts.delete(k);
      if (body) body.classList.toggle('collapsed', !nextExpanded);
      expandBtn.textContent = nextExpanded ? '收起清单内容 ▴' : `展开完整清单内容（共 ${lines} 行）▾`;
      return;
    }

    const toggleAllBtn = e.target.closest('[data-toggle-all-tools]');
    if (toggleAllBtn) {
      const keys = toggleAllBtn.dataset.toggleAllTools.split(',').filter(Boolean);
      const expandAll = toggleAllBtn.dataset.expandAll === '1';
      const wrap = toggleAllBtn.closest('.codex-wrap');
      keys.forEach((k) => {
        if (expandAll) state.expandedTools.add(k);
        else state.expandedTools.delete(k);
        const row = wrap?.querySelector(`.tool-row[data-tool-key="${CSS.escape(k)}"]`);
        if (row) row.classList.toggle('expanded', expandAll);
      });
      toggleAllBtn.dataset.expandAll = expandAll ? '0' : '1';
      toggleAllBtn.textContent = expandAll ? '收起输出' : '展开全部';
      return;
    }

    const toolHdr = e.target.closest('.tool-row-header');
    if (toolHdr) {
      const row = toolHdr.closest('.tool-row');
      const k = row?.dataset.toolKey;
      if (k) {
        if (state.expandedTools.has(k)) state.expandedTools.delete(k);
        else state.expandedTools.add(k);
        row.classList.toggle('expanded');
      }
    }
  });

  els.autoFollow.addEventListener('change', (e) => {
    state.autoFollow = Boolean(e.target.checked);
  });

  els.toggleSidebarBtn.addEventListener('click', () => {
    setSidebarOpen(els.sidebar.classList.contains('collapsed'));
  });

  els.backdrop.addEventListener('click', () => setSidebarOpen(false));

  els.envBanner?.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy-env]');
    if (copyBtn) {
      copyToClipboard(copyBtn.dataset.copyEnv, null);
      showToast('命令已复制，请粘贴到终端执行');
      return;
    }
    if (e.target.closest('[data-recheck-env]')) {
      showToast('正在重新检测本机 Codex 环境...');
      loadEnv(true);
      return;
    }
    if (e.target.closest('[data-open-settings]')) {
      openSettingsModal();
    }
  });

  els.openSettingsBtn.addEventListener('click', openSettingsModal);
  els.sidebarConfigBtn.addEventListener('click', openSettingsModal);
  els.closeSettingsBtn.addEventListener('click', closeSettingsModal);
  els.cancelSettingsBtn.addEventListener('click', closeSettingsModal);
  els.saveSettingsBtn.addEventListener('click', saveSettings);
  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal) closeSettingsModal();
  });

  [els.cfgEffortSeg, els.cfgReviewEffortSeg].forEach((seg) => {
    seg.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-val]');
      if (!btn || !state.draftConfig) return;
      state.draftConfig[seg.dataset.field] = btn.dataset.val;
      syncSegmented(seg, btn.dataset.val);
    });
  });

  els.cfgModelSelect.addEventListener('change', () => {
    if (els.cfgModelSelect.value) els.cfgModelCustom.value = '';
  });

  // 5 套精选配色方案切换与持久化
  function applyPreset(preset, persist = true) {
    const valid = ['graphite', 'obsidian', 'paper', 'frost', 'tokyo'];
    const next = valid.includes(preset) ? preset : 'graphite';
    document.documentElement.setAttribute('data-preset', next);
    els.themeMenu?.querySelectorAll('.theme-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === next);
    });
    if (persist) {
      try { localStorage.setItem(PRESET_KEY, next); } catch { /* ignore */ }
    }
  }

  try {
    const savedPreset = localStorage.getItem(PRESET_KEY);
    if (savedPreset) {
      applyPreset(savedPreset, false);
    } else {
      const hostDark = document.documentElement.getAttribute('data-theme') === 'dark';
      applyPreset(hostDark ? 'obsidian' : 'graphite', false);
    }
  } catch {
    applyPreset('graphite', false);
  }

  els.themeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    els.themeMenu?.classList.toggle('open');
  });

  els.themeMenu?.addEventListener('click', (e) => {
    const opt = e.target.closest('.theme-option[data-preset]');
    if (!opt) return;
    applyPreset(opt.dataset.preset, true);
    els.themeMenu.classList.remove('open');
  });

  document.addEventListener('click', (e) => {
    if (els.themeMenu?.classList.contains('open') && !e.target.closest('.theme-picker-wrap')) {
      els.themeMenu.classList.remove('open');
    }
  });

  els.refreshBtn.addEventListener('click', () => {
    els.refreshBtn.classList.remove('spinning');
    void els.refreshBtn.offsetWidth;
    els.refreshBtn.classList.add('spinning');
    state.sessionsEtag = '';
    state.detailEtag = '';
    loadConfig();
    loadEnv(true);
    fetchSessions(true);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.modal.classList.contains('open')) {
      closeSettingsModal();
    }
  });

  // 启动
  loadConfig();
  fetchSessions(true);
  setInterval(() => {
    fetchSessions(false);
    if (state.selectedId) fetchDetail(state.selectedId, false);
  }, 1500);
})();
