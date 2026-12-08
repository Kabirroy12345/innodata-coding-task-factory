let DATA = null;
let activeTaskId = 'task_001';
let activeFile = 'instruction.md';
let logTaskId = 'task_001';
let logRunKey = 'final_oracle';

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

const PIPELINE_STAGES = [
  {
    desc: 'RepositoryAnalyzer verifies clean detached Click 8.5.1 at cf19179, parses 17 modules with Python ast, discovers novel candidates, and verifies minimal search-and-replace patches in ephemeral Git worktrees.',
    paths: ['src/click/*.py', 'tests/test_*.py', 'git apply --check'],
  },
  {
    desc: 'Container A builds from python:3.12-slim with editable Click cf19179. Under NOP it remains untouched; under Oracle it runs solve.sh to apply solution.patch. Hidden /tests/ files are never mounted here.',
    paths: ['/app/src/click/', '/solution/solve.sh (Oracle only)', 'No access to /tests/'],
  },
  {
    desc: 'After the agent phase exits, Harbor 0.25.0 reads artifacts = ["/app/src"] from task.toml and extracts only the repository source tree into the trial artifact directory.',
    paths: ['task.toml: artifacts = ["/app/src"]', '/logs/artifacts/app/src', 'manifest.json'],
  },
  {
    desc: 'Container B starts fresh with verifier.environment_mode = "separate", syncs /logs/artifacts/app/src into /app/src, mounts tamper-proof /tests/, runs pytest -rA, and writes 1 or 0 to reward.txt.',
    paths: ['/tests/test.sh', '/app/tests/test_feature.py', '/logs/verifier/reward.txt'],
  },
];

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function switchView(viewName) {
  document.querySelectorAll('.nav-item').forEach(btn => {
    const isAct = btn.dataset.view === viewName;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', String(isAct));
  });
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
  window.scrollTo({ top: 0 });
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

async function init() {
  const res = await fetch('data.json');
  if (!res.ok) throw new Error(`HTTP ${res.status} loading data.json`);
  DATA = await res.json();
  renderOverview();
  renderTaskExplorer();
  renderLogViewer();
  renderAstAndCandidates();
  initPlayground();
}

/* ==================== VIEW 1: OVERVIEW ==================== */
function renderOverview() {
  document.getElementById('btn-jump-tasks').onclick = () => switchView('tasks');
  document.getElementById('btn-jump-playground').onclick = () => switchView('playground');

  const renderPipeStage = (idx) => {
    document.querySelectorAll('#pipeline-steps .pipe-step').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.stage) === idx);
    });
    const st = PIPELINE_STAGES[idx];
    document.getElementById('pipeline-detail').innerHTML = `
      <span style="max-width:68ch;text-wrap:pretty;">${escHtml(st.desc)}</span>
      <span style="display:flex;gap:6px;flex-wrap:wrap;">${st.paths.map(p => `<code>${escHtml(p)}</code>`).join('')}</span>
    `;
  };
  document.querySelectorAll('#pipeline-steps .pipe-step').forEach(b => {
    b.onclick = () => renderPipeStage(Number(b.dataset.stage));
  });
  renderPipeStage(2);

  const tbody = document.getElementById('matrix-tbody');
  tbody.innerHTML = '';
  Object.values(DATA.tasks).forEach(t => {
    const fn = t.final_nop;
    const fo = t.final_oracle;
    const tr = document.createElement('tr');
    tr.className = 'clickable';
    tr.innerHTML = `
      <td><code class="mono">${t.task_id}</code></td>
      <td style="font-weight:500;">${escHtml(t.title)}</td>
      <td><span class="tag pass">PASS</span></td>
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

  document.getElementById('corrections-grid').innerHTML = DATA.meta.corrections.map(c => `
    <article class="audit-card">
      <div class="audit-card-head">
        <h3>${escHtml(c.id)} · ${c.id === 'CORR-1' ? 'Baseline Pytest Collection Errors' : 'Separate-Verifier Artifact Handoff'}</h3>
        <span class="tag pass">Resolved</span>
      </div>
      <dl class="audit-dl">
        <div><dt>Observed Issue</dt><dd>${escHtml(c.issue)}</dd></div>
        <div><dt>Fix Applied</dt><dd>${escHtml(c.fix)}</dd></div>
        <div><dt>Verification</dt><dd>${escHtml(c.verification)}</dd></div>
      </dl>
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
    btn.innerHTML = `
      <div class="task-row-id">
        <span>${t.task_id}</span>
        <span>${t.final_oracle.feature_tests_passed} F2P · ${t.patch_meta.patch_bytes || 0} B</span>
      </div>
      <div class="task-row-title">${escHtml(t.title)}</div>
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
  const box = document.getElementById('explorer-code-box');
  if (activeFile.endsWith('.patch')) {
    box.innerHTML = content.split('\n').map(line => {
      if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ') || line.startsWith('@@')) {
        return `<span class="diff-line diff-hdr">${escHtml(line)}</span>`;
      }
      if (line.startsWith('+')) return `<span class="diff-line diff-add">${escHtml(line)}</span>`;
      if (line.startsWith('-')) return `<span class="diff-line diff-del">${escHtml(line)}</span>`;
      return `<span class="diff-line">${escHtml(line)}</span>`;
    }).join('');
  } else {
    box.textContent = content;
  }

  document.getElementById('btn-copy-file').onclick = async () => {
    try {
      await navigator.clipboard.writeText(content);
      const b = document.getElementById('btn-copy-file');
      b.textContent = 'Copied';
      setTimeout(() => b.textContent = 'Copy', 1200);
    } catch {}
  };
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

  document.getElementById('log-meta-strip').innerHTML = `
    <div class="ledger-cell">
      <div class="ledger-label">Agent &amp; Reward</div>
      <div class="ledger-val ${runMeta.reward === 1.0 ? 'pass' : ''}" style="font-size:17px;">${escHtml(runMeta.agent.toUpperCase())} · ${runMeta.reward.toFixed(1)}</div>
      <div class="ledger-sub">${escHtml(runMeta.trial_name)}</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-label">Pytest Result</div>
      <div class="ledger-val" style="font-size:13.5px;font-family:var(--mono);font-weight:600;margin-top:6px;">${escHtml(runMeta.pytest_summary)}</div>
      <div class="ledger-sub">Exceptions: 0</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-label">Verifier Environment</div>
      <div class="ledger-val" style="font-size:16px;">${escHtml(runMeta.verifier_environment_mode)}</div>
      <div class="ledger-sub">UTC ${escHtml((runMeta.started_at || '').slice(11, 19))} &rarr; ${escHtml((runMeta.finished_at || '').slice(11, 19))}</div>
    </div>
    <div class="ledger-cell">
      <div class="ledger-label">Task SHA-256</div>
      <div class="ledger-sub" style="margin-top:6px;color:var(--ink);word-break:break-all;">${escHtml(runMeta.task_checksum.slice(0, 24))}...</div>
      <div style="margin-top:4px;">${logRunKey === 'initial_oracle'
        ? '<span class="tag warn">Pre-CORR-2 artifact bug</span>'
        : `<span class="tag pass">${checksumMatch ? 'Matches NOP/Oracle' : 'Differs'}</span>`}</div>
    </div>
  `;

  const applyLogFilter = () => {
    const status = document.getElementById('log-filter-status').value;
    const q = document.getElementById('log-search').value.trim().toLowerCase();
    const allLines = rawLog.split('\n');
    const lines = allLines.filter(line => {
      if (status !== 'ALL' && !line.includes(status)) return false;
      if (q && !line.toLowerCase().includes(q)) return false;
      return true;
    });
    document.getElementById('log-line-count').textContent = `Showing ${lines.length} of ${allLines.length} lines`;
    const out = document.getElementById('log-output-box');
    out.innerHTML = lines.map(line => {
      const e = escHtml(line);
      if (line.startsWith('FAILED ') || line.includes('E   ')) return `<span class="log-fail">${e}</span>`;
      if (line.startsWith('PASSED ')) return `<span class="log-pass">${e}</span>`;
      if (line.startsWith('SKIPPED ')) return `<span class="log-skip">${e}</span>`;
      if (line.startsWith('===') && (line.includes('passed') || line.includes('failed'))) return `<span class="log-sum">${e}</span>`;
      return e;
    }).join('\n') || '(No matching log lines — clear filter to view full output)';
  };
  document.getElementById('log-filter-status').onchange = applyLogFilter;
  document.getElementById('log-search').oninput = applyLogFilter;
  applyLogFilter();
}

/* ==================== VIEW 4: AST & DISCOVERY ==================== */
function renderAstAndCandidates() {
  const ra = DATA.repository_analysis;
  const cands = DATA.feature_candidates || [];
  const selectedTitles = new Set(Object.values(DATA.tasks).map(t => t.title.toLowerCase()));

  const renderCands = () => {
    const q = document.getElementById('cand-search').value.trim().toLowerCase();
    const filtered = cands.filter(c => !q || JSON.stringify(c).toLowerCase().includes(q));
    document.getElementById('candidates-tbody').innerHTML = filtered.map(c => {
      const isPkg = [...selectedTitles].some(st =>
        st.includes(c.title.toLowerCase().slice(0, 22)) || c.title.toLowerCase().includes(st.slice(0, 22))
      );
      return `
        <tr>
          <td>
            <div style="font-weight:600;color:var(--ink);">${escHtml(c.title)}</div>
            <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:2px;max-width:54ch;">${escHtml(c.summary || '')}</div>
          </td>
          <td>${(c.target_modules || []).map(m => `<code class="mono">${escHtml(m)}</code>`).join(' ')}</td>
          <td style="font-family:var(--mono);font-size:12px;color:var(--ink-secondary);">${(c.new_symbols || []).map(escHtml).join(', ')}</td>
          <td>${isPkg ? '<span class="tag pass">Packaged</span>' : '<span class="tag">Candidate</span>'}</td>
        </tr>
      `;
    }).join('') || '<tr><td colspan="4" style="color:var(--ink-muted);">No matching candidates.</td></tr>';
  };
  document.getElementById('cand-search').oninput = renderCands;
  renderCands();

  const mods = ra.modules || [];
  document.getElementById('mod-count').textContent = mods.length;
  const renderMods = () => {
    const q = document.getElementById('mod-search').value.trim().toLowerCase();
    document.getElementById('modules-tbody').innerHTML = mods
      .filter(m => !q || m.relative_path.toLowerCase().includes(q))
      .map(m => `
        <tr>
          <td><code class="mono">${escHtml(m.relative_path)}</code></td>
          <td>${m.line_count}</td>
          <td>${(m.classes || []).length}</td>
          <td>${(m.functions || []).length}</td>
        </tr>
      `).join('');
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
  // Sub-tab switcher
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
    const hasSha = txt.includes('cf19179e8e2fd54c601378cec9e0d21bb12b6fb1');
    const words = txt.trim().split(/\s+/).filter(Boolean).length;

    const checks = [
      { label: 'No hidden patch or test references (anti-spoiler)', ok: leaked.length === 0, detail: leaked.length ? `Leaked: ${leaked.join(', ')}` : 'Clean' },
      { label: 'Required specification sections present', ok: missing.length === 0, detail: missing.length ? `Missing: ${missing.join(', ')}` : '5 / 5 present' },
      { label: 'Pinned 40-char Click baseline commit SHA', ok: hasSha, detail: hasSha ? 'cf19179... matched' : 'Missing SHA' },
      { label: 'Minimum specification completeness (≥ 120 words)', ok: words >= 120, detail: `${words} words` },
    ];
    const allPass = checks.every(c => c.ok);
    const overall = document.getElementById('qc-overall-tag');
    overall.className = `tag ${allPass ? 'pass' : 'fail'}`;
    overall.textContent = allPass ? 'PASS' : 'REJECTED';

    document.getElementById('qc-results').innerHTML = checks.map(c => `
      <div class="check-item">
        <span>${c.label}</span>
        <span class="tag ${c.ok ? 'pass' : 'fail'}">${escHtml(c.detail)}</span>
      </div>
    `).join('');
  };

  qcIn.value = DATA.tasks.task_001.files['instruction.md'];
  qcIn.oninput = runQC;
  document.querySelectorAll('[data-preset]').forEach(b => {
    b.onclick = () => { qcIn.value = DATA.tasks[b.dataset.preset].files['instruction.md']; runQC(); };
  });
  document.getElementById('btn-inject-spoiler').onclick = () => {
    qcIn.value += '\n\n## Hidden Hint\nRun solve.sh to apply solution.patch and satisfy tests/test_feature.py.\n';
    runQC();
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
    if (choices.includes(val)) {
      out.innerHTML = `<span class="log-pass">Fruit (${escHtml(choices.join(', '))}): ${escHtml(val)}\nSelected: ${escHtml(val)}</span>`;
      return;
    }
    const scored = choices.map(c => ({ c, s: similarity(val, c) })).filter(x => x.s >= 0.6).sort((a, b) => b.s - a.s).slice(0, 3);
    let hint = '';
    if (scored.length === 1) hint = ` Did you mean "${scored[0].c}"?`;
    else if (scored.length > 1) hint = ` Did you mean one of these? ${scored.map(x => `"${x.c}"`).join(', ')}`;
    out.innerHTML =
      `Fruit (${escHtml(choices.join(', '))}): ${escHtml(val)}\n` +
      `<span class="log-fail">Error: '${escHtml(val)}' is not one of ${choices.map(c => `'${escHtml(c)}'`).join(', ')}.</span>` +
      `<span class="log-pass">${escHtml(hint)}</span>\n` +
      `suggest_similar_input() -> [${scored.map(x => `"${escHtml(x.c)}" (${(x.s * 100).toFixed(0)}%)`).join(', ')}]`;
  };
  document.getElementById('sim-choices').oninput = runFuzzy;
  document.getElementById('sim-input').oninput = runFuzzy;
  runFuzzy();

  // 2B. Task 005 ETA Smoothing Simulator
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
  };
  document.getElementById('eta-slider').oninput = runEta;
  document.getElementById('eta-tpl').oninput = runEta;
  runEta();

  // 2C. Task 001 VirtualFileSystem Sandbox
  let vfs = { '': null, 'config.ini': '[settings]\ndebug=true' };
  const logVfs = (msg, ok = true) => {
    const el = document.getElementById('vfs-out');
    const files = Object.keys(vfs).filter(k => k !== '').sort();
    el.innerHTML = `<span class="${ok ? 'log-pass' : 'log-fail'}">${escHtml(msg)}</span>\nIn-memory VFS (${files.length} entries): [${files.map(f => vfs[f] === null ? f + '/' : f).join(', ')}]`;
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
  document.getElementById('btn-vfs-reset').onclick = () => {
    vfs = { '': null, 'config.ini': '[settings]\ndebug=true' };
    logVfs('SandboxContext exited; in-memory VirtualFileSystem reset.');
  };
  logVfs('VirtualFileSystem initialized in memory. Run mkdir, write, read, ls, or rm.');

  // 3. Harbor Config Preview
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
base_commit = "cf19179e8e2fd54c601378cec9e0d21bb12b6fb1"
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

    document.getElementById('gen-toml-out').textContent = toml;
    document.getElementById('gen-testsh-out').textContent = testsh;
    const wireCopy = (btnId, txt) => {
      const btn = document.getElementById(btnId);
      btn.onclick = async () => {
        try { await navigator.clipboard?.writeText(txt); } catch {}
        btn.textContent = 'Copied';
        setTimeout(() => btn.textContent = 'Copy', 1200);
      };
    };
    wireCopy('btn-copy-toml', toml);
    wireCopy('btn-copy-testsh', testsh);
  };
  ['gen-id', 'gen-title', 'gen-reg'].forEach(i => document.getElementById(i).oninput = renderGen);
  renderGen();
}

init().catch(err => {
  document.body.innerHTML = `<pre style="color:#b91c1c;padding:24px;font-family:monospace;">Failed to load workbench data: ${escHtml(err.message || err)}</pre>`;
});
