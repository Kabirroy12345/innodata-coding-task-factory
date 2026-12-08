let DATA = null;
let activeTaskId = 'task_001';
let activeFile = 'instruction.md';
let activeIdeMode = 'primary';
let ideWrap = false;
let cliAgent = 'oracle';

let logTaskId = 'task_001';
let logRunKey = 'final_oracle';
let logViewMode = 'single';

let pipeStage = 2;
let pipeMode = 'oracle';
let pipeTaskId = 'task_001';
let pipeReplayTimer = null;

let covMetric = 'tests';
let matrixDiffFilter = 'all';
let candStatusFilter = 'all';
let activeAstMod = 'src/click/testing.py';
let activeQcPreset = 'task_001';
let activeEtaProfile = 'spike';
let toastTimer = null;

const PINNED_SHA = 'cf19179e8e2fd54c601378cec9e0d21bb12b6fb1';

const TASK_ICONS = {
  task_001: '<svg class="inline-logo accent" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  task_002: '<svg class="inline-logo accent" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/></svg>',
  task_003: '<svg class="inline-logo accent" viewBox="0 0 24 24" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
  task_004: '<svg class="inline-logo accent" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/><circle cx="6" cy="12" r="2"/></svg>',
  task_005: '<svg class="inline-logo accent" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 17 8 12 12 15 16 7 21 11"/></svg>',
  task_006: '<svg class="inline-logo accent" viewBox="0 0 24 24" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="14" y2="12"/><line x1="4" y1="18" x2="18" y2="18"/></svg>',
  task_007: '<svg class="inline-logo accent" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  task_008: '<svg class="inline-logo accent" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
};

const FILE_ORDER = [
  'instruction.md',
  'task.toml',
  'environment/Dockerfile',
  'solution/solve.sh',
  'solution/solution.patch',
  'tests/test.sh',
  'tests/test_feature.py',
  'tests/fail_to_pass.json',
  'tests/pass_to_pass.json',
];

const VIEW_LABELS = {
  overview: 'Overview',
  tasks: 'Task Packages',
  logs: 'Harbor Trials',
  ast: 'AST & Discovery',
  playground: 'Interactive Sandbox',
};

const ETA_PROFILES = {
  spike: { title: 'Live Spike Dampening Curve (4.5s Spike at Step 3)', raw: [1.0, 1.2, 4.5, 1.1, 0.9, 1.0] },
  burst: { title: 'Bursty I/O Workload Curve (Steps 2 & 5 Spikes)', raw: [0.8, 3.6, 1.1, 0.9, 4.2, 1.0] },
  steady: { title: 'Steady Workload Curve (Low Variance)', raw: [1.1, 1.0, 1.2, 1.1, 1.0, 1.1] },
};

const PIPELINE_STAGES = [
  {
    oracleDesc: 'RepositoryAnalyzer auto-detects the language adapter, verifies clean detached Click 8.5.1 at cf19179, parses 17 modules with Python ast, calibrates task difficulty algorithmically, and checks minimal patches in isolated Git worktrees.',
    nopDesc: 'RepositoryAnalyzer verifies clean detached Click 8.5.1 at cf19179, confirms all proposed symbols are absent at baseline, and validates fail_to_pass + pass_to_pass test suites.',
    paths: ['src/click/*.py', 'tests/test_*.py', 'git apply --check'],
  },
  {
    oracleDesc: 'Container A builds from python:3.12-slim with editable Click cf19179. Under Oracle mode, Harbor runs /solution/solve.sh to apply solution.patch cleanly to /app/src. Hidden /tests/ files are never mounted here.',
    nopDesc: 'Container A builds from python:3.12-slim with untouched Click cf19179. Under NOP mode, no agent patch is applied — proving the baseline repository cannot pass new feature tests.',
    paths: ['/app/src/click/', '/solution/solve.sh (Oracle only)', 'No access to /tests/'],
  },
  {
    oracleDesc: 'After the agent phase exits, Harbor 0.25.0 reads artifacts = ["/app/src"] from task.toml and extracts the patched repository source tree into /logs/artifacts/app/src for Container B (CORR-2).',
    nopDesc: 'After the NOP phase exits, Harbor 0.25.0 extracts the untouched /app/src directory via artifacts = ["/app/src"] into /logs/artifacts/app/src for identical Container B verification.',
    paths: ['task.toml: artifacts = ["/app/src"]', '/logs/artifacts/app/src', 'SHA-256 matched'],
  },
  {
    oracleDesc: 'Container B starts fresh with verifier.environment_mode = "separate", syncs /logs/artifacts/app/src into /app/src, mounts tamper-proof /tests/, runs pytest -rA (all F2P + P2P pass), and writes 1 to reward.txt.',
    nopDesc: 'Container B starts fresh with verifier.environment_mode = "separate", syncs untouched /app/src, mounts /tests/, runs pytest -rA (F2P tests fail cleanly, 0 regression failures), and writes 0 to reward.txt.',
    paths: ['/tests/test.sh', '/app/tests/test_feature.py', '/logs/verifier/reward.txt'],
  },
];

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function diffTagClass(diff) {
  if (diff === 'easy') return 'pass';
  if (diff === 'hard') return 'warn';
  return 'accent';
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
  showToast(`Downloaded ${filename}`);
}

function updateBreadcrumb(viewName) {
  const bc = document.getElementById('topbar-breadcrumb');
  if (!bc) return;
  let label = VIEW_LABELS[viewName] || 'Overview';
  if (viewName === 'tasks') label = `Task Packages / ${activeTaskId} / ${activeFile}`;
  else if (viewName === 'logs') label = `Harbor Trials / ${logTaskId} (${logViewMode === 'compare' ? 'compare' : logRunKey.replace('_', ' ')})`;
  else if (viewName === 'ast') label = `AST & Discovery / ${activeAstMod.replace('src/click/', '')}`;
  bc.textContent = label;
}

function syncHash(viewName) {
  let target = `#${viewName}`;
  if (viewName === 'tasks') target = `#tasks/${activeTaskId}/${activeFile}`;
  else if (viewName === 'logs') target = `#logs/${logTaskId}/${logRunKey}`;
  if (window.location.hash !== target) {
    history.replaceState(null, '', target);
  }
}

