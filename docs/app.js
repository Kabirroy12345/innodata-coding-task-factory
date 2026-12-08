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

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function switchView(viewName) {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === viewName));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

async function init() {
  const res = await fetch('data.json');
  DATA = await res.json();
  renderOverview();
  renderTaskExplorer();
  renderLogViewer();
  renderAstAndCandidates();
  initPlayground();
}

/* ==================== VIEW 1: OVERVIEW ==================== */
function renderOverview() {
  const tbody = document.getElementById('matrix-tbody');
  tbody.innerHTML = '';
  Object.values(DATA.tasks).forEach(t => {
    const fn = t.final_nop;
    const fo = t.final_oracle;
    const tr = document.createElement('tr');
    tr.className = 'clickable';
    tr.innerHTML = `
      <td><code class="inline">${t.task_id}</code></td>
      <td><strong>${escHtml(t.title)}</strong></td>
      <td><span class="badge green">PASS (0)</span></td>
      <td><span class="badge orange">${fn.reward.toFixed(1)}</span></td>
      <td style="font-family:var(--mono);font-size:11.5px;color:#cbd5e1;">${escHtml(fn.pytest_summary)}</td>
      <td><span class="badge green">${fo.reward.toFixed(1)}</span></td>
      <td style="font-family:var(--mono);font-size:11.5px;color:#86efac;">${escHtml(fo.pytest_summary)}</td>
      <td style="white-space:nowrap;">
        <button class="btn" data-inspect="${t.task_id}">Code</button>
        <button class="btn orange" data-log="${t.task_id}">Logs</button>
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

  const cgrid = document.getElementById('corrections-grid');
  cgrid.innerHTML = DATA.meta.corrections.map(c => `
    <div style="background:var(--bg-2);border:1px solid var(--border);border-left:4px solid ${c.id === 'CORR-1' ? '#f97316' : '#22c55e'};border-radius:10px;padding:14px 16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="font-size:14px;color:#f8fafc;">${escHtml(c.id)}: ${c.id === 'CORR-1' ? 'Baseline Test Collection Errors' : 'Harbor 0.25 Separate-Verifier Artifact Handoff'}</strong>
        <span class="badge green">VERIFIED FIX</span>
      </div>
      <p style="font-size:12.5px;color:#fca5a5;margin-bottom:6px;"><strong>Issue:</strong> ${escHtml(c.issue)}</p>
      <p style="font-size:12.5px;color:#dbeafe;margin-bottom:6px;"><strong>Root-Cause Fix:</strong> ${escHtml(c.fix)}</p>
      <p style="font-size:12.5px;color:#86efac;"><strong>Verification:</strong> ${escHtml(c.verification)}</p>
    </div>
  `).join('');
}

/* ==================== VIEW 2: TASK EXPLORER ==================== */
function renderTaskExplorer() {
  const listEl = document.getElementById('explorer-task-list');
  listEl.innerHTML = '';
  Object.values(DATA.tasks).forEach(t => {
    const btn = document.createElement('button');
    btn.className = `task-item ${t.task_id === activeTaskId ? 'active' : ''}`;
    btn.innerHTML = `
      <div class="task-item-id">${t.task_id} &bull; ${t.patch_meta.patch_bytes || 0} B patch</div>
      <div class="task-item-title">${escHtml(t.title)}</div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        <span class="badge">${t.final_oracle.feature_tests_passed} F2P</span>
        <span class="badge orange">NOP 0.0</span>
        <span class="badge green">Oracle 1.0</span>
      </div>
    `;
    btn.addEventListener('click', () => { activeTaskId = t.task_id; renderTaskExplorer(); });
    listEl.appendChild(btn);
  });

  const task = DATA.tasks[activeTaskId];
  document.getElementById('exp-title').textContent = `${task.task_id}: ${task.title}`;
  document.getElementById('exp-meta').innerHTML =
    `Checksum: <code class="inline">${task.checksum.slice(0, 16)}...</code> &bull; ` +
    `Modified: <code class="inline">${(task.patch_meta.modified_files || []).join(', ')}</code> &bull; ` +
    `Oracle: <strong style="color:#4ade80;">${task.final_oracle.pytest_summary}</strong>`;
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
    tb.className = `file-tab ${fname === activeFile ? 'active' : ''}`;
    tb.textContent = fname;
    tb.addEventListener('click', () => { activeFile = fname; renderTaskExplorer(); });
    tabsEl.appendChild(tb);
  });

  const content = task.files[activeFile] || '';
  const box = document.getElementById('explorer-code-box');
  if (activeFile.endsWith('.patch')) {
    box.innerHTML = content.split('\n').map(line => {
      if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff ') || line.startsWith('@@')) {
        return `<span class="diff-hdr">${escHtml(line)}</span>`;
      }
      if (line.startsWith('+')) return `<span class="diff-add">${escHtml(line)}</span>`;
      if (line.startsWith('-')) return `<span class="diff-del">${escHtml(line)}</span>`;
      return escHtml(line) + '\n';
    }).join('');
  } else {
    box.textContent = content;
  }

  document.getElementById('btn-copy-file').onclick = async () => {
    try {
      await navigator.clipboard.writeText(content);
      const b = document.getElementById('btn-copy-file');
      b.textContent = 'Copied!';
      setTimeout(() => b.textContent = 'Copy File', 1200);
    } catch {}
  };
}

/* ==================== VIEW 3: HARBOR LOG VIEWER ==================== */
function renderLogViewer() {
  const tBtns = document.getElementById('log-task-buttons');
  tBtns.innerHTML = '';
  Object.keys(DATA.tasks).forEach(tid => {
    const b = document.createElement('button');
    b.className = `btn ${tid === logTaskId ? 'active' : ''}`;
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

  document.getElementById('log-meta-cards').innerHTML = `
    <div style="background:var(--bg-2);border:1px solid var(--border);border-radius:10px;padding:12px 14px;">
      <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;font-weight:700;">Trial &amp; Reward</div>
      <div style="font-size:16px;font-weight:800;margin-top:4px;color:${runMeta.reward === 1.0 ? '#4ade80' : '#fb923c'};">
        ${escHtml(runMeta.agent.toUpperCase())} &rarr; Reward ${runMeta.reward.toFixed(1)} (Exceptions: 0)
      </div>
      <div style="font-size:11.5px;color:var(--text-dim);font-family:var(--mono);margin-top:3px;">${escHtml(runMeta.trial_name)}</div>
    </div>
    <div style="background:var(--bg-2);border:1px solid var(--border);border-radius:10px;padding:12px 14px;">
      <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;font-weight:700;">Verifier Mode &amp; Summary</div>
      <div style="font-size:13px;font-weight:700;margin-top:4px;color:#e2e8f0;font-family:var(--mono);">${escHtml(runMeta.pytest_summary)}</div>
      <div style="font-size:11.5px;color:var(--text-dim);margin-top:3px;">Mode: <code class="inline">${escHtml(runMeta.verifier_environment_mode)}</code> &bull; UTC ${escHtml((runMeta.started_at || '').slice(11, 19))} &rarr; ${escHtml((runMeta.finished_at || '').slice(11, 19))}</div>
    </div>
    <div style="background:var(--bg-2);border:1px solid var(--border);border-radius:10px;padding:12px 14px;">
      <div style="font-size:11px;color:var(--text-dim);text-transform:uppercase;font-weight:700;">Task Package SHA-256 Checksum</div>
      <div style="font-size:11.5px;font-family:var(--mono);color:#93c5fd;margin-top:5px;word-break:break-all;">${escHtml(runMeta.task_checksum)}</div>
      <div style="margin-top:4px;">${logRunKey === 'initial_oracle'
        ? '<span class="badge orange">Pre-CORR-2 (Missing artifacts=["/app/src"])</span>'
        : `<span class="badge green">${checksumMatch ? 'Exact NOP/Oracle Checksum Match' : 'Mismatch'}</span>`}</div>
    </div>
  `;

  const applyLogFilter = () => {
    const status = document.getElementById('log-filter-status').value;
    const q = document.getElementById('log-search').value.trim().toLowerCase();
    const lines = rawLog.split('\n').filter(line => {
      if (status !== 'ALL' && !line.includes(status)) return false;
      if (q && !line.toLowerCase().includes(q)) return false;
      return true;
    });
    const out = document.getElementById('log-output-box');
    out.innerHTML = lines.map(line => {
      const e = escHtml(line);
      if (line.startsWith('FAILED ') || line.includes('E   ')) return `<span class="log-fail">${e}</span>`;
      if (line.startsWith('PASSED ')) return `<span class="log-pass">${e}</span>`;
      if (line.startsWith('SKIPPED ')) return `<span class="log-skip">${e}</span>`;
      if (line.startsWith('===') && (line.includes('passed') || line.includes('failed'))) return `<span class="log-sum">${e}</span>`;
      return e;
    }).join('\n') || '(No matching log lines)';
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
    document.getElementById('candidates-grid').innerHTML = filtered.map((c, idx) => {
      const isPkg = [...selectedTitles].some(st => st.includes(c.title.toLowerCase().slice(0, 22)) || c.title.toLowerCase().includes(st.slice(0, 22)));
      return `
        <div style="background:var(--bg-2);border:1px solid ${isPkg ? '#22c55e' : 'var(--border)'};border-radius:10px;padding:13px 15px;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
              <span class="badge">${(c.target_modules || []).join(', ')}</span>
              ${isPkg ? '<span class="badge green">PACKAGED</span>' : '<span class="badge orange">CANDIDATE #' + (idx + 1) + '</span>'}
            </div>
            <h4 style="font-size:13.5px;margin-bottom:6px;color:#f8fafc;">${escHtml(c.title)}</h4>
            <p style="font-size:12px;color:var(--text-dim);margin-bottom:8px;">${escHtml(c.summary || '')}</p>
          </div>
          <div style="font-family:var(--mono);font-size:11px;color:#93c5fd;">
            Symbols: ${(c.new_symbols || []).map(escHtml).join(', ')}
          </div>
        </div>
      `;
    }).join('');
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
          <td><code class="inline">${escHtml(m.relative_path)}</code></td>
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
          <td><code class="inline">${escHtml(tf.relative_path)}</code></td>
          <td>${tf.test_count}</td>
          <td style="font-size:11.5px;color:var(--text-dim);">${escHtml((tf.imported_modules || []).slice(0, 5).join(', '))}</td>
        </tr>
      `).join('');
  };
  document.getElementById('testfile-search').oninput = renderTfs;
  renderTfs();
}

