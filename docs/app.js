let DATA = null;
let activeTaskId = 'task_001';
let activeFile = 'instruction.md';
let logTaskId = 'task_001';
let logRunKey = 'final_oracle';
let pipeStage = 2;
let pipeMode = 'oracle';
let candStatusFilter = 'all';
let toastTimer = null;

const PINNED_SHA = 'cf19179e8e2fd54c601378cec9e0d21bb12b6fb1';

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

const PIPELINE_STAGES = [
  {
    oracleDesc: 'RepositoryAnalyzer verifies clean detached Click 8.5.1 at cf19179, parses 17 modules with Python ast, discovers novel candidates, and verifies minimal search-and-replace patches in ephemeral Git worktrees.',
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

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

function updateBreadcrumb(viewName) {
  const bc = document.getElementById('topbar-breadcrumb');
  if (!bc) return;
  let label = VIEW_LABELS[viewName] || 'Overview';
  if (viewName === 'tasks') label = `Task Packages / ${activeTaskId} / ${activeFile}`;
  else if (viewName === 'logs') label = `Harbor Trials / ${logTaskId} (${logRunKey.replace('_', ' ')})`;
  bc.textContent = label;
}

function switchView(viewName) {
  document.querySelectorAll('.nav-item').forEach(btn => {
    const isAct = btn.dataset.view === viewName;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', String(isAct));
  });
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
  updateBreadcrumb(viewName);
  window.scrollTo({ top: 0 });
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

/* Lightweight, single-pass, HTML-safe syntax highlighting for light theme */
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

function durationSec(started, finished) {
  if (!started || !finished) return null;
  const s = Date.parse(started);
  const f = Date.parse(finished);
  if (Number.isNaN(s) || Number.isNaN(f)) return null;
  return Math.max(1, Math.round((f - s) / 1000));
}

function extractPytestTime(summary) {
  const m = String(summary || '').match(/in\s+([\d.]+s)/);
  return m ? m[1] : '—';
}

async function init() {
  const res = await fetch('data.json');
  if (!res.ok) throw new Error(`HTTP ${res.status} loading data.json`);
  DATA = await res.json();

  document.getElementById('btn-copy-sha').onclick = async () => {
    try { await navigator.clipboard?.writeText(PINNED_SHA); } catch {}
    showToast(`Copied baseline SHA ${PINNED_SHA.slice(0, 12)}...`);
  };

  renderOverview();
  renderTaskExplorer();
  renderLogViewer();
  renderAstAndCandidates();
  initPlayground();
  initCommandPalette();
  updateBreadcrumb('overview');
}

/* ==================== VIEW 1: OVERVIEW ==================== */
function renderOverview() {
  document.getElementById('btn-jump-tasks').onclick = () => switchView('tasks');
  document.getElementById('btn-jump-playground').onclick = () => switchView('playground');

  const renderPipe = () => {
    const isOracle = pipeMode === 'oracle';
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

    const s1Sub = document.getElementById('svg-stage1-sub');
    const rBg = document.getElementById('svg-reward-bg');
    const rTxt = document.getElementById('svg-reward-txt');
    if (s1Sub) s1Sub.textContent = isOracle ? 'solve.sh patches /app/src' : 'Untouched baseline cf19179';
    if (rBg && rTxt) {
      rBg.classList.toggle('pass', isOracle);
      rBg.classList.toggle('warn', !isOracle);
      rTxt.classList.toggle('pass', isOracle);
      rTxt.classList.toggle('warn', !isOracle);
      rTxt.textContent = isOracle ? 'reward.txt → 1.0 PASS' : 'reward.txt → 0.0 BASE';
    }

    const st = PIPELINE_STAGES[pipeStage];
    const desc = isOracle ? st.oracleDesc : st.nopDesc;
    document.getElementById('pipeline-detail').innerHTML = `
      <span style="max-width:68ch;text-wrap:pretty;">${escHtml(desc)}</span>
      <span style="display:flex;gap:6px;flex-wrap:wrap;">${st.paths.map(p => `<code>${escHtml(p)}</code>`).join('')}</span>
    `;
  };

  document.querySelectorAll('#pipeline-steps .pipe-step').forEach(b => {
    b.onclick = () => { pipeStage = Number(b.dataset.stage); renderPipe(); };
  });
  document.querySelectorAll('#arch-svg .arch-node').forEach(g => {
    g.onclick = () => { pipeStage = Number(g.dataset.node); renderPipe(); };
    g.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pipeStage = Number(g.dataset.node);
        renderPipe();
      }
    };
  });
  document.querySelectorAll('#pipe-mode-toggle .seg-toggle-btn').forEach(b => {
    b.onclick = () => { pipeMode = b.dataset.mode; renderPipe(); };
  });
  document.getElementById('btn-pipe-next').onclick = () => {
    pipeStage = (pipeStage + 1) % PIPELINE_STAGES.length;
    renderPipe();
  };
  renderPipe();

  // Chart 1: Per-Task Test Coverage & Patch Footprint
  const tasksArr = Object.values(DATA.tasks);
  const maxTotal = Math.max(...tasksArr.map(t => (t.final_oracle.feature_tests_passed || 0) + (t.final_oracle.regression_tests_passed || 0)), 1);
  const covEl = document.getElementById('chart-coverage');
  covEl.innerHTML = `<div class="cov-list">${tasksArr.map(t => {
    const f2p = t.final_oracle.feature_tests_passed || 0;
    const reg = t.final_oracle.regression_tests_passed || 0;
    const f2pPct = Math.max(8, Math.round((f2p / maxTotal) * 100));
    const regPct = Math.max(10, Math.round((reg / maxTotal) * 100));
    const kb = ((t.patch_meta.patch_bytes || 0) / 1024).toFixed(1);
    const pt = extractPytestTime(t.final_oracle.pytest_summary);
    return `
      <button type="button" class="cov-row" data-cov-task="${t.task_id}">
        <div class="cov-head">
          <span class="cov-id">${t.task_id} · <span style="font-family:var(--sans);font-weight:500;color:var(--ink-secondary);">${escHtml(t.title.slice(0, 34))}${t.title.length > 34 ? '…' : ''}</span></span>
          <span class="cov-meta">${f2p} F2P + ${reg} reg · ${kb} KB · ${pt}</span>
        </div>
        <div class="cov-track">
          <span class="cov-fill-f2p" style="width:${Math.min(f2pPct, 18)}%;"></span>
          <span class="cov-fill-reg" style="width:${Math.min(regPct, 82)}%;"></span>
        </div>
      </button>
    `;
  }).join('')}</div>`;
  covEl.querySelectorAll('[data-cov-task]').forEach(btn => {
    btn.onclick = () => {
      activeTaskId = btn.dataset.covTask;
      renderTaskExplorer();
      switchView('tasks');
    };
  });

  // Chart 2: Docker Trial Reward Progression Matrix
  const progEl = document.getElementById('chart-progression');
  progEl.innerHTML = `
    <table class="prog-table">
      <thead>
        <tr>
          <th>Task</th>
          <th>Final NOP</th>
          <th>Pre-CORR-2</th>
          <th>Final Oracle</th>
          <th>Trial Time</th>
        </tr>
      </thead>
      <tbody>
        ${tasksArr.map(t => {
          const sec = durationSec(t.final_oracle.started_at, t.final_oracle.finished_at);
          return `
            <tr>
              <td><code class="mono">${t.task_id}</code></td>
              <td><button type="button" class="prog-btn warn" data-prog-task="${t.task_id}" data-prog-run="final_nop">0.0 BASE</button></td>
              <td><button type="button" class="prog-btn fail" data-prog-task="${t.task_id}" data-prog-run="initial_oracle">0.0 BUG</button></td>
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
      renderLogViewer();
      switchView('logs');
    };
  });

  // Matrix Table
  const tbody = document.getElementById('matrix-tbody');
  tbody.innerHTML = '';
  tasksArr.forEach(t => {
    const fn = t.final_nop;
    const fo = t.final_oracle;
    const tr = document.createElement('tr');
    tr.className = 'clickable';
    tr.innerHTML = `
      <td><code class="mono">${t.task_id}</code></td>
      <td style="font-weight:600;">${escHtml(t.title)}</td>
      <td><span class="tag pass"><span class="status-dot pass"></span>PASS</span></td>
      <td><span class="tag warn">${fn.reward.toFixed(1)}</span></td>
      <td style="font-family:var(--mono);font-size:12px;color:var(--ink-secondary);">${escHtml(fn.pytest_summary)}</td>
      <td><span class="tag pass">${fo.reward.toFixed(1)}</span></td>
      <td style="font-family:var(--mono);font-size:12px;color:var(--pass);">${escHtml(fo.pytest_summary)}</td>
      <td style="white-space:nowrap;">
        <button class="btn sm" data-inspect="${t.task_id}">Files</button>
        <button class="btn sm" data-log="${t.task_id}">Logs</button>
      </td>
    `;
    tr.addEventListener('click', (e) => {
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

  // Engineering Audit Postmortem Cards
  document.getElementById('corrections-grid').innerHTML = DATA.meta.corrections.map(c => `
    <article class="audit-card">
      <div class="audit-card-head">
        <h3>${escHtml(c.id)} · ${c.id === 'CORR-1' ? 'Baseline Pytest Collection Errors' : 'Separate-Verifier Artifact Handoff'}</h3>
        <span class="tag pass"><span class="status-dot pass"></span>Resolved</span>
      </div>
      <div class="audit-steps">
        <div class="audit-step">
          <span class="audit-dot obs">1</span>
          <div><div class="audit-step-lbl">Observed Issue</div><div class="audit-step-txt">${escHtml(c.issue)}</div></div>
        </div>
        <div class="audit-step">
          <span class="audit-dot fix">2</span>
          <div><div class="audit-step-lbl">Fix Applied</div><div class="audit-step-txt">${escHtml(c.fix)}</div></div>
        </div>
        <div class="audit-step">
          <span class="audit-dot ver">3</span>
          <div><div class="audit-step-lbl">Verification</div><div class="audit-step-txt">${escHtml(c.verification)}</div></div>
        </div>
      </div>
    </article>
  `).join('');
}

/* ==================== VIEW 2: TASK EXPLORER ==================== */
function renderTaskExplorer() {
  const listEl = document.getElementById('explorer-task-list');
  listEl.innerHTML = '';
  Object.values(DATA.tasks).forEach(t => {
    const btn = document.createElement('button');
    btn.className = `task-row-btn ${t.task_id === activeTaskId ? 'active' : ''}`;
    const modShort = (t.patch_meta.modified_files || [])[0]?.split('/').pop() || 'click';
    btn.innerHTML = `
      <div class="task-row-id">
        <span>${t.task_id}</span>
        <span class="tag pass" style="font-size:10px;padding:1px 6px;">1.0 PASS</span>
      </div>
      <div class="task-row-title">${escHtml(t.title)}</div>
      <div class="task-row-foot">
        <span>${escHtml(modShort)}</span>
        <span>${t.final_oracle.feature_tests_passed} F2P · ${((t.patch_meta.patch_bytes || 0) / 1024).toFixed(1)} KB</span>
      </div>
    `;
    btn.addEventListener('click', () => { activeTaskId = t.task_id; renderTaskExplorer(); });
    listEl.appendChild(btn);
  });

  const task = DATA.tasks[activeTaskId];
  document.getElementById('exp-title').textContent = `${task.task_id} — ${task.title}`;
  document.getElementById('exp-meta').innerHTML =
    `SHA-256 <code class="mono">${task.checksum.slice(0, 14)}</code> · ` +
    `Modified: <code class="mono">${(task.patch_meta.modified_files || []).join(', ')}</code> · ` +
    `Oracle: ${escHtml(task.final_oracle.pytest_summary)}`;
  document.getElementById('btn-download-zip').href = task.download_url;
  document.getElementById('btn-open-logs').onclick = () => {
    logTaskId = activeTaskId;
    renderLogViewer();
    switchView('logs');
  };

  const tabsEl = document.getElementById('explorer-file-tabs');
  tabsEl.innerHTML = '';
  FILE_ORDER.forEach(fname => {
    const tb = document.createElement('button');
    tb.className = `tab-btn ${fname === activeFile ? 'active' : ''}`;
    tb.textContent = fname;
    tb.addEventListener('click', () => { activeFile = fname; renderTaskExplorer(); });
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

  const box = document.getElementById('explorer-code-box');
  if (lang === 'diff') {
    box.innerHTML = lines.map((line, i) => {
      const ln = `<span class="ln">${i + 1}</span>`;
      if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ') || line.startsWith('@@')) {
        return `<span class="diff-line diff-hdr">${ln}${escHtml(line)}</span>`;
      }
      if (line.startsWith('+')) return `<span class="diff-line diff-add">${ln}${escHtml(line)}</span>`;
      if (line.startsWith('-')) return `<span class="diff-line diff-del">${ln}${escHtml(line)}</span>`;
      return `<span class="diff-line">${ln}${escHtml(line)}</span>`;
    }).join('');
  } else {
    box.innerHTML = lines.map((line, i) =>
      `<span class="code-line"><span class="ln">${i + 1}</span>${highlightLine(line, lang)}</span>`
    ).join('');
  }

  document.getElementById('btn-copy-file').onclick = async () => {
    try { await navigator.clipboard?.writeText(content); } catch {}
    const b = document.getElementById('btn-copy-file');
    b.textContent = 'Copied';
    showToast(`Copied ${activeTaskId}/${activeFile}`);
    setTimeout(() => b.textContent = 'Copy', 1200);
  };

  if (document.getElementById('view-tasks').classList.contains('active')) {
    updateBreadcrumb('tasks');
  }
}

/* ==================== VIEW 3: HARBOR TRIAL LOGS ==================== */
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

  document.querySelectorAll('#log-run-buttons .btn').forEach(b => {
    b.classList.toggle('active', b.dataset.run === logRunKey);
    b.onclick = () => { logRunKey = b.dataset.run; renderLogViewer(); };
  });

  const task = DATA.tasks[logTaskId];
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

  // Visual Trial Pass/Fail/Skip Breakdown Bar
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
  const syncChips = () => {
    document.querySelectorAll('#log-quick-chips .filter-chip').forEach(c => {
      c.classList.toggle('active', c.dataset.status === sel.value);
    });
  };

  const applyLogFilter = () => {
    syncChips();
    const status = sel.value;
    const q = document.getElementById('log-search').value.trim().toLowerCase();
    const allLines = rawLog.split('\n');
    const indexed = [];
    allLines.forEach((line, idx) => {
      if (status !== 'ALL' && !line.includes(status)) return;
      if (q && !line.toLowerCase().includes(q)) return;
      indexed.push({ line, num: idx + 1 });
    });
    document.getElementById('log-line-count').textContent = `Showing ${indexed.length} of ${allLines.length} lines`;
    const out = document.getElementById('log-output-box');
    if (!indexed.length) {
      out.textContent = '(No matching log lines — clear filter to view full output)';
      return;
    }
    out.innerHTML = indexed.map(({ line, num }) => {
      const e = escHtml(line);
      const ln = `<span class="ln">${num}</span>`;
      if (line.startsWith('FAILED ') || line.includes('E   ')) return `<span class="code-line"><span class="ln">${num}</span><span class="log-fail">${e}</span></span>`;
      if (line.startsWith('PASSED ')) return `<span class="code-line"><span class="ln">${num}</span><span class="log-pass">${e}</span></span>`;
      if (line.startsWith('SKIPPED ')) return `<span class="code-line"><span class="ln">${num}</span><span class="log-skip">${e}</span></span>`;
      if (line.startsWith('===') && (line.includes('passed') || line.includes('failed'))) return `<span class="code-line"><span class="ln">${num}</span><span class="log-sum">${e}</span></span>`;
      return `<span class="code-line">${ln}${e}</span>`;
    }).join('');
  };

  sel.onchange = applyLogFilter;
  document.getElementById('log-search').oninput = applyLogFilter;
  document.querySelectorAll('#log-quick-chips .filter-chip').forEach(chip => {
    chip.onclick = () => {
      sel.value = chip.dataset.status;
      applyLogFilter();
    };
  });
  applyLogFilter();

  if (document.getElementById('view-logs').classList.contains('active')) {
    updateBreadcrumb('logs');
  }
}

/* ==================== VIEW 4: AST & DISCOVERY ==================== */
function renderAstAndCandidates() {
  const ra = DATA.repository_analysis;
  const cands = DATA.feature_candidates || [];
  const selectedTitles = new Set(Object.values(DATA.tasks).map(t => t.title.toLowerCase()));
  const targetedMods = new Set(Object.values(DATA.tasks).flatMap(t => t.patch_meta.modified_files || []));

  // Module Footprint Bar Chart (Top 8 by LOC)
  const mods = ra.modules || [];
  const topMods = [...mods].sort((a, b) => b.line_count - a.line_count).slice(0, 8);
  const maxLoc = Math.max(...topMods.map(m => m.line_count), 1);
  document.getElementById('ast-module-chart').innerHTML = `<div class="ast-bars">${topMods.map(m => {
    const pct = Math.max(4, Math.round((m.line_count / maxLoc) * 100));
    const isTgt = targetedMods.has(m.relative_path);
    return `
      <div class="ast-bar-row">
        <code class="mono" style="${isTgt ? 'border-color:var(--accent-border);background:var(--accent-tint);color:var(--accent-ink);' : ''}">${escHtml(m.relative_path.replace('src/click/', ''))}</code>
        <div class="ast-bar-track"><div class="ast-bar-fill ${isTgt ? 'targeted' : ''}" style="width:${pct}%;"></div></div>
        <span class="mono" style="font-size:11.5px;color:var(--ink-muted);text-align:right;">${m.line_count} LOC · ${(m.classes || []).length}C/${(m.functions || []).length}F</span>
      </div>
    `;
  }).join('')}</div>`;

  const isPackaged = (c) => [...selectedTitles].some(st =>
    st.includes(c.title.toLowerCase().slice(0, 22)) || c.title.toLowerCase().includes(st.slice(0, 22))
  );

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
    document.getElementById('modules-tbody').innerHTML = mods
      .filter(m => !q || m.relative_path.toLowerCase().includes(q))
      .map(m => {
        const w = Math.max(4, Math.round((m.line_count / maxModLoc) * 100));
        return `
          <tr>
            <td><code class="mono">${escHtml(m.relative_path)}</code></td>
            <td><span class="loc-cell"><span>${m.line_count}</span><span class="loc-mini"><i style="width:${w}%"></i></span></span></td>
            <td>${(m.classes || []).length}</td>
            <td>${(m.functions || []).length}</td>
          </tr>
        `;
      }).join('');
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

/* ==================== VIEW 5: INTERACTIVE SANDBOX ==================== */
function initPlayground() {
  document.querySelectorAll('.pg-tab').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('.pg-tab').forEach(x => x.classList.toggle('active', x === b));
      document.querySelectorAll('.pg-panel').forEach(p => p.classList.toggle('active', p.id === `pg-${b.dataset.pg}`));
    };
  });

  // 1. TaskQualityChecker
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

  qcIn.value = DATA.tasks.task_001.files['instruction.md'];
  qcIn.oninput = runQC;
  document.querySelectorAll('[data-preset]').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('[data-preset]').forEach(x => x.classList.toggle('active', x === b));
      qcIn.value = DATA.tasks[b.dataset.preset].files['instruction.md'];
      runQC();
    };
  });
  document.getElementById('btn-inject-spoiler').onclick = () => {
    qcIn.value += '\n\n## Hidden Hint\nRun solve.sh to apply solution.patch and satisfy tests/test_feature.py.\n';
    runQC();
    showToast('Injected spoiler leak — Quality Gate rejected');
  };
  runQC();

  // 2A. Task 002 Fuzzy Prompt Simulator (exact Python difflib.SequenceMatcher contiguous-block ratio)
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
          <div class="fuzzy-track">
            <span class="fuzzy-cutoff" title="0.60 cutoff"></span>
            <div class="fuzzy-fill ${cls}" style="width:${pct}%;"></div>
          </div>
          <span style="text-align:right;color:${x.s >= 0.6 ? 'var(--pass)' : 'var(--ink-muted)'};">${pct}%</span>
        </div>
      `;
    }).join('');
  };

  document.getElementById('sim-choices').oninput = runFuzzy;
  document.getElementById('sim-input').oninput = runFuzzy;
  document.querySelectorAll('[data-fuzzy-ex]').forEach(btn => {
    btn.onclick = () => {
      document.getElementById('sim-input').value = btn.dataset.fuzzyEx;
      runFuzzy();
    };
  });
  runFuzzy();

  // 2B. Task 005 ETA Smoothing Simulator + Live SVG Sparkline
  const runEta = () => {
    const alpha = parseFloat(document.getElementById('eta-slider').value);
    document.getElementById('eta-val-lbl').textContent = alpha.toFixed(2);
    const rawSteps = [1.0, 1.2, 4.5, 1.1, 0.9, 1.0];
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

    // Render live SVG curve
    const W = 380, H = 92, padX = 22, padY = 12;
    const maxY = 5.0;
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
  runEta();

  // 2C. Task 001 VirtualFileSystem Sandbox + Live Directory Tree
  let vfs = { '': null, 'config.ini': '[settings]\ndebug=true' };
  const renderVfsTree = () => {
    const keys = Object.keys(vfs).filter(k => k !== '').sort();
    const tree = document.getElementById('vfs-tree');
    if (!keys.length) {
      tree.innerHTML = '<div style="color:var(--ink-muted);">(empty root /)</div>';
      return;
    }
    tree.innerHTML = keys.map(k => {
      const isDir = vfs[k] === null;
      return `
        <div class="vfs-entry">
          <span>${isDir ? '▸ ' + escHtml(k) + '/' : '· ' + escHtml(k)}</span>
          <span class="vfs-entry-meta">${isDir ? 'dir' : vfs[k].length + ' B'}</span>
        </div>
      `;
    }).join('');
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
    btn.onclick = () => {
      document.getElementById('vfs-cmd').value = btn.dataset.vfsEx;
      document.getElementById('btn-vfs-run').click();
    };
  });
  document.getElementById('btn-vfs-reset').onclick = () => {
    vfs = { '': null, 'config.ini': '[settings]\ndebug=true' };
    logVfs('SandboxContext exited; in-memory VirtualFileSystem reset.');
  };
  logVfs('VirtualFileSystem initialized in memory. Run mkdir, write, read, ls, or rm.');

  // 3. Harbor Config Preview (Syntax Highlighted)
  const renderGen = () => {
    const id = document.getElementById('gen-id').value.trim() || 'task_006';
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
tags = ["python", "click", "cli"]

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
        title: `${t.task_id} — ${t.title}`,
        sub: 'Task Package',
        search: `${t.task_id} ${t.title} patch files`,
        run: () => { activeTaskId = t.task_id; activeFile = 'solution/solution.patch'; renderTaskExplorer(); switchView('tasks'); },
      },
      {
        title: `${t.task_id} · Final Oracle (1.0) Verifier Log`,
        sub: 'Harbor Trial',
        search: `${t.task_id} oracle log verifier 1.0`,
        run: () => { logTaskId = t.task_id; logRunKey = 'final_oracle'; renderLogViewer(); switchView('logs'); },
      },
      {
        title: `${t.task_id} · Final NOP (0.0) Baseline Log`,
        sub: 'Harbor Trial',
        search: `${t.task_id} nop log baseline 0.0`,
        run: () => { logTaskId = t.task_id; logRunKey = 'final_nop'; renderLogViewer(); switchView('logs'); },
      },
    ])),
    {
      title: 'Open Generated Feature Simulators',
      sub: 'Sandbox',
      search: 'sandbox simulator fuzzy eta vfs',
      run: () => {
        switchView('playground');
        document.querySelector('.pg-tab[data-pg="sim"]')?.click();
      },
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

init().catch(err => {
  document.body.innerHTML = `<pre style="color:#b91c1c;padding:24px;font-family:monospace;">Failed to load workbench data: ${escHtml(err.message || err)}</pre>`;
});