function switchView(viewName, skipHash = false) {
  document.querySelectorAll('.nav-item').forEach(btn => {
    const isAct = btn.dataset.view === viewName;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', String(isAct));
  });
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
  updateBreadcrumb(viewName);
  if (!skipHash) syncHash(viewName);
  window.scrollTo({ top: 0 });
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

/* Safe HTML-tag-aware search highlight */
function highlightSearchInHtml(html, query) {
  if (!query) return { html, count: 0 };
  const re = new RegExp(escRegex(escHtml(query)), 'gi');
  let count = 0;
  const out = html.split(/(<[^>]+>)/g).map((seg, i) => {
    if (i % 2 === 1) return seg;
    return seg.replace(re, (m) => { count += 1; return `<mark class="find-hit">${m}</mark>`; });
  }).join('');
  return { html: out, count };
}

function highlightLine(rawLine, lang) {
  const esc = escHtml(rawLine);
  if (!rawLine.trim()) return esc;
  if (lang === 'python') {
    const re = /(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(def|class|return|import|from|as|if|elif|else|for|while|try|except|finally|with|raise|yield|lambda|None|True|False|and|or|not|in|is|pass|assert)\b|\b(\d+(?:\.\d+)?)\b/g;
    return esc.replace(re, (m, com, str, kw, num) => {
      if (com) return `<span class="tok-com">${com}</span>`;
      if (str) return `<span class="tok-str">${str}</span>`;
      if (kw) return `<span class="tok-kw">${kw}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      return m;
    });
  }
  if (lang === 'toml') {
    if (/^\s*#/.test(rawLine)) return `<span class="tok-com">${esc}</span>`;
    if (/^\s*\[.+\]\s*$/.test(rawLine)) return `<span class="tok-kw">${esc}</span>`;
    return esc.replace(/^(\s*[a-zA-Z0-9_.-]+)(\s*=\s*)(.*)$/, (_, k, eq, v) => {
      const hv = v.replace(/("(?:[^"\\]|\\.)*")|(\b(?:true|false|\d+(?:\.\d+)?)\b)/g, (m, s, n) => {
        if (s) return `<span class="tok-str">${s}</span>`;
        if (n) return `<span class="tok-num">${n}</span>`;
        return m;
      });
      return `<span class="tok-key">${k}</span>${eq}${hv}`;
    });
  }
  if (lang === 'shell') {
    if (/^\s*#/.test(rawLine)) return `<span class="tok-com">${esc}</span>`;
    const re = /("(?:[^"\\]|\\.)*"|'[^']*')|\b(if|then|else|fi|for|do|done|set|cd|mkdir|rm|cp|echo|exit|git|pytest|export)\b/g;
    return esc.replace(re, (m, str, kw) => {
      if (str) return `<span class="tok-str">${str}</span>`;
      if (kw) return `<span class="tok-kw">${kw}</span>`;
      return m;
    });
  }
  if (lang === 'docker') {
    if (/^\s*#/.test(rawLine)) return `<span class="tok-com">${esc}</span>`;
    return esc.replace(/^(\s*)(FROM|WORKDIR|RUN|COPY|ENV|CMD|ENTRYPOINT|ARG|EXPOSE)\b/, '$1<span class="tok-kw">$2</span>');
  }
  if (lang === 'json') {
    return esc.replace(/("(?:[^"\\]|\\.)*")(\s*:)?|\b(true|false|null|\d+(?:\.\d+)?)\b/g, (m, str, colon, num) => {
      if (str && colon) return `<span class="tok-key">${str}</span>${colon}`;
      if (str) return `<span class="tok-str">${str}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      return m;
    });
  }
  if (lang === 'markdown') {
    if (/^#{1,4}\s/.test(rawLine)) return `<span class="tok-kw">${esc}</span>`;
    return esc.replace(/(`[^`]+`)/g, '<span class="tok-key">$1</span>');
  }
  return esc;
}

function detectLang(fname) {
  if (fname.endsWith('.patch')) return 'diff';
  if (fname.endsWith('.py')) return 'python';
  if (fname.endsWith('.toml')) return 'toml';
  if (fname.endsWith('.sh')) return 'shell';
  if (fname.endsWith('.json')) return 'json';
  if (fname.endsWith('.md')) return 'markdown';
  if (fname.includes('Dockerfile')) return 'docker';
  return 'text';
}

function renderMarkdown(md) {
  const lines = md.split('\n');
  let html = '';
  let inList = false;
  let inCode = false;
  let codeBuf = [];

  const fmtInline = (s) => escHtml(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="mono">$1</code>');
  const closeList = () => { if (inList) { html += '</ul>'; inList = false; } };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      closeList();
      if (!inCode) { inCode = true; codeBuf = []; }
      else { html += `<pre><code>${escHtml(codeBuf.join('\n'))}</code></pre>`; inCode = false; }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }
    if (!line.trim()) { closeList(); continue; }
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) { closeList(); html += `<h${h[1].length}>${fmtInline(h[2])}</h${h[1].length}>`; continue; }
    const li = line.match(/^\s*[-*]\s+(.*)$/);
    if (li) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${fmtInline(li[1])}</li>`; continue; }
    closeList();
    html += `<p>${fmtInline(line)}</p>`;
  }
  closeList();
  if (inCode) html += `<pre><code>${escHtml(codeBuf.join('\n'))}</code></pre>`;
  return html;
}

function renderSplitDiff(patchText) {
  const lines = patchText.split('\n');
  const rows = [];
  let oldLn = 0, newLn = 0;
  let delBuf = [], addBuf = [];

  const flushBuffers = () => {
    const n = Math.max(delBuf.length, addBuf.length);
    for (let i = 0; i < n; i++) {
      const d = delBuf[i];
      const a = addBuf[i];
      rows.push(`<tr>
        <td class="sd-ln">${d ? d.ln : ''}</td>
        <td class="sd-code ${d ? 'sd-del' : 'sd-empty'}">${d ? escHtml(d.txt) : ''}</td>
        <td class="sd-ln">${a ? a.ln : ''}</td>
        <td class="sd-code ${a ? 'sd-add' : 'sd-empty'}">${a ? escHtml(a.txt) : ''}</td>
      </tr>`);
    }
    delBuf = []; addBuf = [];
  };

  for (const line of lines) {
    if (line.startsWith('diff ') || line.startsWith('index ') || line.startsWith('---') || line.startsWith('+++')) {
      flushBuffers();
      rows.push(`<tr class="sd-hunk"><td colspan="4">${escHtml(line)}</td></tr>`);
      continue;
    }
    const hm = line.match(/^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@(.*)$/);
    if (hm) {
      flushBuffers();
      oldLn = Number(hm[1]);
      newLn = Number(hm[2]);
      rows.push(`<tr class="sd-hunk"><td colspan="4">${escHtml(line)}</td></tr>`);
      continue;
    }
    if (line.startsWith('-')) {
      delBuf.push({ ln: oldLn++, txt: line.slice(1) });
    } else if (line.startsWith('+')) {
      addBuf.push({ ln: newLn++, txt: line.slice(1) });
    } else {
      flushBuffers();
      const txt = line.startsWith(' ') ? line.slice(1) : line;
      rows.push(`<tr>
        <td class="sd-ln">${oldLn ? oldLn++ : ''}</td>
        <td class="sd-code">${escHtml(txt)}</td>
        <td class="sd-ln">${newLn ? newLn++ : ''}</td>
        <td class="sd-code">${escHtml(txt)}</td>
      </tr>`);
    }
  }
  flushBuffers();
  return `<div class="split-diff-wrap"><table class="split-diff-table"><colgroup><col style="width:44px"/><col/><col style="width:44px"/><col/></colgroup><tbody>${rows.join('')}</tbody></table></div>`;
}

function durationSec(started, finished) {
  if (!started || !finished) return null;
  const s = Date.parse(started);
  const f = Date.parse(finished);
  if (Number.isNaN(s) || Number.isNaN(f)) return null;
  return Math.max(1, Math.round((f - s) / 1000));
}

function extractPytestSec(summary) {
  const m = String(summary || '').match(/in\s+([\d.]+)s/);
  return m ? parseFloat(m[1]) : 0;
}

function applyHashRoute() {
  const raw = (window.location.hash || '').replace(/^#/, '');
  if (!raw) return;
  const parts = raw.split('/');
  const v = parts[0];
  if (v === 'tasks' && parts[1] && DATA.tasks[parts[1]]) {
    activeTaskId = parts[1];
    const rest = parts.slice(2).join('/');
    if (rest && FILE_ORDER.includes(rest)) activeFile = rest;
    renderTaskExplorer();
    switchView('tasks', true);
  } else if (v === 'logs' && parts[1] && DATA.tasks[parts[1]]) {
    logTaskId = parts[1];
    if (parts[2] && ['final_oracle', 'final_nop', 'initial_oracle'].includes(parts[2])) logRunKey = parts[2];
    renderLogViewer();
    switchView('logs', true);
  } else if (v === 'playground') {
    switchView('playground', true);
    if (parts[1]) document.querySelector(`.pg-tab[data-pg="${parts[1]}"]`)?.click();
  } else if (VIEW_LABELS[v]) {
    switchView(v, true);
  }
}

function hydrateChromeCounters() {
  const s = DATA.meta.summary;
  const mut = DATA.meta.mutation_summary;
  const total = s.total_tasks;
  document.getElementById('nav-count-tasks').textContent = String(total);
  document.getElementById('nav-count-logs').textContent = String(s.total_trials);
  document.getElementById('nav-count-ast').textContent = String((DATA.repository_analysis.modules || []).length);
  document.getElementById('nav-count-sim').textContent = String(total);
  document.getElementById('rail-status-sub').textContent = `${s.oracle_passed}/${total} Oracle 1.0 · ${s.nop_passed}/${total} NOP 0.0`;
  document.getElementById('topbar-verified-lbl').textContent = `Harbor 0.25.0 · ${s.oracle_passed}/${total} Verified`;

  // Dynamic 5-cell Ledger Strip
  const segs = (n, cls) => Array.from({ length: n }, () => `<span class="seg ${cls}"></span>`).join('');
  document.getElementById('overview-ledger').innerHTML = `
    <div class="ledger-cell">
      <div class="ledger-top"><span class="ledger-label">Harbor Lint</span><span class="ledger-badge pass">PASS</span></div>
      <div class="ledger-val pass">${s.lint_passed} / ${total}</div>
      <div class="seg-bar" aria-hidden="true">${segs(total, 'pass')}</div>
      <div class="ledger-sub">schema ${escHtml(DATA.meta.schema_version)} · 0 warnings</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-top"><span class="ledger-label">Docker NOP</span><span class="ledger-badge warn">BASE</span></div>
      <div class="ledger-val">0.0</div>
      <div class="ratio-bar" aria-hidden="true"><span class="ratio-seg warn" style="width:18%;"></span><span class="ratio-seg pass" style="width:82%;"></span></div>
      <div class="ledger-sub">${s.total_f2p_tests} F2P fail · 0 reg fail</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-top"><span class="ledger-label">Docker Oracle</span><span class="ledger-badge pass">100%</span></div>
      <div class="ledger-val pass">${s.oracle_passed} / ${total}</div>
      <div class="ratio-bar" aria-hidden="true"><span class="ratio-seg pass" style="width:100%;"></span></div>
      <div class="ledger-sub">${s.total_f2p_tests} F2P + ${s.total_regression_tests.toLocaleString()} reg pass</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-top"><span class="ledger-label">AST Mutants Killed</span><span class="ledger-badge accent">MUTATION</span></div>
      <div class="ledger-val pass">${mut ? mut.overall_mutation_score.toFixed(1) + '%' : '—'}</div>
      <div class="ratio-bar" aria-hidden="true"><span class="ratio-seg accent" style="width:${mut ? mut.overall_mutation_score : 0}%;"></span></div>
      <div class="ledger-sub">${mut ? `${mut.total_killed}/${mut.total_mutants} mutants killed` : 'Pending audit'}</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-top"><span class="ledger-label">Factory &amp; SHA-256</span><span class="ledger-badge pass">${DATA.meta.factory_tests_passed}/${DATA.meta.factory_tests_total}</span></div>
      <div class="ledger-val">${s.checksums_matched} / ${total}</div>
      <div class="seg-bar" aria-hidden="true">${segs(total, 'accent')}</div>
      <div class="ledger-sub">NOP == Oracle SHA-256</div>
    </div>
  `;
}

async function init() {
  const res = await fetch('data.json');
  if (!res.ok) throw new Error(`HTTP ${res.status} loading data.json`);
  DATA = await res.json();

  document.getElementById('btn-copy-sha').onclick = async () => {
    try { await navigator.clipboard?.writeText(PINNED_SHA); } catch {}
    showToast(`Copied baseline SHA ${PINNED_SHA.slice(0, 12)}...`);
  };

  hydrateChromeCounters();
  renderOverview();
  renderTaskExplorer();
  renderLogViewer();
  renderAstAndCandidates();
  initPlayground();
  initCommandPalette();
  initKeyboardShortcuts();

  applyHashRoute();
  window.addEventListener('hashchange', applyHashRoute);
  if (!window.location.hash) updateBreadcrumb('overview');
}

/* ==================== VIEW 1: OVERVIEW ==================== */
function renderOverview() {
  document.getElementById('btn-jump-tasks').onclick = () => switchView('tasks');
  document.getElementById('btn-jump-playground').onclick = () => switchView('playground');

  const tasksArr = Object.values(DATA.tasks);
  const s = DATA.meta.summary;

  // Populate pipeline task selector dynamically
  const pipeSel = document.getElementById('pipe-task-select');
  pipeSel.innerHTML = tasksArr.map(t =>
    `<option value="${t.task_id}">${t.task_id} · ${escHtml(t.title.slice(0, 28))}${t.title.length > 28 ? '…' : ''}</option>`
  ).join('');
  pipeSel.value = pipeTaskId;

  const stopReplay = () => {
    if (pipeReplayTimer) {
      clearInterval(pipeReplayTimer);
      pipeReplayTimer = null;
      const btn = document.getElementById('btn-pipe-replay');
      if (btn) btn.innerHTML = '&#9654; Replay Run';
    }
  };

  const renderPipe = () => {
    const isOracle = pipeMode === 'oracle';
    const task = DATA.tasks[pipeTaskId] || tasksArr[0];
    const runMeta = isOracle ? task.final_oracle : task.final_nop;
    const modsShort = (task.patch_meta.modified_files || []).map(f => f.split('/').pop()).join(', ');
    const kb = ((task.patch_meta.patch_bytes || 0) / 1024).toFixed(1);

    document.querySelectorAll('#pipe-mode-toggle .seg-toggle-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === pipeMode);
    });
    document.querySelectorAll('#pipeline-steps .pipe-step').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.stage) === pipeStage);
    });
    document.querySelectorAll('#arch-svg .arch-node').forEach(g => {
      g.classList.toggle('active', Number(g.dataset.node) === pipeStage);
    });
    document.querySelectorAll('#arch-svg .arch-edge').forEach(edge => {
      const eIdx = Number(edge.dataset.edge);
      edge.classList.remove('active', 'passed');
      if (eIdx < pipeStage) {
        edge.classList.add('passed');
        edge.setAttribute('marker-end', 'url(#arrow-pass)');
      } else if (eIdx === pipeStage) {
        edge.classList.add('active');
        edge.setAttribute('marker-end', 'url(#arrow-active)');
      } else {
        edge.setAttribute('marker-end', 'url(#arrow-muted)');
      }
    });

    document.getElementById('svg-stage0-sub').textContent = `Target: ${modsShort.slice(0, 22)}`;
    document.getElementById('svg-stage0-chip').textContent = `patch ${kb} KB · ${task.difficulty}`;
    document.getElementById('svg-stage1-sub').textContent = isOracle ? `solve.sh patches ${modsShort.split(',')[0]}` : 'Untouched baseline cf19179';
    document.getElementById('svg-stage3-sub').textContent = `${runMeta.feature_tests_passed} F2P + ${runMeta.regression_tests_passed} P2P pass`;

    const rBg = document.getElementById('svg-reward-bg');
    const rTxt = document.getElementById('svg-reward-txt');
    rBg.classList.toggle('pass', isOracle);
    rBg.classList.toggle('warn', !isOracle);
    rTxt.classList.toggle('pass', isOracle);
    rTxt.classList.toggle('warn', !isOracle);
    rTxt.textContent = isOracle ? 'reward.txt → 1.0 PASS' : 'reward.txt → 0.0 BASE';

    const st = PIPELINE_STAGES[pipeStage];
    const desc = isOracle ? st.oracleDesc : st.nopDesc;
    document.getElementById('pipeline-detail').innerHTML = `
      <span style="max-width:68ch;text-wrap:pretty;">${escHtml(desc)}</span>
      <span style="display:flex;gap:6px;flex-wrap:wrap;">${st.paths.map(p => `<code>${escHtml(p)}</code>`).join('')}</span>
    `;

    const consoleStageLines = [
      `$ factory synthesize --task ${task.task_id} --target ${modsShort} → patch ${kb} KB (${task.difficulty}, score ${task.complexity_score})`,
      isOracle
        ? `$ docker exec container-a /solution/solve.sh → git apply solution.patch (${modsShort}) [exit 0]`
        : `$ docker exec container-a nop-agent → /app/src left untouched at cf19179 [exit 0]`,
      `$ harbor artifacts extract /app/src → /logs/artifacts/app/src (SHA-256 ${task.checksum.slice(0, 12)}...)`,
      `$ docker exec container-b /tests/test.sh → ${runMeta.pytest_summary} → reward.txt = ${runMeta.reward.toFixed(1)}`,
    ];
    document.getElementById('pipe-live-console').innerHTML = `
      <div class="pipe-console-line">
        <span class="tag ${isOracle ? 'pass' : 'warn'}">${task.task_id} · ${runMeta.trial_name}</span>
        <span>${escHtml(consoleStageLines[pipeStage])}</span>
      </div>
      <button type="button" class="btn sm" id="btn-pipe-open-log">Inspect Full Log &rarr;</button>
    `;
    document.getElementById('btn-pipe-open-log').onclick = () => {
      logTaskId = task.task_id;
      logRunKey = isOracle ? 'final_oracle' : 'final_nop';
      logViewMode = 'single';
      renderLogViewer();
      switchView('logs');
    };
  };

  pipeSel.onchange = (e) => { pipeTaskId = e.target.value; renderPipe(); };
  document.querySelectorAll('#pipeline-steps .pipe-step').forEach(b => {
    b.onclick = () => { stopReplay(); pipeStage = Number(b.dataset.stage); renderPipe(); };
  });
  document.querySelectorAll('#arch-svg .arch-node').forEach(g => {
    g.onclick = () => { stopReplay(); pipeStage = Number(g.dataset.node); renderPipe(); };
    g.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopReplay(); pipeStage = Number(g.dataset.node); renderPipe(); }
    };
  });
  document.querySelectorAll('#pipe-mode-toggle .seg-toggle-btn').forEach(b => {
    b.onclick = () => { pipeMode = b.dataset.mode; renderPipe(); };
  });
  document.getElementById('btn-pipe-next').onclick = () => {
    stopReplay();
    pipeStage = (pipeStage + 1) % PIPELINE_STAGES.length;
    renderPipe();
  };
  document.getElementById('btn-pipe-replay').onclick = () => {
    if (pipeReplayTimer) { stopReplay(); return; }
    const btn = document.getElementById('btn-pipe-replay');
    btn.innerHTML = '&#10074;&#10074; Pause';
    pipeStage = 0;
    renderPipe();
    pipeReplayTimer = setInterval(() => {
      if (pipeStage >= PIPELINE_STAGES.length - 1) { stopReplay(); return; }
      pipeStage += 1;
      renderPipe();
    }, 900);
  };
  renderPipe();

  // Chart 1: Multi-metric Benchmark Comparison (Tests / Patch KB / Runtime / Mutants)
  const renderCoverageChart = () => {
    document.querySelectorAll('#cov-metric-toggle .seg-toggle-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.metric === covMetric);
    });
    const covEl = document.getElementById('chart-coverage');
    if (covMetric === 'tests') {
      const maxTotal = Math.max(...tasksArr.map(t => (t.final_oracle.feature_tests_passed || 0) + (t.final_oracle.regression_tests_passed || 0)), 1);
      covEl.innerHTML = `<div class="cov-list">${tasksArr.map(t => {
        const f2p = t.final_oracle.feature_tests_passed || 0;
        const reg = t.final_oracle.regression_tests_passed || 0;
        const f2pPct = Math.max(8, Math.round((f2p / maxTotal) * 100));
        const regPct = Math.max(8, Math.round((reg / maxTotal) * 100));
        const kb = ((t.patch_meta.patch_bytes || 0) / 1024).toFixed(1);
        const pt = extractPytestSec(t.final_oracle.pytest_summary).toFixed(2) + 's';
        return `
          <button type="button" class="cov-row" data-cov-task="${t.task_id}">
            <div class="cov-head">
              <span class="cov-id">${t.task_id} · <span style="font-family:var(--sans);font-weight:500;color:var(--ink-secondary);">${escHtml(t.title)}</span></span>
              <span class="cov-meta">${f2p} F2P + ${reg} reg · ${kb} KB · ${pt}</span>
            </div>
            <div class="cov-track">
              <span class="cov-fill-f2p" style="width:${Math.min(f2pPct, 18)}%;"></span>
              <span class="cov-fill-reg" style="width:${Math.min(regPct, 82)}%;"></span>
            </div>
          </button>
        `;
      }).join('')}</div>`;
    } else if (covMetric === 'patch') {
      const maxB = Math.max(...tasksArr.map(t => t.patch_meta.patch_bytes || 0), 1);
      covEl.innerHTML = `<div class="cov-list">${tasksArr.map(t => {
        const bytes = t.patch_meta.patch_bytes || 0;
        const pct = Math.max(10, Math.round((bytes / maxB) * 100));
        return `
          <button type="button" class="cov-row" data-cov-task="${t.task_id}">
            <div class="cov-head">
              <span class="cov-id">${t.task_id} · <span style="font-family:var(--sans);font-weight:500;color:var(--ink-secondary);">${escHtml(t.title)}</span></span>
              <span class="cov-meta">${(bytes / 1024).toFixed(2)} KB (${bytes} B)</span>
            </div>
            <div class="cov-track"><span class="cov-fill-f2p" style="width:${pct}%;border-radius:4px;"></span></div>
          </button>
        `;
      }).join('')}</div>`;
    } else if (covMetric === 'runtime') {
      const maxS = Math.max(...tasksArr.map(t => extractPytestSec(t.final_oracle.pytest_summary)), 0.1);
      covEl.innerHTML = `<div class="cov-list">${tasksArr.map(t => {
        const sec = extractPytestSec(t.final_oracle.pytest_summary);
        const pct = Math.max(8, Math.round((sec / maxS) * 100));
        return `
          <button type="button" class="cov-row" data-cov-task="${t.task_id}">
            <div class="cov-head">
              <span class="cov-id">${t.task_id} · <span style="font-family:var(--sans);font-weight:500;color:var(--ink-secondary);">${escHtml(t.title)}</span></span>
              <span class="cov-meta">${sec.toFixed(2)}s Oracle pytest · ${t.final_oracle.regression_tests_passed + t.final_oracle.feature_tests_passed} tests</span>
            </div>
            <div class="cov-track"><span class="cov-fill-reg" style="width:${pct}%;border-radius:4px;"></span></div>
          </button>
        `;
      }).join('')}</div>`;
    } else {
      covEl.innerHTML = `<div class="cov-list">${tasksArr.map(t => {
        const m = t.mutation;
        const sc = m ? m.mutation_score : 0;
        const cls = sc >= 80 ? 'pass' : (sc >= 60 ? 'accent' : 'warn');
        return `
          <button type="button" class="cov-row" data-cov-task="${t.task_id}">
            <div class="cov-head">
              <span class="cov-id">${t.task_id} · <span style="font-family:var(--sans);font-weight:500;color:var(--ink-secondary);">${escHtml(t.title)}</span></span>
              <span class="cov-meta">${m ? `${m.killed}/${m.total_mutants} killed (${sc.toFixed(1)}%)` : 'n/a'}</span>
            </div>
            <div class="cov-track"><span class="proof-fill ${cls}" style="width:${Math.max(8, sc)}%;"></span></div>
          </button>
        `;
      }).join('')}</div>`;
    }
    covEl.querySelectorAll('[data-cov-task]').forEach(btn => {
      btn.onclick = () => { activeTaskId = btn.dataset.covTask; renderTaskExplorer(); switchView('tasks'); };
    });
  };
  document.querySelectorAll('#cov-metric-toggle .seg-toggle-btn').forEach(b => {
    b.onclick = () => { covMetric = b.dataset.metric; renderCoverageChart(); };
  });
  renderCoverageChart();

  // Chart 2: Reward Progression Matrix (Dynamic for all 8 tasks)
  document.getElementById('prog-chart-sub').textContent = `${s.total_trials} sequential Docker trials · 0 exceptions · click any badge for raw log`;
  document.getElementById('prog-verified-tag').textContent = `${s.oracle_passed}/${s.total_tasks} Verified`;
  const progEl = document.getElementById('chart-progression');
  progEl.innerHTML = `
    <table class="prog-table">
      <thead>
        <tr><th>Task</th><th>Final NOP</th><th>Pre-CORR-2</th><th>Final Oracle</th><th>Trial</th></tr>
      </thead>
      <tbody>
        ${tasksArr.map(t => {
          const sec = durationSec(t.final_oracle.started_at, t.final_oracle.finished_at);
          const preCell = t.initial_oracle
            ? `<button type="button" class="prog-btn fail" data-prog-task="${t.task_id}" data-prog-run="initial_oracle">0.0 BUG</button>`
            : `<span class="mono" style="font-size:11px;color:var(--ink-muted);" title="Authored after CORR-2 fix">post-CORR-2</span>`;
          return `
            <tr>
              <td><code class="mono">${t.task_id}</code></td>
              <td><button type="button" class="prog-btn warn" data-prog-task="${t.task_id}" data-prog-run="final_nop">0.0 BASE</button></td>
              <td>${preCell}</td>
              <td><button type="button" class="prog-btn pass" data-prog-task="${t.task_id}" data-prog-run="final_oracle">1.0 PASS</button></td>
              <td class="mono" style="color:var(--ink-muted);font-size:11.5px;">${sec ? sec + 's' : '—'}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;
  progEl.querySelectorAll('[data-prog-task]').forEach(btn => {
    btn.onclick = () => {
      logTaskId = btn.dataset.progTask;
      logRunKey = btn.dataset.progRun;
      logViewMode = 'single';
      renderLogViewer();
      switchView('logs');
    };
  });

  // 3-Column Quality Proof Strip
  // Card A: Difficulty & Task-Type Calibration
  const dc = s.difficulty_counts || {};
  const tc = s.task_type_counts || {};
  const tot = Math.max(s.total_tasks, 1);
  document.getElementById('card-difficulty').innerHTML = `
    <div class="proof-list">
      ${[
        ['Easy (< 38 complexity)', dc.easy || 0, 'pass'],
        ['Medium (38–71 complexity)', dc.medium || 0, 'accent'],
        ['Hard (≥ 72 complexity)', dc.hard || 0, 'warn'],
      ].map(([lbl, cnt, cls]) => `
        <div class="proof-row">
          <div class="proof-head"><span class="proof-lbl">${lbl}</span><span class="proof-val">${cnt} / ${s.total_tasks} tasks</span></div>
          <div class="proof-track"><div class="proof-fill ${cls}" style="width:${Math.round((cnt / tot) * 100)}%;"></div></div>
        </div>
      `).join('')}
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;padding-top:8px;border-top:1px solid var(--border);">
        ${Object.entries(tc).map(([k, v]) => `<span class="tag">${escHtml(k)}: ${v}</span>`).join('')}
        <span class="tag accent">${(s.modules_covered || []).length} Click modules covered</span>
      </div>
    </div>
  `;

  // Card B: AST Patch Mutation Audit
  const ms = DATA.meta.mutation_summary;
  document.getElementById('mut-overall-tag').textContent = ms ? `${ms.total_killed}/${ms.total_mutants} · ${ms.overall_mutation_score.toFixed(1)}%` : 'n/a';
  document.getElementById('card-mutation').innerHTML = `
    <div class="proof-list">
      ${tasksArr.map(t => {
        const m = t.mutation;
        const sc = m ? m.mutation_score : 0;
        const cls = sc >= 80 ? 'pass' : (sc >= 60 ? 'accent' : 'warn');
        return `
          <div class="proof-row">
            <div class="proof-head">
              <span class="proof-lbl mono">${t.task_id}</span>
              <span class="proof-val">${m ? `${m.killed}/${m.total_mutants} killed (${sc.toFixed(0)}%)` : '—'}</span>
            </div>
            <div class="proof-track"><div class="proof-fill ${cls}" style="width:${Math.max(4, sc)}%;"></div></div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  // Card C: Multi-Repository Adapter Layer
  const adapters = DATA.meta.adapters || [];
  document.getElementById('card-adapters').innerHTML = `
    <div class="proof-list">
      ${adapters.map(a => `
        <div class="adapter-item">
          <div class="adapter-top">
            <span>${escHtml(a.name)}</span>
            <span class="tag ${a.language === 'python' ? 'pass' : 'accent'}">${escHtml(a.language)}</span>
          </div>
          <div class="adapter-meta">Image: ${escHtml(a.base_image)} · Runner: ${escHtml(a.test_framework)}</div>
          <div class="adapter-meta">Targets: ${escHtml((a.example_repos || []).join(', '))} · Sync: ${escHtml((a.artifact_paths || []).join(', '))}</div>
        </div>
      `).join('')}
    </div>
  `;

  // Sortable, Filterable & Searchable Validation Matrix
  const renderMatrix = () => {
    const q = (document.getElementById('matrix-search').value || '').trim().toLowerCase();
    const sortBy = document.getElementById('matrix-sort').value;
    const filtered = tasksArr.filter(t => {
      if (matrixDiffFilter !== 'all' && t.difficulty !== matrixDiffFilter) return false;
      return !q || (t.task_id + ' ' + t.title + ' ' + t.difficulty + ' ' + t.task_type + ' ' + (t.tags || []).join(' ')).toLowerCase().includes(q);
    });
    filtered.sort((a, b) => {
      if (sortBy === 'complexity') return (b.complexity_score || 0) - (a.complexity_score || 0);
      if (sortBy === 'f2p') return (b.final_oracle.feature_tests_passed || 0) - (a.final_oracle.feature_tests_passed || 0);
      if (sortBy === 'reg') return (b.final_oracle.regression_tests_passed || 0) - (a.final_oracle.regression_tests_passed || 0);
      if (sortBy === 'mutation') return ((b.mutation?.mutation_score || 0) - (a.mutation?.mutation_score || 0));
      if (sortBy === 'patch') return (b.patch_meta.patch_bytes || 0) - (a.patch_meta.patch_bytes || 0);
      return a.task_id.localeCompare(b.task_id);
    });

    const tbody = document.getElementById('matrix-tbody');
    tbody.innerHTML = '';
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="9" style="color:var(--ink-muted);">No matching tasks.</td></tr>';
      return;
    }
    filtered.forEach(t => {
      const fn = t.final_nop;
      const fo = t.final_oracle;
      const mut = t.mutation;
      const mutCls = mut && mut.mutation_score >= 80 ? 'pass' : (mut && mut.mutation_score >= 60 ? 'accent' : 'warn');
      const tr = document.createElement('tr');
      tr.className = 'clickable';
      tr.innerHTML = `
        <td><code class="mono">${t.task_id}</code></td>
        <td style="font-weight:600;">${escHtml(t.title)}</td>
        <td><span class="tag ${diffTagClass(t.difficulty)}" title="Score ${t.complexity_score} · ${t.task_type}">${escHtml(t.difficulty)}</span></td>
        <td><span class="tag pass"><span class="status-dot pass"></span>PASS</span></td>
        <td><span class="tag warn">${fn.reward.toFixed(1)}</span></td>
        <td><span class="tag pass">${fo.reward.toFixed(1)}</span></td>
        <td><span class="tag ${mutCls}">${mut ? `${mut.killed}/${mut.total_mutants}` : '—'}</span></td>
        <td style="font-family:var(--mono);font-size:11.5px;color:var(--pass);">${escHtml(fo.pytest_summary)}</td>
        <td style="white-space:nowrap;">
          <button class="btn sm" data-inspect="${t.task_id}">Files</button>
          <button class="btn sm" data-log="${t.task_id}">Logs</button>
          <a class="btn sm" href="${t.download_url}" download data-dl="1">.zip</a>
        </td>
      `;
      tr.addEventListener('click', (e) => {
        if (e.target.dataset.dl) { e.stopPropagation(); return; }
        if (e.target.dataset.log) {
          logTaskId = e.target.dataset.log;
          renderLogViewer();
          switchView('logs');
        } else {
          activeTaskId = t.task_id;
          renderTaskExplorer();
          switchView('tasks');
        }
      });
      tbody.appendChild(tr);
    });
  };
  document.querySelectorAll('#matrix-diff-chips .filter-chip').forEach(btn => {
    btn.onclick = () => {
      matrixDiffFilter = btn.dataset.mdiff;
      document.querySelectorAll('#matrix-diff-chips .filter-chip').forEach(x => x.classList.toggle('active', x === btn));
      renderMatrix();
    };
  });
  document.getElementById('matrix-search').oninput = renderMatrix;
  document.getElementById('matrix-sort').onchange = renderMatrix;
  renderMatrix();

  // Audit Cards
  document.getElementById('corrections-grid').innerHTML = (DATA.meta.corrections || []).map(c => `
    <article class="audit-card">
      <div class="audit-card-head">
        <h3>${escHtml(c.id)} · ${c.id === 'CORR-1' ? 'Baseline Pytest Collection Errors' : 'Separate-Verifier Artifact Handoff'}</h3>
        <span class="tag pass"><span class="status-dot pass"></span>Resolved</span>
      </div>
      <div class="audit-steps">
        <div class="audit-step"><span class="audit-dot obs">1</span><div><div class="audit-step-lbl">Observed Issue</div><div class="audit-step-txt">${escHtml(c.issue)}</div></div></div>
        <div class="audit-step"><span class="audit-dot fix">2</span><div><div class="audit-step-lbl">Fix Applied</div><div class="audit-step-txt">${escHtml(c.fix)}</div></div></div>
        <div class="audit-step"><span class="audit-dot ver">3</span><div><div class="audit-step-lbl">Verification</div><div class="audit-step-txt">${escHtml(c.verification)}</div></div></div>
      </div>
    </article>
  `).join('');
}