/* ==================== VIEW 5: LIVE PLAYGROUND ==================== */
function initPlayground() {
  // 1. TaskQualityChecker Live Gate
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
      { label: 'Anti-Spoiler Leakage Check (no patch/test paths)', ok: leaked.length === 0, detail: leaked.length ? `LEAKED: ${leaked.join(', ')}` : 'Clean (0 leaks)' },
      { label: 'Required Specification Sections Present', ok: missing.length === 0, detail: missing.length ? `Missing: ${missing.join(', ')}` : 'All 5 core sections found' },
      { label: 'Exact 40-char Click Baseline SHA Referenced', ok: hasSha, detail: hasSha ? 'cf19179... verified' : 'Baseline SHA not found' },
      { label: 'Specification Completeness (>= 120 words)', ok: words >= 120, detail: `${words} words` },
    ];
    const allPass = checks.every(c => c.ok);
    document.getElementById('qc-results').innerHTML =
      `<div style="margin-bottom:8px;"><span class="badge ${allPass ? 'green' : 'red'}">${allPass ? 'QUALITY GATE: PASS' : 'QUALITY GATE: REJECTED'}</span></div>` +
      checks.map(c => `
        <div class="check-row">
          <span>${c.label}</span>
          <span class="badge ${c.ok ? 'green' : 'red'}">${escHtml(c.detail)}</span>
        </div>
      `).join('');
  };

  qcIn.value = DATA.tasks.task_001.files['instruction.md'];
  qcIn.oninput = runQC;
  document.querySelectorAll('[data-preset]').forEach(b => {
    b.onclick = () => { qcIn.value = DATA.tasks[b.dataset.preset].files['instruction.md']; runQC(); };
  });
  document.getElementById('btn-inject-spoiler').onclick = () => {
    qcIn.value += '\n\n## Hidden Hint\nApply solution.patch via solve.sh to pass tests/test_feature.py.\n';
    runQC();
  };
  runQC();

  // 2A. Task 002 Fuzzy Auto-Correction Simulator (SequenceMatcher ratio matching difflib)
  function similarity(a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    if (!a.length || !b.length) return 0;
    const m = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        m[i][j] = a[i - 1] === b[j - 1] ? m[i - 1][j - 1] + 1 : Math.max(m[i - 1][j], m[i][j - 1]);
      }
    }
    return (2.0 * m[a.length][b.length]) / (a.length + b.length);
  }
  const runFuzzy = () => {
    const choices = document.getElementById('sim-choices').value.split(',').map(s => s.trim()).filter(Boolean);
    const val = document.getElementById('sim-input').value.trim();
    const out = document.getElementById('sim-prompt-out');
    if (choices.includes(val)) {
      out.innerHTML = `<span class="log-pass">Fruit (${escHtml(choices.join(', '))}): ${escHtml(val)}\nSelected: ${escHtml(val)} (Valid on first attempt)</span>`;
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
      `<span style="color:#94a3b8;">suggest_similar_input() matches: [${scored.map(x => `"${escHtml(x.c)}" (${(x.s*100).toFixed(0)}%)`).join(', ')}]</span>`;
  };
  document.getElementById('sim-choices').oninput = runFuzzy;
  document.getElementById('sim-input').oninput = runFuzzy;
  runFuzzy();

  // 2B. Task 005 ProgressBar ETA Smoothing & Custom Token Simulator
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
      `<span style="color:#94a3b8;">Raw step durations (spike at step 3): [${rawSteps.map(x => x.toFixed(1)).join(', ')}]</span>\n` +
      `<span style="color:#93c5fd;">Smoothed steps (eta_smoothing=${alpha.toFixed(2)}): [${smoothed.map(x => x.toFixed(2)).join(', ')}]</span>`;
  };
  document.getElementById('eta-slider').oninput = runEta;
  document.getElementById('eta-tpl').oninput = runEta;
  runEta();

  // 2C. Task 001 VirtualFileSystem Mini-Shell
  let vfs = { '': null, 'config.ini': '[settings]\ndebug=true' };
  const logVfs = (msg, ok = true) => {
    const el = document.getElementById('vfs-out');
    const files = Object.keys(vfs).filter(k => k !== '').sort();
    el.innerHTML = `<span class="${ok ? 'log-pass' : 'log-fail'}">${escHtml(msg)}</span>\n<span style="color:#94a3b8;">In-Memory VFS Tree (${files.length} entries): [${files.map(f => vfs[f] === null ? f + '/' : f).join(', ')}]</span>`;
  };
  document.getElementById('btn-vfs-run').onclick = () => {
    const raw = document.getElementById('vfs-cmd').value.trim();
    const parts = raw.split(/\s+/);
    const cmd = parts[0], p = (parts[1] || '').replace(/^\/+|\/+$/g, '');
    if (cmd === 'mkdir') {
      if (!p || p in vfs) return logVfs(`FileExistsError: Directory already exists: '${p}'`, false);
      vfs[p] = null; return logVfs(`vfs.mkdir("${p}") -> OK`);
    }
    if (cmd === 'write') {
      const content = parts.slice(2).join(' ');
      if (!p) return logVfs(`IsADirectoryError: Cannot write to root`, false);
      if (p in vfs && vfs[p] !== null) return logVfs(`FileExistsError: File already exists: '${p}'`, false);
      vfs[p] = content; return logVfs(`vfs.write_bytes("${p}", b"${content}") -> OK (${content.length} bytes)`);
    }
    if (cmd === 'read') {
      if (!(p in vfs)) return logVfs(`FileNotFoundError: File not found: '${p}'`, false);
      if (vfs[p] === null) return logVfs(`IsADirectoryError: Path is a directory: '${p}'`, false);
      return logVfs(`vfs.read_bytes("${p}") -> b"${vfs[p]}"`);
    }
    if (cmd === 'rm') {
      if (!(p in vfs)) return logVfs(`FileNotFoundError: Path not found: '${p}'`, false);
      delete vfs[p]; return logVfs(`vfs.delete("${p}") -> OK`);
    }
    if (cmd === 'ls') {
      const items = Object.keys(vfs).filter(k => k && (!p || k.startsWith(p + '/'))).sort();
      return logVfs(`vfs.listdir("${p}") -> [${items.map(x => `"${x}"`).join(', ')}]`);
    }
    logVfs(`Unknown command '${cmd}'. Try: mkdir, write, read, ls, rm`, false);
  };
  document.getElementById('btn-vfs-reset').onclick = () => {
    vfs = { '': null, 'config.ini': '[settings]\ndebug=true' };
    logVfs('SandboxContext exited & VirtualFileSystem reset cleanly.');
  };
  logVfs('VirtualFileSystem ready in RAM (0 host disk writes). Click Run to execute!');

  // 3. Live Harbor 0.25.0 Config Generator
  const renderGen = () => {
    const id = document.getElementById('gen-id').value.trim() || 'task_006';
    const title = document.getElementById('gen-title').value.trim() || 'New Click Feature';
    const reg = document.getElementById('gen-reg').value.trim() || 'tests/test_commands.py';
    document.getElementById('gen-toml-out').textContent =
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

    document.getElementById('gen-testsh-out').textContent =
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
  };
  ['gen-id', 'gen-title', 'gen-reg'].forEach(i => document.getElementById(i).oninput = renderGen);
  renderGen();
}

init().catch(err => {
  document.body.innerHTML = `<pre style="color:#f87171;padding:24px;">Failed to load workbench data: ${err}</pre>`;
});