/* ==================== VIEW 2: TASK EXPLORER (ADVANCED LIGHT IDE) ==================== */
function renderTaskExplorer() {
  const listEl = document.getElementById('explorer-task-list');
  listEl.innerHTML = '';
  Object.values(DATA.tasks).forEach(t => {
    const btn = document.createElement('button');
    btn.className = `task-row-btn ${t.task_id === activeTaskId ? 'active' : ''}`;
    const modShort = (t.patch_meta.modified_files || [])[0]?.split('/').pop() || 'click';
    btn.innerHTML = `
      <div class="task-row-id">
        <span class="task-id-lockup">${TASK_ICONS[t.task_id] || ''}${t.task_id}</span>
        <span class="tag ${diffTagClass(t.difficulty)}" style="font-size:10px;padding:1px 6px;">${escHtml(t.difficulty)}</span>
      </div>
      <div class="task-row-title">${escHtml(t.title)}</div>
      <div class="task-row-foot">
        <span>${escHtml(modShort)}</span>
        <span>${t.final_oracle.feature_tests_passed} F2P · ${((t.patch_meta.patch_bytes || 0) / 1024).toFixed(1)} KB</span>
      </div>
    `;
    btn.addEventListener('click', () => { activeTaskId = t.task_id; activeIdeMode = 'primary'; renderTaskExplorer(); });
    listEl.appendChild(btn);
  });

  const task = DATA.tasks[activeTaskId];
  document.getElementById('exp-title').textContent = `${task.task_id} — ${task.title}`;
  document.getElementById('exp-meta').innerHTML =
    `SHA-256 <code class="mono">${task.checksum.slice(0, 14)}</code> · ` +
    `Calibrated: <code class="mono">${escHtml(task.difficulty)} (${task.complexity_score}) · ${escHtml(task.task_type)}</code> · ` +
    `Modified: <code class="mono">${(task.patch_meta.modified_files || []).join(', ')}</code>`;
  document.getElementById('btn-download-zip').href = task.download_url;
  document.getElementById('btn-open-logs').onclick = () => {
    logTaskId = activeTaskId;
    renderLogViewer();
    switchView('logs');
  };

  const updateCli = () => {
    const cmd = `harbor run -p tasks/${activeTaskId} -a ${cliAgent}`;
    document.getElementById('exp-harbor-cmd').textContent = cmd;
    document.querySelectorAll('#cli-agent-toggle .seg-toggle-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.cliAgent === cliAgent);
    });
    document.getElementById('btn-copy-cli').onclick = async () => {
      try { await navigator.clipboard?.writeText(cmd); } catch {}
      const b = document.getElementById('btn-copy-cli');
      b.textContent = 'Copied';
      showToast(`Copied: ${cmd}`);
      setTimeout(() => b.textContent = 'Copy CLI', 1200);
    };
  };
  document.querySelectorAll('#cli-agent-toggle .seg-toggle-btn').forEach(b => {
    b.onclick = () => { cliAgent = b.dataset.cliAgent; updateCli(); };
  });
  updateCli();

  const tabsEl = document.getElementById('explorer-file-tabs');
  tabsEl.innerHTML = '';
  FILE_ORDER.forEach(fname => {
    const tb = document.createElement('button');
    tb.className = `tab-btn ${fname === activeFile ? 'active' : ''}`;
    tb.textContent = fname;
    tb.addEventListener('click', () => {
      activeFile = fname;
      activeIdeMode = 'primary';
      document.getElementById('ide-find').value = '';
      renderTaskExplorer();
    });
    tabsEl.appendChild(tb);
  });

  const content = task.files[activeFile] || '';
  const lines = content.split('\n');
  const lang = detectLang(activeFile);
  document.getElementById('exp-file-path').textContent = `${activeTaskId}/${activeFile}`;

  const statsEl = document.getElementById('exp-file-stats');
  if (lang === 'diff') {
    const adds = lines.filter(l => l.startsWith('+') && !l.startsWith('+++')).length;
    const dels = lines.filter(l => l.startsWith('-') && !l.startsWith('---')).length;
    statsEl.innerHTML = `<span class="diffstat-add">+${adds}</span><span class="diffstat-del">-${dels}</span><span>${lines.length} lines · ${content.length} B</span>`;
  } else {
    statsEl.innerHTML = `<span>${lang.toUpperCase()}</span><span>${lines.length} lines · ${content.length} B</span>`;
  }

  const modeWrap = document.getElementById('ide-mode-toggle');
  const btnA = document.getElementById('btn-ide-mode-a');
  const btnB = document.getElementById('btn-ide-mode-b');
  if (lang === 'diff') {
    modeWrap.hidden = false;
    btnA.textContent = 'Unified';
    btnB.textContent = 'Side-by-Side';
  } else if (lang === 'markdown') {
    modeWrap.hidden = false;
    btnA.textContent = 'Source';
    btnB.textContent = 'Rendered';
  } else {
    modeWrap.hidden = true;
    activeIdeMode = 'primary';
  }

  const renderCodeBody = () => {
    btnA.classList.toggle('active', activeIdeMode === 'primary');
    btnB.classList.toggle('active', activeIdeMode === 'secondary');
    const q = (document.getElementById('ide-find').value || '').trim();
    const box = document.getElementById('explorer-code-box');
    box.classList.toggle('wrap-on', ideWrap);
    box.classList.toggle('md-preview', lang === 'markdown' && activeIdeMode === 'secondary');

    let rawHtml = '';
    if (lang === 'markdown' && activeIdeMode === 'secondary') {
      rawHtml = renderMarkdown(content);
    } else if (lang === 'diff' && activeIdeMode === 'secondary') {
      rawHtml = renderSplitDiff(content);
    } else if (lang === 'diff') {
      rawHtml = lines.map((line, i) => {
        const ln = `<span class="ln">${i + 1}</span>`;
        if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ') || line.startsWith('@@')) {
          return `<span class="diff-line diff-hdr">${ln}${escHtml(line)}</span>`;
        }
        if (line.startsWith('+')) return `<span class="diff-line diff-add">${ln}${escHtml(line)}</span>`;
        if (line.startsWith('-')) return `<span class="diff-line diff-del">${ln}${escHtml(line)}</span>`;
        return `<span class="diff-line">${ln}${escHtml(line)}</span>`;
      }).join('');
    } else {
      rawHtml = lines.map((line, i) =>
        `<span class="code-line"><span class="ln">${i + 1}</span>${highlightLine(line, lang)}</span>`
      ).join('');
    }

    if (q) {
      const res = highlightSearchInHtml(rawHtml, q);
      box.innerHTML = res.html;
      document.getElementById('ide-find-count').textContent = `${res.count} hit${res.count === 1 ? '' : 's'}`;
    } else {
      box.innerHTML = rawHtml;
      document.getElementById('ide-find-count').textContent = '';
    }
  };

  btnA.onclick = () => { activeIdeMode = 'primary'; renderCodeBody(); };
  btnB.onclick = () => { activeIdeMode = 'secondary'; renderCodeBody(); };
  document.getElementById('ide-find').oninput = renderCodeBody;
  const wrapBtn = document.getElementById('btn-ide-wrap');
  wrapBtn.classList.toggle('active', ideWrap);
  wrapBtn.setAttribute('aria-pressed', String(ideWrap));
  wrapBtn.onclick = () => {
    ideWrap = !ideWrap;
    wrapBtn.classList.toggle('active', ideWrap);
    wrapBtn.setAttribute('aria-pressed', String(ideWrap));
    renderCodeBody();
  };
  renderCodeBody();

  document.getElementById('btn-copy-file').onclick = async () => {
    try { await navigator.clipboard?.writeText(content); } catch {}
    const b = document.getElementById('btn-copy-file');
    b.textContent = 'Copied';
    showToast(`Copied ${activeTaskId}/${activeFile}`);
    setTimeout(() => b.textContent = 'Copy', 1200);
  };

  if (document.getElementById('view-tasks').classList.contains('active')) {
    updateBreadcrumb('tasks');
    syncHash('tasks');
  }
}

/* ==================== VIEW 3: HARBOR TRIALS (SINGLE + COMPARE) ==================== */
function formatLogLines(rawLog) {
  return rawLog.split('\n').map((line, idx) => {
    const e = escHtml(line);
    const ln = `<span class="ln">${idx + 1}</span>`;
    if (line.startsWith('FAILED ') || line.includes('E   ')) return `<span class="code-line">${ln}<span class="log-fail">${e}</span></span>`;
    if (line.startsWith('PASSED ')) return `<span class="code-line">${ln}<span class="log-pass">${e}</span></span>`;
    if (line.startsWith('SKIPPED ')) return `<span class="code-line">${ln}<span class="log-skip">${e}</span></span>`;
    if (line.startsWith('===') && (line.includes('passed') || line.includes('failed'))) return `<span class="code-line">${ln}<span class="log-sum">${e}</span></span>`;
    return `<span class="code-line">${ln}${e}</span>`;
  }).join('');
}

function renderLogViewer() {
  const tBtns = document.getElementById('log-task-buttons');
  tBtns.innerHTML = '';
  Object.keys(DATA.tasks).forEach(tid => {
    const b = document.createElement('button');
    b.className = `btn sm ${tid === logTaskId ? 'active' : ''}`;
    b.textContent = tid;
    b.addEventListener('click', () => { logTaskId = tid; renderLogViewer(); });
    tBtns.appendChild(b);
  });

  document.querySelectorAll('#log-view-toggle .seg-toggle-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.lmode === logViewMode);
    b.onclick = () => { logViewMode = b.dataset.lmode; renderLogViewer(); };
  });

  const task = DATA.tasks[logTaskId];
  const hasInitial = Boolean(task.initial_oracle && task.logs.initial_oracle);
  if (logRunKey === 'initial_oracle' && !hasInitial) {
    logRunKey = 'final_oracle';
  }
  const initBtn = document.getElementById('btn-run-initial');
  initBtn.disabled = !hasInitial;
  initBtn.title = hasInitial ? 'Inspect pre-CORR-2 Oracle trial' : 'Authored post-CORR-2 (no pre-fix bug)';

  const isCmp = logViewMode === 'compare';
  document.getElementById('log-single-panel').hidden = isCmp;
  document.getElementById('log-compare-panel').hidden = !isCmp;
  document.getElementById('log-run-buttons').hidden = isCmp;
  document.getElementById('log-compare-controls').hidden = !isCmp;

  document.querySelectorAll('#log-run-buttons .btn').forEach(b => {
    b.classList.toggle('active', b.dataset.run === logRunKey);
    b.onclick = () => { if (!b.disabled) { logRunKey = b.dataset.run; renderLogViewer(); } };
  });

  const runMeta = task[logRunKey] || task.final_oracle;
  const rawLog = task.logs[logRunKey] || '';
  const checksumMatch = task.final_nop.task_checksum === task.final_oracle.task_checksum;
  const dur = durationSec(runMeta.started_at, runMeta.finished_at);

  document.getElementById('log-meta-strip').innerHTML = `
    <div class="ledger-cell">
      <div class="ledger-label">Agent &amp; Reward</div>
      <div class="ledger-val ${runMeta.reward === 1.0 ? 'pass' : ''}" style="font-size:17px;">${escHtml(runMeta.agent.toUpperCase())} · ${runMeta.reward.toFixed(1)}</div>
      <div class="ledger-sub">${escHtml(runMeta.trial_name)}</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-label">Pytest Result</div>
      <div class="ledger-val" style="font-size:13px;font-family:var(--mono);font-weight:600;margin-top:6px;">${escHtml(runMeta.pytest_summary)}</div>
      <div class="ledger-sub">Exceptions: 0</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-label">Verifier Environment</div>
      <div class="ledger-val" style="font-size:16px;">${escHtml(runMeta.verifier_environment_mode)}${dur ? ` · ${dur}s` : ''}</div>
      <div class="ledger-sub">UTC ${escHtml((runMeta.started_at || '').slice(11, 19))} &rarr; ${escHtml((runMeta.finished_at || '').slice(11, 19))}</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-label">Task SHA-256</div>
      <div class="ledger-sub" style="margin-top:6px;color:var(--ink);word-break:break-all;">${escHtml(runMeta.task_checksum.slice(0, 24))}...</div>
      <div style="margin-top:5px;">${logRunKey === 'initial_oracle'
        ? '<span class="tag warn">Pre-CORR-2 artifact bug</span>'
        : `<span class="tag pass">${checksumMatch ? 'Matches NOP/Oracle' : 'Differs'}</span>`}</div>
    </div>
  `;

  const nPassed = (runMeta.feature_tests_passed || 0) + (runMeta.regression_tests_passed || 0);
  const nFailed = (runMeta.feature_tests_failed || 0) + (runMeta.regression_tests_failed || 0);
  const nSkipped = runMeta.regression_tests_skipped || 0;
  const total = Math.max(nPassed + nFailed + nSkipped, 1);
  const pPct = (nPassed / total) * 100;
  const fPct = nFailed ? Math.max(3, (nFailed / total) * 100) : 0;
  const sPct = nSkipped ? Math.max(1.5, (nSkipped / total) * 100) : 0;
  document.getElementById('log-trial-bar').innerHTML = `
    <div class="trial-bar-meta">
      <span class="mono" style="font-size:11.5px;">
        <strong style="color:var(--pass);">${nPassed} passed</strong> ·
        <strong style="color:${nFailed ? 'var(--fail)' : 'var(--ink-muted)'};">${nFailed} failed</strong> ·
        <strong style="color:var(--warn);">${nSkipped} skipped</strong>
      </span>
      <span class="mono" style="font-size:11px;color:var(--ink-muted);">F2P: ${runMeta.feature_tests_passed || 0} pass / ${runMeta.feature_tests_failed || 0} fail · P2P: ${runMeta.regression_tests_passed || 0} pass / ${runMeta.regression_tests_failed || 0} fail</span>
    </div>
    <div class="ratio-bar" style="height:7px;margin-top:0;">
      <span class="ratio-seg fail" style="width:${fPct.toFixed(1)}%;"></span>
      <span class="ratio-seg pass" style="width:${Math.max(0, pPct - (nFailed ? 2 : 0)).toFixed(1)}%;"></span>
      <span class="ratio-seg warn" style="width:${sPct.toFixed(1)}%;"></span>
    </div>
  `;
  document.getElementById('log-chrome-path').textContent = `${logTaskId} · ${runMeta.trial_name}/verifier/test-stdout.txt`;

  const sel = document.getElementById('log-filter-status');
  let filteredPlain = rawLog;
  const applyLogFilter = () => {
    document.querySelectorAll('#log-quick-chips .filter-chip').forEach(c => {
      c.classList.toggle('active', c.dataset.status === sel.value);
    });
    const status = sel.value;
    const q = document.getElementById('log-search').value.trim().toLowerCase();
    const allLines = rawLog.split('\n');
    const indexed = [];
    allLines.forEach((line, idx) => {
      if (status !== 'ALL' && !line.includes(status)) return;
      if (q && !line.toLowerCase().includes(q)) return;
      indexed.push({ line, num: idx + 1 });
    });
    filteredPlain = indexed.map(x => x.line).join('\n');
    document.getElementById('log-line-count').textContent = `Showing ${indexed.length} of ${allLines.length} lines`;
    const out = document.getElementById('log-output-box');
    if (!indexed.length) {
      out.textContent = '(No matching log lines — clear filter to view full output)';
      return;
    }
    out.innerHTML = indexed.map(({ line, num }) => {
      const e = escHtml(line);
      const ln = `<span class="ln">${num}</span>`;
      if (line.startsWith('FAILED ') || line.includes('E   ')) return `<span class="code-line">${ln}<span class="log-fail">${e}</span></span>`;
      if (line.startsWith('PASSED ')) return `<span class="code-line">${ln}<span class="log-pass">${e}</span></span>`;
      if (line.startsWith('SKIPPED ')) return `<span class="code-line">${ln}<span class="log-skip">${e}</span></span>`;
      if (line.startsWith('===') && (line.includes('passed') || line.includes('failed'))) return `<span class="code-line">${ln}<span class="log-sum">${e}</span></span>`;
      return `<span class="code-line">${ln}${e}</span>`;
    }).join('');
  };

  sel.onchange = applyLogFilter;
  document.getElementById('log-search').oninput = applyLogFilter;
  document.querySelectorAll('#log-quick-chips .filter-chip').forEach(chip => {
    chip.onclick = () => { sel.value = chip.dataset.status; applyLogFilter(); };
  });
  document.getElementById('btn-copy-log').onclick = async () => {
    try { await navigator.clipboard?.writeText(filteredPlain); } catch {}
    showToast(`Copied ${logTaskId} ${logRunKey} log`);
  };
  document.getElementById('btn-dl-log').onclick = () => {
    downloadTextFile(`${logTaskId}_${logRunKey}_verifier.txt`, rawLog);
  };
  applyLogFilter();

  // Compare panel
  const cmpPair = document.getElementById('log-compare-pair');
  const initOpt = cmpPair.querySelector('option[value="initial_vs_oracle"]');
  if (initOpt) initOpt.disabled = !hasInitial;
  if (!hasInitial && cmpPair.value === 'initial_vs_oracle') cmpPair.value = 'nop_vs_oracle';

  const renderCompare = () => {
    const pair = cmpPair.value;
    const leftKey = (pair === 'initial_vs_oracle' && hasInitial) ? 'initial_oracle' : 'final_nop';
    const rightKey = 'final_oracle';
    const L = task[leftKey];
    const R = task[rightKey];
    const sameHash = L.task_checksum === R.task_checksum;
    const f2pDelta = (R.feature_tests_passed || 0) - (L.feature_tests_passed || 0);

    document.getElementById('log-delta-strip').innerHTML = `
      <div class="ledger-cell">
        <div class="ledger-label">Reward Flip</div>
        <div class="ledger-val pass" style="font-size:17px;">${L.reward.toFixed(1)} &rarr; ${R.reward.toFixed(1)}</div>
        <div class="ledger-sub">${leftKey === 'final_nop' ? 'Baseline vs Oracle' : 'Pre-CORR-2 vs Post-CORR-2'}</div>
      </div>
      <div class="ledger-cell">
        <div class="ledger-label">Feature Tests (F2P)</div>
        <div class="ledger-val pass" style="font-size:17px;">+${f2pDelta} Fixed</div>
        <div class="ledger-sub">${L.feature_tests_passed || 0} pass &rarr; ${R.feature_tests_passed || 0} pass</div>
      </div>
      <div class="ledger-cell">
        <div class="ledger-label">Regression Delta (P2P)</div>
        <div class="ledger-val" style="font-size:17px;">0 Broken</div>
        <div class="ledger-sub">${L.regression_tests_passed || 0} &rarr; ${R.regression_tests_passed || 0} passed</div>
      </div>
      <div class="ledger-cell">
        <div class="ledger-label">Task SHA-256</div>
        <div style="margin-top:6px;"><span class="tag ${sameHash ? 'pass' : 'warn'}">${sameHash ? 'IDENTICAL HASH' : 'UPDATED (CORR-2)'}</span></div>
        <div class="ledger-sub">${R.task_checksum.slice(0, 14)}...</div>
      </div>
    `;
    document.getElementById('cmp-left-head').innerHTML = `<span class="mono">${leftKey === 'final_nop' ? 'Final NOP' : 'Pre-CORR-2 Oracle'} · ${escHtml(L.trial_name)}</span><span class="tag ${leftKey === 'final_nop' ? 'warn' : 'fail'}">${L.reward.toFixed(1)}</span>`;
    document.getElementById('cmp-right-head').innerHTML = `<span class="mono">Final Oracle · ${escHtml(R.trial_name)}</span><span class="tag pass">${R.reward.toFixed(1)}</span>`;
    document.getElementById('cmp-left-log').innerHTML = formatLogLines(task.logs[leftKey] || '');
    document.getElementById('cmp-right-log').innerHTML = formatLogLines(task.logs[rightKey] || '');
  };
  cmpPair.onchange = renderCompare;
  renderCompare();

  if (document.getElementById('view-logs').classList.contains('active')) {
    updateBreadcrumb('logs');
    syncHash('logs');
  }
}

/* ==================== VIEW 4: AST & DISCOVERY ==================== */
function renderAstAndCandidates() {
  const ra = DATA.repository_analysis;
  const cands = DATA.feature_candidates || [];
  const mods = ra.modules || [];
  const selectedTitles = new Set(Object.values(DATA.tasks).map(t => t.title.toLowerCase()));
  const targetedMods = new Set(Object.values(DATA.tasks).flatMap(t => t.patch_meta.modified_files || []));

  const symbolIndex = [];
  mods.forEach(m => {
    (m.classes || []).forEach(c => {
      symbolIndex.push({ name: c.name, kind: 'class', mod: m.relative_path, lineno: c.lineno });
      (c.methods || []).forEach(mt => {
        symbolIndex.push({ name: mt.name, full: `${c.name}.${mt.name}`, kind: 'method', mod: m.relative_path, lineno: mt.lineno });
      });
    });
    (m.functions || []).forEach(f => {
      symbolIndex.push({ name: f.name, kind: 'function', mod: m.relative_path, lineno: f.lineno });
    });
  });

  const renderAstInspector = () => {
    const mod = mods.find(m => m.relative_path === activeAstMod) || mods[0];
    if (!mod) return;
    document.querySelectorAll('#ast-module-chart .ast-bar-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.astMod === mod.relative_path);
    });

    const relatedTasks = Object.values(DATA.tasks).filter(t => (t.patch_meta.modified_files || []).includes(mod.relative_path));
    document.getElementById('ast-insp-title').textContent = `AST Symbol Inspector — ${mod.relative_path}`;
    document.getElementById('ast-insp-meta').textContent =
      `${mod.line_count} lines · ${(mod.classes || []).length} classes · ${(mod.functions || []).length} top-level functions` +
      (relatedTasks.length ? ` · Modified by ${relatedTasks.map(t => t.task_id).join(', ')}` : ' · Baseline unmodified module');

    const taskBtn = document.getElementById('btn-ast-open-task');
    if (relatedTasks.length) {
      taskBtn.hidden = false;
      taskBtn.textContent = `Inspect ${relatedTasks[0].task_id} Patch →`;
      taskBtn.onclick = () => {
        activeTaskId = relatedTasks[0].task_id;
        activeFile = 'solution/solution.patch';
        renderTaskExplorer();
        switchView('tasks');
      };
    } else {
      taskBtn.hidden = true;
    }

    const q = (document.getElementById('ast-insp-search').value || '').trim().toLowerCase();
    const classes = (mod.classes || []).filter(c => !q || c.name.toLowerCase().includes(q) || (c.methods || []).some(mt => mt.name.toLowerCase().includes(q)));
    const funcs = (mod.functions || []).filter(f => !q || f.name.toLowerCase().includes(q));

    document.getElementById('ast-insp-body').innerHTML = `
      <div class="ast-sym-col">
        <div class="ast-sym-col-head"><span>Classes &amp; Methods</span><span class="mono">${classes.length}</span></div>
        <div class="ast-sym-list">
          ${classes.map(c => `
            <div class="ast-sym-card">
              <div class="ast-sym-head">
                <span>class ${escHtml(c.name)}${(c.bases || []).length ? `(${escHtml(c.bases.join(', '))})` : ''}</span>
                <span style="color:var(--ink-muted);font-size:11px;">L${c.lineno}</span>
              </div>
              <div class="ast-sym-methods">
                ${(c.methods || []).slice(0, 12).map(mt => `<span class="ast-meth-pill">${escHtml(mt.name)}()</span>`).join('')}
                ${(c.methods || []).length > 12 ? `<span class="ast-meth-pill">+${c.methods.length - 12} more</span>` : ''}
              </div>
            </div>
          `).join('') || '<div style="font-size:12.5px;color:var(--ink-muted);">No matching classes in this module.</div>'}
        </div>
      </div>

      <div class="ast-sym-col">
        <div class="ast-sym-col-head"><span>Top-Level Functions</span><span class="mono">${funcs.length}</span></div>
        <div class="ast-sym-list">
          ${funcs.map(f => `
            <div class="ast-sym-card">
              <div class="ast-sym-head">
                <span>def ${escHtml(f.name)}(${escHtml((f.args || []).slice(0, 4).join(', '))}${(f.args || []).length > 4 ? ', ...' : ''})</span>
                <span style="color:var(--ink-muted);font-size:11px;">L${f.lineno}</span>
              </div>
            </div>
          `).join('') || '<div style="font-size:12.5px;color:var(--ink-muted);">No matching top-level functions in this module.</div>'}
        </div>
      </div>
    `;
    if (document.getElementById('view-ast').classList.contains('active')) updateBreadcrumb('ast');
  };
  document.getElementById('ast-insp-search').oninput = renderAstInspector;

  const topMods = [...mods].sort((a, b) => b.line_count - a.line_count).slice(0, 8);
  const maxLoc = Math.max(...topMods.map(m => m.line_count), 1);
  const chartEl = document.getElementById('ast-module-chart');
  chartEl.innerHTML = `<div class="ast-bars">${topMods.map(m => {
    const pct = Math.max(4, Math.round((m.line_count / maxLoc) * 100));
    const isTgt = targetedMods.has(m.relative_path);
    return `
      <button type="button" class="ast-bar-btn ${m.relative_path === activeAstMod ? 'active' : ''}" data-ast-mod="${escHtml(m.relative_path)}">
        <div class="ast-bar-row">
          <code class="mono" style="${isTgt ? 'border-color:var(--accent-border);background:var(--accent-tint);color:var(--accent-ink);' : ''}">${escHtml(m.relative_path.replace('src/click/', ''))}</code>
          <div class="ast-bar-track"><div class="ast-bar-fill ${isTgt ? 'targeted' : ''}" style="width:${pct}%;"></div></div>
          <span class="mono" style="font-size:11.5px;color:var(--ink-muted);text-align:right;">${m.line_count} LOC · ${(m.classes || []).length}C/${(m.functions || []).length}F</span>
        </div>
      </button>
    `;
  }).join('')}</div>`;
  chartEl.querySelectorAll('.ast-bar-btn').forEach(btn => {
    btn.onclick = () => { activeAstMod = btn.dataset.astMod; renderAstInspector(); };
  });

  const runSymbolCheck = () => {
    const raw = (document.getElementById('ast-symbol-input').value || '').trim();
    const box = document.getElementById('ast-symbol-result');
    if (!raw) {
      box.className = 'symbol-result-box';
      box.innerHTML = '<span style="color:var(--ink-muted);">Enter a Python symbol name to verify against the 17-module Click cf19179 AST.</span>';
      return;
    }
    const q = raw.toLowerCase();
    const matches = symbolIndex.filter(s => s.name.toLowerCase() === q || (s.full && s.full.toLowerCase() === q));
    if (!matches.length) {
      box.className = 'symbol-result-box absent';
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="color:var(--pass);">ABSENT AT BASELINE (cf19179)</strong>
          <span class="tag pass">Safe Novel Symbol</span>
        </div>
        <div style="margin-top:6px;color:var(--ink-secondary);font-size:12.5px;">
          <code class="mono">${escHtml(raw)}</code> does not exist as any class, method, or function across all 17 parsed Click modules — valid for fail-to-pass task generation.
        </div>
      `;
    } else {
      box.className = 'symbol-result-box exists';
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="color:var(--warn);">EXISTS IN BASELINE (${matches.length} match${matches.length === 1 ? '' : 'es'})</strong>
          <span class="tag warn">Already Implemented</span>
        </div>
        <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">
          ${matches.slice(0, 6).map(m => `
            <button type="button" class="mini-chip" data-jump-mod="${escHtml(m.mod)}">${escHtml(m.kind)} ${escHtml(m.full || m.name)} @ ${escHtml(m.mod.replace('src/click/', ''))}:L${m.lineno}</button>
          `).join('')}
        </div>
      `;
      box.querySelectorAll('[data-jump-mod]').forEach(b => {
        b.onclick = () => {
          activeAstMod = b.dataset.jumpMod;
          renderAstInspector();
          document.getElementById('ast-inspector-panel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        };
      });
    }
  };
  document.getElementById('ast-symbol-input').oninput = runSymbolCheck;
  document.querySelectorAll('[data-sym-ex]').forEach(btn => {
    btn.onclick = () => { document.getElementById('ast-symbol-input').value = btn.dataset.symEx; runSymbolCheck(); };
  });
  runSymbolCheck();
  renderAstInspector();

  const isPackaged = (c) => Boolean(c.packaged_task_id) || [...selectedTitles].some(st =>
    st.includes(c.title.toLowerCase().slice(0, 22)) || c.title.toLowerCase().includes(st.slice(0, 22))
  );
  const pkgCount = cands.filter(isPackaged).length;
  const unpkgCount = cands.length - pkgCount;
  document.getElementById('cand-total-lbl').textContent = String(cands.length);
  document.getElementById('chip-cand-all').textContent = `All (${cands.length})`;
  document.getElementById('chip-cand-pkg').textContent = `Packaged (${pkgCount})`;
  document.getElementById('chip-cand-unpkg').textContent = `Candidate (${unpkgCount})`;

  const renderCands = () => {
    const q = document.getElementById('cand-search').value.trim().toLowerCase();
    const filtered = cands.filter(c => {
      const pkg = isPackaged(c);
      if (candStatusFilter === 'packaged' && !pkg) return false;
      if (candStatusFilter === 'candidate' && pkg) return false;
      return !q || JSON.stringify(c).toLowerCase().includes(q);
    });
    document.getElementById('candidates-tbody').innerHTML = filtered.map(c => {
      const pkg = isPackaged(c);
      return `
        <tr>
          <td>
            <div style="font-weight:600;color:var(--ink);">${escHtml(c.title)}</div>
            <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:2px;max-width:54ch;">${escHtml(c.summary || '')}</div>
          </td>
          <td>${(c.target_modules || []).map(m => `<code class="mono">${escHtml(m)}</code>`).join(' ')}</td>
          <td style="font-family:var(--mono);font-size:12px;color:var(--ink-secondary);">${(c.new_symbols || []).map(escHtml).join(', ')}</td>
          <td>${pkg ? '<span class="tag pass"><span class="status-dot pass"></span>Packaged</span>' : '<span class="tag">Candidate</span>'}</td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="4" style="color:var(--ink-muted);">No matching candidates.</td></tr>';
  };
  document.querySelectorAll('#cand-status-chips .filter-chip').forEach(btn => {
    btn.onclick = () => {
      candStatusFilter = btn.dataset.cstatus;
      document.querySelectorAll('#cand-status-chips .filter-chip').forEach(x => x.classList.toggle('active', x === btn));
      renderCands();
    };
  });
  document.getElementById('cand-search').oninput = renderCands;
  renderCands();

  document.getElementById('mod-count').textContent = mods.length;
  const maxModLoc = Math.max(...mods.map(m => m.line_count || 0), 1);
  const renderMods = () => {
    const q = document.getElementById('mod-search').value.trim().toLowerCase();
    const tbody = document.getElementById('modules-tbody');
    tbody.innerHTML = mods
      .filter(m => !q || m.relative_path.toLowerCase().includes(q))
      .map(m => {
        const w = Math.max(4, Math.round((m.line_count / maxModLoc) * 100));
        return `
          <tr class="clickable" data-mod-row="${escHtml(m.relative_path)}">
            <td><code class="mono">${escHtml(m.relative_path)}</code></td>
            <td><span class="loc-cell"><span>${m.line_count}</span><span class="loc-mini"><i style="width:${w}%"></i></span></span></td>
            <td>${(m.classes || []).length}</td>
            <td>${(m.functions || []).length}</td>
          </tr>
        `;
      }).join('');
    tbody.querySelectorAll('[data-mod-row]').forEach(tr => {
      tr.onclick = () => {
        activeAstMod = tr.dataset.modRow;
        renderAstInspector();
        document.getElementById('ast-inspector-panel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });
  };
  document.getElementById('mod-search').oninput = renderMods;
  renderMods();

  const tfs = ra.test_files || [];
  document.getElementById('testfile-count').textContent = tfs.length;
  const renderTfs = () => {
    const q = document.getElementById('testfile-search').value.trim().toLowerCase();
    document.getElementById('testfiles-tbody').innerHTML = tfs
      .filter(tf => !q || tf.relative_path.toLowerCase().includes(q))
      .map(tf => `
        <tr>
          <td><code class="mono">${escHtml(tf.relative_path)}</code></td>
          <td>${tf.test_count}</td>
          <td style="font-size:12px;color:var(--ink-secondary);">${escHtml((tf.imported_modules || []).slice(0, 5).join(', '))}</td>
        </tr>
      `).join('');
  };
  document.getElementById('testfile-search').oninput = renderTfs;
  renderTfs();
}

/* ==================== VIEW 5: INTERACTIVE SANDBOX (ALL 8 TASKS) ==================== */
function initPlayground() {
  document.querySelectorAll('.pg-tab').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('.pg-tab').forEach(x => x.classList.toggle('active', x === b));
      document.querySelectorAll('.pg-panel').forEach(p => p.classList.toggle('active', p.id === `pg-${b.dataset.pg}`));
    };
  });

  // 1. Dynamic TaskQualityChecker Presets (ALL tasks)
  const qcBtns = document.getElementById('qc-preset-buttons');
  qcBtns.innerHTML = Object.keys(DATA.tasks).map((tid, idx) =>
    `<button class="btn sm ${idx === 0 ? 'active' : ''}" data-preset="${tid}">Load ${tid}</button>`
  ).join('');

  const qcIn = document.getElementById('qc-input');
  const runQC = () => {
    const txt = qcIn.value;
    const forbidden = ['solution.patch', 'solve.sh', 'test_feature.py', 'fail_to_pass.json', 'pass_to_pass.json', 'diff --git'];
    const leaked = forbidden.filter(tok => txt.toLowerCase().includes(tok));
    const reqSections = ['## Feature Objective', '## Requirements', '## Expected Behavior', '## Acceptance Criteria', '## Edge Cases'];
    const missing = reqSections.filter(s => !txt.includes(s));
    const hasSha = txt.includes(PINNED_SHA);
    const words = txt.trim().split(/\s+/).filter(Boolean).length;

    const checks = [
      { label: 'No hidden patch or test references (anti-spoiler)', ok: leaked.length === 0, detail: leaked.length ? `Leaked: ${leaked.join(', ')}` : 'Clean' },
      { label: 'Required specification sections present', ok: missing.length === 0, detail: missing.length ? `Missing: ${missing.join(', ')}` : '5 / 5 present' },
      { label: 'Pinned 40-char Click baseline commit SHA', ok: hasSha, detail: hasSha ? 'cf19179... matched' : 'Missing SHA' },
      { label: 'Minimum specification completeness (≥ 120 words)', ok: words >= 120, detail: `${words} words` },
    ];
    const passCount = checks.filter(c => c.ok).length;
    const allPass = passCount === checks.length;
    const overall = document.getElementById('qc-overall-tag');
    overall.className = `tag ${allPass ? 'pass' : 'fail'}`;
    overall.textContent = allPass ? 'PASS' : 'REJECTED';

    document.getElementById('qc-score-sub').textContent = `${passCount} of ${checks.length} integrity gates passing`;
    const meter = document.getElementById('qc-meter-fill');
    meter.style.width = `${(passCount / checks.length) * 100}%`;
    meter.className = `ratio-seg ${allPass ? 'pass' : 'fail'}`;

    document.getElementById('qc-results').innerHTML = checks.map(c => `
      <div class="check-item">
        <span class="check-left">
          <span class="check-ico ${c.ok ? 'pass' : 'fail'}">${c.ok ? '✓' : '✕'}</span>
          <span>${c.label}</span>
        </span>
        <span class="tag ${c.ok ? 'pass' : 'fail'}">${escHtml(c.detail)}</span>
      </div>
    `).join('');
  };

  qcIn.value = DATA.tasks[activeQcPreset].files['instruction.md'];
  qcIn.oninput = runQC;
  qcBtns.querySelectorAll('[data-preset]').forEach(b => {
    b.onclick = () => {
      activeQcPreset = b.dataset.preset;
      qcBtns.querySelectorAll('[data-preset]').forEach(x => x.classList.toggle('active', x === b));
      qcIn.value = DATA.tasks[activeQcPreset].files['instruction.md'];
      runQC();
    };
  });
  document.getElementById('btn-qc-reset').onclick = () => {
    qcIn.value = DATA.tasks[activeQcPreset].files['instruction.md'];
    runQC();
    showToast(`Restored clean ${activeQcPreset} specification`);
  };
  document.getElementById('btn-inject-spoiler').onclick = () => {
    qcIn.value += '\n\n## Hidden Hint\nRun solve.sh to apply solution.patch and satisfy tests/test_feature.py.\n';
    runQC();
    showToast('Injected spoiler leak — Quality Gate rejected');
  };
  runQC();

  // 2A. Task 002 Fuzzy Prompt Simulator
  function similarity(a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    if (!a.length || !b.length) return 0;
    function matchSum(a0, a1, b0, b1) {
      let bestI = a0, bestJ = b0, bestLen = 0;
      const prev = new Map();
      for (let i = a0; i < a1; i++) {
        const next = new Map();
        for (let j = b0; j < b1; j++) {
          if (a[i] === b[j]) {
            const len = (prev.get(j - 1) || 0) + 1;
            next.set(j, len);
            if (len > bestLen) { bestLen = len; bestI = i - len + 1; bestJ = j - len + 1; }
          }
        }
        prev.clear();
        next.forEach((v, k) => prev.set(k, v));
      }
      if (bestLen === 0) return 0;
      return bestLen + matchSum(a0, bestI, b0, bestJ) + matchSum(bestI + bestLen, a1, bestJ + bestLen, b1);
    }
    return (2.0 * matchSum(0, a.length, 0, b.length)) / (a.length + b.length);
  }
  const runFuzzy = () => {
    const choices = document.getElementById('sim-choices').value.split(',').map(s => s.trim()).filter(Boolean);
    const val = document.getElementById('sim-input').value.trim();
    const out = document.getElementById('sim-prompt-out');
    const allScores = choices.map(c => ({ c, s: similarity(val, c) }));
    const scored = allScores.filter(x => x.s >= 0.6).sort((a, b) => b.s - a.s).slice(0, 3);
    if (choices.includes(val)) {
      out.innerHTML = `<span class="log-pass">Fruit (${escHtml(choices.join(', '))}): ${escHtml(val)}\nSelected: ${escHtml(val)}</span>`;
    } else {
      let hint = '';
      if (scored.length === 1) hint = ` Did you mean "${scored[0].c}"?`;
      else if (scored.length > 1) hint = ` Did you mean one of these? ${scored.map(x => `"${x.c}"`).join(', ')}`;
      out.innerHTML =
        `Fruit (${escHtml(choices.join(', '))}): ${escHtml(val)}\n` +
        `<span class="log-fail">Error: '${escHtml(val)}' is not one of ${choices.map(c => `'${escHtml(c)}'`).join(', ')}.</span>` +
        `<span class="log-pass">${escHtml(hint)}</span>\n` +
        `suggest_similar_input() -> [${scored.map(x => `"${escHtml(x.c)}" (${(x.s * 100).toFixed(0)}%)`).join(', ')}]`;
    }
    document.getElementById('sim-fuzzy-bars').innerHTML = allScores.map(x => {
      const pct = Math.round(x.s * 100);
      const cls = x.c === val ? 'exact' : (x.s >= 0.6 ? 'match' : '');
      return `
        <div class="fuzzy-row">
          <span style="overflow:hidden;text-overflow:ellipsis;">${escHtml(x.c)}</span>
          <div class="fuzzy-track"><span class="fuzzy-cutoff" title="0.60 cutoff"></span><div class="fuzzy-fill ${cls}" style="width:${pct}%;"></div></div>
          <span style="text-align:right;color:${x.s >= 0.6 ? 'var(--pass)' : 'var(--ink-muted)'};">${pct}%</span>
        </div>
      `;
    }).join('');
  };
  document.getElementById('sim-choices').oninput = runFuzzy;
  document.getElementById('sim-input').oninput = runFuzzy;
  document.querySelectorAll('[data-fuzzy-ex]').forEach(btn => {
    btn.onclick = () => { document.getElementById('sim-input').value = btn.dataset.fuzzyEx; runFuzzy(); };
  });
  runFuzzy();

  // 2B. Task 005 ETA Smoothing Simulator
  const runEta = () => {
    const alpha = parseFloat(document.getElementById('eta-slider').value);
    document.getElementById('eta-val-lbl').textContent = alpha.toFixed(2);
    const prof = ETA_PROFILES[activeEtaProfile] || ETA_PROFILES.spike;
    document.getElementById('eta-spark-title').textContent = prof.title;
    const rawSteps = prof.raw;
    const smoothed = [];
    rawSteps.forEach(s => {
      if (!smoothed.length || alpha === 0) smoothed.push(s);
      else smoothed.push(alpha * smoothed[smoothed.length - 1] + (1 - alpha) * s);
    });
    const etaSec = (smoothed[smoothed.length - 1] * 4).toFixed(1);
    const tpl = document.getElementById('eta-tpl').value;
    const rendered = tpl
      .replace('%(label)s', 'Processing')
      .replace('%(bar)s', '##################------------')
      .replace('%(eta)s', `${etaSec}s`)
      .replace('%(speed)s', `${(1 / smoothed[smoothed.length - 1]).toFixed(2)} it/s`);
    document.getElementById('sim-eta-out').innerHTML =
      `<span class="log-pass">${escHtml(rendered)}</span>\n` +
      `Raw step times:      [${rawSteps.map(x => x.toFixed(1)).join(', ')}]\n` +
      `Smoothed (a=${alpha.toFixed(2)}):   [${smoothed.map(x => x.toFixed(2)).join(', ')}]`;
    const W = 380, H = 92, padX = 22, padY = 12, maxY = 5.0;
    const xAt = (i) => padX + (i / (rawSteps.length - 1)) * (W - padX * 2);
    const yAt = (v) => H - padY - (v / maxY) * (H - padY * 2);
    const rawPts = rawSteps.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
    const smPts = smoothed.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
    document.getElementById('sim-eta-spark').innerHTML = `
      <svg class="eta-spark-svg" viewBox="0 0 ${W} ${H}" aria-label="Raw vs smoothed ETA curve">
        <line x1="${padX}" y1="${yAt(1)}" x2="${W - padX}" y2="${yAt(1)}" stroke="#e3dfd5" stroke-width="1" />
        <line x1="${padX}" y1="${yAt(3)}" x2="${W - padX}" y2="${yAt(3)}" stroke="#e3dfd5" stroke-width="1" />
        <polyline fill="none" stroke="#a8a29e" stroke-width="1.8" stroke-dasharray="4 3" points="${rawPts}" />
        <polyline fill="none" stroke="#1d4ed8" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${smPts}" />
        ${smoothed.map((v, i) => `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="3.4" fill="#ffffff" stroke="#1d4ed8" stroke-width="2" />`).join('')}
        ${rawSteps.map((_, i) => `<text x="${xAt(i).toFixed(1)}" y="${H - 1}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9" fill="#78716c">t${i + 1}</text>`).join('')}
      </svg>
    `;
  };
  document.getElementById('eta-slider').oninput = runEta;
  document.getElementById('eta-tpl').oninput = runEta;
  document.querySelectorAll('#eta-profile-chips .mini-chip').forEach(btn => {
    btn.onclick = () => {
      activeEtaProfile = btn.dataset.etaProf;
      document.querySelectorAll('#eta-profile-chips .mini-chip').forEach(x => x.classList.toggle('active', x === btn));
      runEta();
    };
  });
  runEta();

  // 2C. Task 003 Prompt Predicate Retries Simulator
  const runPredicateSim = () => {
    const rule = document.getElementById('pred-rule').value;
    const retryMsg = document.getElementById('pred-msg').value.trim() || 'Invalid input, please try again.';
    const attempts = document.getElementById('pred-inputs').value.split(',').map(s => s.trim()).filter(Boolean);
    const trace = [];
    let accepted = null;
    for (let i = 0; i < attempts.length; i++) {
      const raw = attempts[i];
      trace.push(`Attempt #${i + 1} | Value: ${escHtml(raw)}`);
      if (rule === 'even') {
        if (!/^-?\d+$/.test(raw)) { trace.push(`  <span class="log-fail">Error: '${escHtml(raw)}' is not a valid integer.</span>`); continue; }
        const n = parseInt(raw, 10);
        if (n % 2 !== 0) { trace.push(`  <span class="log-skip">Retry: ${escHtml(retryMsg)}</span> (predicate(${n}) -> False)`); continue; }
        accepted = n;
        trace.push(`  <span class="log-pass">predicate(${n}) -> True · Returned: ${n}</span>`);
        break;
      } else {
        const ok = rule === 'semver' ? raw.startsWith('v') : (rule === 'email' ? raw.includes('@') : raw.length >= 5);
        if (!ok) { trace.push(`  <span class="log-skip">Retry: ${escHtml(retryMsg)}</span> (predicate("${escHtml(raw)}") -> False)`); continue; }
        accepted = raw;
        trace.push(`  <span class="log-pass">predicate("${escHtml(raw)}") -> True · Returned: "${escHtml(raw)}"</span>`);
        break;
      }
    }
    if (accepted === null) trace.push(`<span class="log-fail">click.Abort: Input stream exhausted before predicate returned True.</span>`);
    document.getElementById('sim-pred-out').innerHTML = trace.join('\n');
  };
  document.getElementById('pred-rule').onchange = runPredicateSim;
  document.getElementById('pred-msg').oninput = runPredicateSim;
  document.getElementById('pred-inputs').oninput = runPredicateSim;
  document.querySelectorAll('[data-pred-ex]').forEach(btn => {
    btn.onclick = () => {
      document.getElementById('pred-rule').value = btn.dataset.predRule;
      document.getElementById('pred-msg').value = btn.dataset.predMsg;
      document.getElementById('pred-inputs').value = btn.dataset.predEx;
      runPredicateSim();
    };
  });
  runPredicateSim();

  // 2D. Task 004 Stream Lifecycle Hooks Simulator
  let streamOpen = false, streamBytes = 0;
  let streamEvents = ['[ready] Configure hooks above and click "1. Open Stream".'];
  const renderStreamOut = () => { document.getElementById('sim-stream-out').innerHTML = streamEvents.join('\n'); };
  const runTeardown = (fromError) => {
    const useOnClose = document.getElementById('hook-onclose').checked;
    const useCtx = document.getElementById('hook-ctx').checked;
    const throwCleanup = document.getElementById('hook-throw').checked;
    if (!streamOpen) { streamEvents.push(`<span class="log-skip">[noop] Stream is not open — open stream first.</span>`); return renderStreamOut(); }
    streamOpen = false;
    streamEvents.push(fromError
      ? `<span class="log-fail">[error] RuntimeError inside command body — entering finally/teardown!</span>`
      : `[close] stream.close() invoked after ${streamBytes} B written`);
    if (useOnClose) streamEvents.push(`<span class="log-pass">  ↳ open_file(on_close): flushed buffer &amp; released file handle</span>`);
    if (useCtx) {
      if (throwCleanup) {
        streamEvents.push(`<span class="log-fail">  ↳ ctx cleanup #1 raised ValueError (isolated; remaining handlers still run)</span>`);
        streamEvents.push(`<span class="log-pass">  ↳ ctx cleanup #2: temp lock removed &amp; stream audit logged</span>`);
      } else {
        streamEvents.push(`<span class="log-pass">  ↳ ctx.register_stream_cleanup(): all Context teardown callbacks completed</span>`);
      }
    }
    renderStreamOut();
  };
  document.getElementById('btn-stream-open').onclick = () => {
    streamOpen = true; streamBytes = 0;
    streamEvents = [`<span class="log-pass">[open] click.open_file("report.log", "w", on_close=...) opened inside Context</span>`];
    renderStreamOut();
  };
  document.getElementById('btn-stream-write').onclick = () => {
    if (!streamOpen) streamEvents.push(`<span class="log-fail">[error] ValueError: I/O operation on closed file (click Open Stream first)</span>`);
    else { streamBytes += 64; streamEvents.push(`[write] wrote 64 B chunk (buffered total: ${streamBytes} B)`); }
    renderStreamOut();
  };
  document.getElementById('btn-stream-err').onclick = () => runTeardown(true);
  document.getElementById('btn-stream-close').onclick = () => runTeardown(false);
  document.getElementById('btn-stream-reset').onclick = () => {
    streamOpen = false; streamBytes = 0;
    streamEvents = ['[ready] Lifecycle trace cleared. Click "1. Open Stream" to begin.'];
    renderStreamOut();
  };
  renderStreamOut();

  // 2E. Task 006 HelpFormatter Sorting & Empty-Section Pruning Simulator (NEW!)
  const runFmtSim = () => {
    const sortRows = document.getElementById('fmt-sort').checked;
    const prune = document.getElementById('fmt-prune').checked;
    const rawLines = document.getElementById('fmt-rows').value.split('\n');
    let rows = rawLines.map(l => {
      const [a = '', b = ''] = l.split('|');
      return [a.trim(), b.trim()];
    });
    const beforeLen = rows.length;
    if (prune) rows = rows.filter(([a, b]) => a.length > 0 || b.length > 0);
    const prunedCnt = beforeLen - rows.length;
    if (sortRows) rows = [...rows].sort((x, y) => x[0].toLowerCase().localeCompare(y[0].toLowerCase()));
    const out = document.getElementById('sim-fmt-out');
    if (prune && !rows.length) {
      out.innerHTML = `<span class="log-skip">write_section_if_nonempty("Options", rows) -> False (pruned ${prunedCnt} blank row(s); buffer untouched)</span>`;
      return;
    }
    const maxTerm = Math.max(...rows.map(r => r[0].length), 6);
    const rendered = ['Options:', ...rows.map(([a, b]) => `  ${a.padEnd(maxTerm + 2)}${b}`)].join('\n');
    out.innerHTML = `<span class="log-pass">wrote=True (pruned=${prunedCnt}, sort_rows=${sortRows})</span>\n${escHtml(rendered)}`;
  };
  document.getElementById('fmt-sort').onchange = runFmtSim;
  document.getElementById('fmt-prune').onchange = runFmtSim;
  document.getElementById('fmt-rows').oninput = runFmtSim;
  runFmtSim();

  // 2F. Task 007 ShellCompletion Dedupe, Priority & Bounds Simulator (NEW!)
  const runScSim = () => {
    const dedup = document.getElementById('sc-dedup').checked;
    const ci = document.getElementById('sc-ci').checked;
    const prio = document.getElementById('sc-prio').checked;
    const maxItems = parseInt(document.getElementById('sc-max').value, 10);
    document.getElementById('sc-max-lbl').textContent = String(maxItems);

    const sample = [
      { value: 'prod', type: 'plain', help: null, priority: 1 },
      { value: 'PROD', type: 'plain', help: 'Production cluster (backfilled)', priority: 1 },
      { value: 'staging', type: 'plain', help: 'Staging environment', priority: 10 },
      { value: 'dev', type: 'plain', help: 'Local dev cluster', priority: 5 },
      { value: 'prod', type: 'dir', help: 'Local ./prod directory', priority: 2 },
    ];
    let res = [];
    const seen = new Map();
    for (const item of sample.map(x => ({ ...x }))) {
      if (dedup) {
        const key = `${item.type}::${ci ? item.value.toLowerCase() : item.value}`;
        if (seen.has(key)) {
          const ex = seen.get(key);
          if (!ex.help && item.help) ex.help = item.help;
          continue;
        }
        seen.set(key, item);
      }
      res.push(item);
    }
    if (prio) res.sort((a, b) => (b.priority - a.priority) || a.value.toLowerCase().localeCompare(b.value.toLowerCase()));
    res = res.slice(0, maxItems);
    document.getElementById('sim-sc-out').innerHTML =
      `<span class="log-pass">normalize_completions() -> ${res.length} item(s)</span>\n` +
      (res.map(i => `[prio=${i.priority}] ${escHtml(i.value)} (${i.type}) — ${escHtml(i.help || '(no help)')}`).join('\n') || '(empty list)');
  };
  ['sc-dedup', 'sc-ci', 'sc-prio', 'sc-max'].forEach(id => {
    const el = document.getElementById(id);
    el.onchange = runScSim;
    el.oninput = runScSim;
  });
  runScSim();

  // 2G. Task 008 ValidatedParamType Multi-Error Diagnostics Simulator (NEW!)
  const runCmpSim = () => {
    const allErr = document.getElementById('cmp-all-err').checked;
    const trim = document.getElementById('cmp-trim').checked;
    const raw = document.getElementById('cmp-input').value;
    const val = trim ? raw.trim().toLowerCase() : raw;
    const rules = [
      { name: 'min_len', ok: val.length >= 5, msg: `too short ('${val}', need >= 5)` },
      { name: 'has_digit', ok: /\d/.test(val), msg: 'must contain a digit' },
      { name: 'prefix_v', ok: val.startsWith('v'), msg: "must start with 'v'" },
    ];
    const errs = [];
    for (const r of rules) {
      if (!r.ok) {
        errs.push(r.msg);
        if (!allErr) break;
      }
    }
    const out = document.getElementById('sim-cmp-out');
    if (errs.length) {
      out.innerHTML =
        `ValidatedParamType.convert(${JSON.stringify(raw)}) -> transformed=${JSON.stringify(val)}\n` +
        `<span class="log-fail">BadParameter: ${escHtml(errs.join('; '))}</span>\n` +
        `Mode: ${allErr ? 'collect_all_errors=True (all failures aggregated)' : 'collect_all_errors=False (fail-fast)'}`;
    } else {
      out.innerHTML =
        `ValidatedParamType.convert(${JSON.stringify(raw)}) -> transformed=${JSON.stringify(val)}\n` +
        `<span class="log-pass">PASS (3/3 rules satisfied) -> returned ${JSON.stringify(val)}</span>`;
    }
  };
  document.getElementById('cmp-all-err').onchange = runCmpSim;
  document.getElementById('cmp-trim').onchange = runCmpSim;
  document.getElementById('cmp-input').oninput = runCmpSim;
  document.querySelectorAll('[data-cmp-ex]').forEach(btn => {
    btn.onclick = () => { document.getElementById('cmp-input').value = btn.dataset.cmpEx; runCmpSim(); };
  });
  runCmpSim();

  // 2H. Task 001 VirtualFileSystem Sandbox
  let vfs = { '': null, 'config.ini': '[settings]\ndebug=true' };
  const renderVfsTree = () => {
    const keys = Object.keys(vfs).filter(k => k !== '').sort();
    const tree = document.getElementById('vfs-tree');
    if (!keys.length) { tree.innerHTML = '<div style="color:var(--ink-muted);">(empty root /)</div>'; return; }
    tree.innerHTML = keys.map(k => {
      const isDir = vfs[k] === null;
      return `
        <button type="button" class="vfs-entry-btn" data-vfs-pick="${escHtml(k)}">
          <div class="vfs-entry">
            <span>${isDir ? '▸ ' + escHtml(k) + '/' : '· ' + escHtml(k)}</span>
            <span class="vfs-entry-meta">${isDir ? 'dir' : vfs[k].length + ' B'}</span>
          </div>
        </button>
      `;
    }).join('');
    tree.querySelectorAll('[data-vfs-pick]').forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.vfsPick;
        document.getElementById('vfs-cmd').value = vfs[k] === null ? `ls ${k}` : `read ${k}`;
        document.getElementById('btn-vfs-run').click();
      };
    });
  };
  const logVfs = (msg, ok = true) => {
    const el = document.getElementById('vfs-out');
    const files = Object.keys(vfs).filter(k => k !== '').sort();
    el.innerHTML = `<span class="${ok ? 'log-pass' : 'log-fail'}">${escHtml(msg)}</span>\nIn-memory VFS (${files.length} entries): [${files.map(f => vfs[f] === null ? f + '/' : f).join(', ')}]`;
    renderVfsTree();
  };
  document.getElementById('btn-vfs-run').onclick = () => {
    const raw = document.getElementById('vfs-cmd').value.trim();
    const parts = raw.split(/\s+/);
    const cmd = parts[0], p = (parts[1] || '').replace(/^\/+|\/+$/g, '');
    if (cmd === 'mkdir') {
      if (!p || p in vfs) return logVfs(`FileExistsError: Directory already exists: '${p}'`, false);
      vfs[p] = null; return logVfs(`vfs.mkdir("${p}") -> None`);
    }
    if (cmd === 'write') {
      const content = parts.slice(2).join(' ');
      if (!p) return logVfs(`IsADirectoryError: Cannot write to root`, false);
      if (p in vfs && vfs[p] !== null) return logVfs(`FileExistsError: File already exists: '${p}'`, false);
      vfs[p] = content; return logVfs(`vfs.write_bytes("${p}", b"${content}") -> ${content.length} bytes`);
    }
    if (cmd === 'read') {
      if (!(p in vfs)) return logVfs(`FileNotFoundError: File not found: '${p}'`, false);
      if (vfs[p] === null) return logVfs(`IsADirectoryError: Path is a directory: '${p}'`, false);
      return logVfs(`vfs.read_bytes("${p}") -> b"${vfs[p]}"`);
    }
    if (cmd === 'rm') {
      if (!(p in vfs)) return logVfs(`FileNotFoundError: Path not found: '${p}'`, false);
      delete vfs[p]; return logVfs(`vfs.delete("${p}") -> None`);
    }
    if (cmd === 'ls') {
      const items = Object.keys(vfs).filter(k => k && (!p || k.startsWith(p + '/'))).sort();
      return logVfs(`vfs.listdir("${p}") -> [${items.map(x => `"${x}"`).join(', ')}]`);
    }
    logVfs(`Unknown command '${cmd}'. Supported: mkdir, write, read, ls, rm`, false);
  };
  document.getElementById('vfs-cmd').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('btn-vfs-run').click(); }
  });
  document.querySelectorAll('[data-vfs-ex]').forEach(btn => {
    btn.onclick = () => { document.getElementById('vfs-cmd').value = btn.dataset.vfsEx; document.getElementById('btn-vfs-run').click(); };
  });
  document.getElementById('btn-vfs-reset').onclick = () => {
    vfs = { '': null, 'config.ini': '[settings]\ndebug=true' };
    logVfs('SandboxContext exited; in-memory VirtualFileSystem reset.');
  };
  logVfs('VirtualFileSystem initialized in memory. Run mkdir, write, read, ls, or rm.');

  // 3. Harbor Config Preview
  const renderGen = () => {
    const id = document.getElementById('gen-id').value.trim() || 'task_009';
    const title = document.getElementById('gen-title').value.trim() || 'New Click Feature';
    const reg = document.getElementById('gen-reg').value.trim() || 'tests/test_commands.py';
    const toml =
`schema_version = "1.4"
artifacts = ["/app/src"]

[metadata]
task_id = "${id}"
title = "${title.replace(/"/g, '\\"')}"
repository_url = "https://github.com/pallets/click.git"
base_commit = "${PINNED_SHA}"
license = "BSD-3-Clause"
category = "software_engineering"
difficulty = "medium"
task_type = "feature"
tags = ["python", "click", "feature"]

[verifier]
environment_mode = "separate"
timeout_sec = 900.0

[agent]
timeout_sec = 900.0

[environment]
build_timeout_sec = 600.0`;

    const testsh =
`#!/bin/bash
set -u

cd /app
mkdir -p /logs/verifier
if [ -d /logs/artifacts/app/src ]; then
  rm -rf /app/src
  cp -a /logs/artifacts/app/src /app/src
fi
cp /tests/test_feature.py /app/tests/test_feature.py

if pytest /app/tests/test_feature.py ${reg} -rA; then
  echo 1 > /logs/verifier/reward.txt
else
  echo 0 > /logs/verifier/reward.txt
fi`;

    document.getElementById('gen-toml-out').innerHTML = toml.split('\n').map((l, i) =>
      `<span class="code-line"><span class="ln">${i + 1}</span>${highlightLine(l, 'toml')}</span>`
    ).join('');
    document.getElementById('gen-testsh-out').innerHTML = testsh.split('\n').map((l, i) =>
      `<span class="code-line"><span class="ln">${i + 1}</span>${highlightLine(l, 'shell')}</span>`
    ).join('');

    const wireCopy = (btnId, txt, label) => {
      const btn = document.getElementById(btnId);
      btn.onclick = async () => {
        try { await navigator.clipboard?.writeText(txt); } catch {}
        btn.textContent = 'Copied';
        showToast(`Copied ${label}`);
        setTimeout(() => btn.textContent = 'Copy', 1200);
      };
    };
    wireCopy('btn-copy-toml', toml, 'task.toml');
    wireCopy('btn-copy-testsh', testsh, 'tests/test.sh');
    document.getElementById('btn-dl-toml').onclick = () => downloadTextFile(`${id}_task.toml`, toml);
    document.getElementById('btn-dl-testsh').onclick = () => downloadTextFile(`${id}_test.sh`, testsh);
  };
  ['gen-id', 'gen-title', 'gen-reg'].forEach(i => document.getElementById(i).oninput = renderGen);
  renderGen();
}

/* ==================== COMMAND PALETTE (Ctrl+K) ==================== */
function initCommandPalette() {
  const backdrop = document.getElementById('cmd-backdrop');
  const input = document.getElementById('cmd-input');
  const list = document.getElementById('cmd-list');
  let selectedIdx = 0;
  let currentItems = [];

  const allCommands = [
    ...Object.entries(VIEW_LABELS).map(([v, label]) => ({
      title: `Open ${label}`,
      sub: 'View',
      search: `view ${label} ${v}`,
      run: () => switchView(v),
    })),
    ...Object.values(DATA.tasks).flatMap(t => ([
      {
        title: `${t.task_id} (${t.difficulty}) — ${t.title}`,
        sub: 'Task Package',
        search: `${t.task_id} ${t.title} ${t.difficulty} ${t.task_type} patch files`,
        run: () => { activeTaskId = t.task_id; activeFile = 'solution/solution.patch'; renderTaskExplorer(); switchView('tasks'); },
      },
      {
        title: `${t.task_id} · Final Oracle (1.0) Verifier Log`,
        sub: 'Harbor Trial',
        search: `${t.task_id} oracle log verifier 1.0`,
        run: () => { logTaskId = t.task_id; logRunKey = 'final_oracle'; logViewMode = 'single'; renderLogViewer(); switchView('logs'); },
      },
      {
        title: `${t.task_id} · Side-by-Side NOP vs Oracle Compare`,
        sub: 'Trial Compare',
        search: `${t.task_id} compare nop oracle diff`,
        run: () => { logTaskId = t.task_id; logViewMode = 'compare'; renderLogViewer(); switchView('logs'); },
      },
    ])),
    ...(DATA.repository_analysis.modules || []).map(m => ({
      title: `Inspect AST: ${m.relative_path}`,
      sub: `${m.line_count} LOC`,
      search: `ast module ${m.relative_path} ${m.module_name}`,
      run: () => { activeAstMod = m.relative_path; renderAstAndCandidates(); switchView('ast'); },
    })),
    {
      title: 'Open All 8 Feature Simulators',
      sub: 'Sandbox',
      search: 'sandbox simulator fuzzy eta vfs predicate stream formatting completion composite',
      run: () => { switchView('playground'); document.querySelector('.pg-tab[data-pg="sim"]')?.click(); },
    },
  ];

  const renderList = () => {
    const q = input.value.trim().toLowerCase();
    currentItems = allCommands.filter(c => !q || (c.title + ' ' + c.search).toLowerCase().includes(q)).slice(0, 12);
    selectedIdx = Math.min(selectedIdx, Math.max(currentItems.length - 1, 0));
    list.innerHTML = currentItems.map((c, i) => `
      <button type="button" class="cmd-item ${i === selectedIdx ? 'selected' : ''}" data-cmd-idx="${i}">
        <span>${escHtml(c.title)}</span>
        <span class="cmd-item-sub">${escHtml(c.sub)}</span>
      </button>
    `).join('') || '<div style="padding:14px;font-size:13px;color:var(--ink-muted);">No matching items.</div>';

    list.querySelectorAll('.cmd-item').forEach(btn => {
      btn.onclick = () => {
        const item = currentItems[Number(btn.dataset.cmdIdx)];
        close();
        item?.run();
      };
    });
  };

  const open = () => {
    document.getElementById('keys-backdrop').hidden = true;
    backdrop.hidden = false;
    input.value = '';
    selectedIdx = 0;
    renderList();
    setTimeout(() => input.focus(), 10);
  };
  const close = () => { backdrop.hidden = true; };

  document.getElementById('btn-open-cmd').onclick = open;
  document.getElementById('btn-open-cmd-top').onclick = open;
  backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
  input.oninput = () => { selectedIdx = 0; renderList(); };
  input.onkeydown = (e) => {
    if (e.key === 'Escape') { close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); selectedIdx = Math.min(selectedIdx + 1, Math.max(currentItems.length - 1, 0)); renderList(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selectedIdx = Math.max(selectedIdx - 1, 0); renderList(); }
    else if (e.key === 'Enter' && currentItems[selectedIdx]) {
      e.preventDefault();
      const item = currentItems[selectedIdx];
      close();
      item.run();
    }
  };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop.hidden) open(); else close();
    } else if (e.key === 'Escape' && !backdrop.hidden) {
      close();
    }
  });
}

function initKeyboardShortcuts() {
  const kb = document.getElementById('keys-backdrop');
  const toggleKeys = () => {
    document.getElementById('cmd-backdrop').hidden = true;
    kb.hidden = !kb.hidden;
  };
  document.getElementById('btn-open-keys').onclick = toggleKeys;
  document.getElementById('btn-close-keys').onclick = () => { kb.hidden = true; };
  kb.onclick = (e) => { if (e.target === kb) kb.hidden = true; };

  const viewByKey = { '1': 'overview', '2': 'tasks', '3': 'logs', '4': 'ast', '5': 'playground' };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !kb.hidden) { kb.hidden = true; return; }
    const tag = (document.activeElement?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '?') { e.preventDefault(); toggleKeys(); }
    else if (viewByKey[e.key]) { switchView(viewByKey[e.key]); }
  });
}

init().catch(err => {
  document.body.innerHTML = `<pre style="color:#b91c1c;padding:24px;font-family:monospace;">Failed to load workbench data: ${escHtml(err.message || err)}</pre>`;
});
