/* ==========================================================
   AI SPAM DETECTOR — Client-Side Logic
   ========================================================== */

// ----------------------------------------------------------
// 1. SPA NAVIGATION
// ----------------------------------------------------------
function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.getElementById('page-' + page).classList.add('active');
    document.querySelector(`.nav-item[data-page="${page}"]`).classList.add('active');
    if (page === 'history') renderHistory();
    // Close mobile sidebar
    document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ----------------------------------------------------------
// 2. INPUT MODE TABS (Single / YouTube)
// ----------------------------------------------------------
function switchInputMode(mode) {
    document.querySelectorAll('.input-tab').forEach(t => t.classList.remove('active'));
    event.target.classList.add('active');
    document.getElementById('input-single').style.display = mode === 'single' ? 'block' : 'none';
    document.getElementById('input-youtube').style.display = mode === 'youtube' ? 'block' : 'none';
    document.getElementById('result-single').style.display = 'none';
    document.getElementById('result-youtube').style.display = 'none';
}

// Character counter
const commentInput = document.getElementById('comment-input');
if (commentInput) {
    commentInput.addEventListener('input', () => {
        document.getElementById('char-count').textContent = commentInput.value.length;
    });
}

// ----------------------------------------------------------
// 3. SINGLE COMMENT ANALYSIS
// ----------------------------------------------------------
async function analyzeComment() {
    const text = document.getElementById('comment-input').value.trim();
    if (!text) return alert('Masukkan komentar terlebih dahulu!');

    const btn = document.getElementById('btn-analyze');
    const loading = document.getElementById('loading');
    const result = document.getElementById('result-single');

    btn.disabled = true;
    loading.style.display = 'block';
    result.style.display = 'none';

    try {
        const res = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text }),
        });
        const data = await res.json();
        renderSingleResult(data);
        saveToHistory(data);
    } catch (err) {
        alert('Error: ' + err.message);
    } finally {
        btn.disabled = false;
        loading.style.display = 'none';
    }
}

function renderSingleResult(data) {
    const result = document.getElementById('result-single');
    const isSpam = data.label === 'Judol';
    const confidence = Math.round(data.confidence * 100 * 10) / 10;
    const circumference = 2 * Math.PI * 82; // ~515.22

    // Score card styling
    const scoreCard = document.querySelector('.score-card');
    scoreCard.className = 'result-card score-card ' + (isSpam ? 'is-spam' : 'is-safe');

    // Threat badge
    const badge = document.getElementById('threat-badge');
    if (isSpam) {
        badge.textContent = '⚠️ High Threat';
        badge.className = 'threat-badge';
    } else {
        badge.textContent = '✅ Safe';
        badge.className = 'threat-badge safe';
    }

    // Gauge animation
    const arc = document.getElementById('score-arc');
    const color = isSpam ? '#ff5540' : '#00d084';
    arc.setAttribute('stroke', color);
    const offset = circumference * (1 - confidence / 100);
    // Reset first for animation
    arc.style.transition = 'none';
    arc.setAttribute('stroke-dashoffset', circumference);
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            arc.style.transition = 'stroke-dashoffset 1.2s ease';
            arc.setAttribute('stroke-dashoffset', offset);
        });
    });

    // Score text
    document.getElementById('score-number').textContent = confidence;
    document.getElementById('score-number').setAttribute('fill', color);
    document.getElementById('score-pct').setAttribute('fill', color);
    document.getElementById('score-status').textContent = isSpam ? 'SPAM' : 'SAFE';
    document.getElementById('score-status').setAttribute('fill', isSpam ? '#ffb4ab' : '#00d084');

    // Description
    document.getElementById('score-desc').textContent = isSpam
        ? 'High probability of promotional spam or manipulative link sharing.'
        : 'This comment appears to be legitimate user engagement.';

    // Breakdown
    const bd = data.breakdown || {};
    const linksEl = document.getElementById('bd-links');
    linksEl.textContent = bd.suspicious_links || 'None';
    linksEl.className = 'breakdown-val' + (bd.suspicious_links === 'Detected' ? ' detected' : '');

    const sentEl = document.getElementById('bd-sentiment');
    sentEl.textContent = bd.sentiment || 'Neutral';

    const modelEl = document.getElementById('bd-model');
    modelEl.textContent = (bd.model_name || 'XLM-RoBERTa v2') + ' Active';

    // Interpretation
    document.getElementById('interp-original').textContent = data.original_text || '';
    document.getElementById('interp-highlighted').innerHTML = data.highlighted_text || data.original_text || '';

    result.style.display = 'block';
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleInterp() {
    const body = document.getElementById('interp-body');
    const toggle = document.querySelector('.interp-toggle');
    if (body.style.display === 'none') {
        body.style.display = 'grid';
        toggle.textContent = 'Hide Details';
    } else {
        body.style.display = 'none';
        toggle.textContent = 'Show Details';
    }
}

// ----------------------------------------------------------
// 4. YOUTUBE FETCH
// ----------------------------------------------------------
let currentYtDataRaw = null;
let isYtExpanded = false;

async function fetchYouTube() {
    const url = document.getElementById('youtube-url').value.trim();
    const apiKey = document.getElementById('youtube-api-key').value.trim();
    if (!url) return alert('Masukkan URL YouTube!');
    if (!apiKey) return alert('Masukkan YouTube API Key!');

    const btn = document.getElementById('btn-youtube');
    const loading = document.getElementById('loading');

    btn.disabled = true;
    loading.style.display = 'block';
    document.getElementById('result-youtube').style.display = 'none';

    try {
        const res = await fetch('/api/youtube', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, api_key: apiKey }),
        });
        const data = await res.json();

        if (data.error) {
            alert('Error: ' + data.error);
            return;
        }

        currentYtDataRaw = data;
        isYtExpanded = false;
        renderYouTubeResults(data);

        // Save to History
        saveToHistory({
            source: 'YouTube Fetcher',
            original_text: `Scanned Video: ${data.video_title} (${data.stats.total || 0} comments). Spam detected: ${data.stats.spam || 0}`,
            label: (data.stats.spam || 0) > 0 ? 'Judol' : 'Normal',
            confidence: data.stats.spam_pct || 0
        });
    } catch (err) {
        alert('Error: ' + err.message);
    } finally {
        btn.disabled = false;
        loading.style.display = 'none';
    }
}

function renderYouTubeResults(data) {
    document.getElementById('yt-video-title').textContent = '🎬 ' + (data.video_title || 'Video');

    // Stats
    const stats = data.stats || {};
    document.getElementById('yt-stats').innerHTML = `
        <div class="stat-card"><div class="stat-title">TOTAL COMMENTS</div><div class="stat-value">${stats.total || 0}</div></div>
        <div class="stat-card stat-spam"><div class="stat-title">SPAM DETECTED</div><div class="stat-value accent">${stats.spam || 0}</div></div>
        <div class="stat-card"><div class="stat-title">SAFE COMMENTS</div><div class="stat-value">${stats.safe || 0}</div></div>
    `;

    // Table
    renderYtTable();

    document.getElementById('result-youtube').style.display = 'block';
    document.getElementById('result-youtube').scrollIntoView({ behavior: 'smooth' });
}

function renderYtTable() {
    if (!currentYtDataRaw) return;
    const tbody = document.getElementById('yt-tbody');
    tbody.innerHTML = '';
    const results = currentYtDataRaw.results || [];
    results.forEach(r => {
        const isSpam = r.label === 'Judol';
        tbody.innerHTML += `<tr>
            <td>${escapeHtml(r.text)}</td>
            <td>${escapeHtml(r.author)}</td>
            <td style="color:${isSpam ? '#ffb4ab' : '#b7b5b4'}">${r.confidence}%</td>
            <td><span class="status-badge ${isSpam ? 'spam' : 'safe'}">${isSpam ? 'SPAM' : 'SAFE'}</span></td>
        </tr>`;
    });
}

function downloadYtCSV() {
    if (!currentYtDataRaw || !currentYtDataRaw.results) return;
    let csv = 'text,author,label,confidence\n';
    currentYtDataRaw.results.forEach(r => {
        csv += `"${(r.full_text || r.text).replace(/"/g, '""')}","${r.author}","${r.label}",${r.confidence}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'youtube_spam_results.csv';
    a.click();
}

// ----------------------------------------------------------
// 5. BATCH ANALYSIS
// ----------------------------------------------------------
let batchResults = null;
let isBatchExpanded = false;

// Drag & drop
const dropZone = document.getElementById('drop-zone');
if (dropZone) {
    ['dragenter', 'dragover'].forEach(evt => {
        dropZone.addEventListener(evt, e => {
            e.preventDefault();
            dropZone.parentElement.classList.add('drag-over');
        });
    });
    ['dragleave', 'drop'].forEach(evt => {
        dropZone.addEventListener(evt, e => {
            e.preventDefault();
            dropZone.parentElement.classList.remove('drag-over');
        });
    });
    dropZone.addEventListener('drop', e => {
        const file = e.dataTransfer.files[0];
        if (file) uploadBatchFile(file);
    });
}

function handleFileUpload(input) {
    if (input.files[0]) uploadBatchFile(input.files[0]);
}

async function uploadBatchFile(file) {
    const formData = new FormData();
    formData.append('file', file);

    const uploadCard = document.getElementById('upload-area');
    uploadCard.querySelector('.upload-inner').innerHTML = '<div class="spinner"></div><p style="margin-top:16px;color:#b7b5b4;">Processing ' + file.name + '...</p>';

    try {
        const res = await fetch('/api/batch', { method: 'POST', body: formData });
        const data = await res.json();

        if (data.error) {
            alert('Error: ' + data.error);
            location.reload();
            return;
        }

        batchResults = data;
        isBatchExpanded = false;
        renderBatchResults(data);

        // Save to History
        saveToHistory({
            source: 'Batch Analysis',
            original_text: `Processed CSV File (${data.stats.total || 0} comments). Spam detected: ${data.stats.spam || 0}`,
            label: (data.stats.spam || 0) > 0 ? 'Judol' : 'Normal',
            confidence: data.stats.spam_pct || 0
        });
    } catch (err) {
        alert('Error: ' + err.message);
        location.reload();
    }
}

function renderBatchResults(data) {
    const stats = data.stats || {};

    // Stats
    document.getElementById('stat-total').textContent = (stats.total || 0).toLocaleString();
    document.getElementById('stat-spam').textContent = (stats.spam || 0).toLocaleString();
    document.getElementById('stat-spam-pct').textContent = (stats.spam_pct || 0) + '%';

    // Upload area → success
    const uploadCard = document.getElementById('upload-area');
    uploadCard.querySelector('.upload-inner').innerHTML = `
        <div style="font-size:48px;margin-bottom:12px;">✅</div>
        <h3>File Processed Successfully!</h3>
        <p>${stats.total} comments analyzed</p>
        <button class="btn-browse" onclick="location.reload()">Upload Another</button>`;

    // Show download button
    document.getElementById('btn-download-csv').style.display = 'inline-block';

    // Bottom section
    document.getElementById('batch-bottom').style.display = 'grid';

    // Donut chart
    drawDonut(stats.safe_pct || 0, stats.spam_pct || 0);
    document.getElementById('donut-pct').textContent = Math.round(stats.safe_pct || 0) + '%';

    // Table
    renderBatchTable();
}

function renderBatchTable() {
    if (!batchResults) return;
    const tbody = document.getElementById('batch-tbody');
    tbody.innerHTML = '';
    const results = batchResults.results || [];
    results.forEach(r => {
        const isSpam = r.label === 'Judol';
        tbody.innerHTML += `<tr>
            <td>${escapeHtml(r.text)}</td>
            <td>${escapeHtml(r.author)}</td>
            <td style="color:${isSpam ? '#ffb4ab' : '#b7b5b4'}">${r.confidence}%</td>
            <td><span class="status-badge ${isSpam ? 'spam' : 'safe'}">${isSpam ? 'SPAM' : 'SAFE'}</span></td>
        </tr>`;
    });
}

function drawDonut(safePct, spamPct) {
    const canvas = document.getElementById('donut-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const cx = 110, cy = 110, r = 85, lw = 20;

    ctx.clearRect(0, 0, 220, 220);

    // Background ring
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = lw;
    ctx.stroke();

    // Spam arc
    if (spamPct > 0) {
        const spamAngle = (spamPct / 100) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + spamAngle);
        ctx.strokeStyle = '#FF0000';
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.stroke();
    }
}

function downloadBatchCSV() {
    if (!batchResults || !batchResults.results) return;
    let csv = 'text,author,label,confidence\n';
    batchResults.results.forEach(r => {
        csv += `"${(r.full_text || r.text).replace(/"/g, '""')}","${r.author}","${r.label}",${r.confidence}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'spam_analysis_results.csv';
    a.click();
}

// ----------------------------------------------------------
// 6. HISTORY (localStorage)
// ----------------------------------------------------------
const HISTORY_KEY = 'spam_detector_history';
let historyDisplayCount = 10;

function saveToHistory(data) {
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    let conf = data.confidence || 0;
    if (conf <= 1 && data.source !== 'Batch Analysis' && data.source !== 'YouTube Fetcher') {
        conf = conf * 100;
    }

    history.unshift({
        id: Date.now(),
        text: data.original_text || '',
        label: data.label,
        confidence: Math.round(conf * 10) / 10,
        timestamp: new Date().toLocaleString('id-ID'),
        source: data.source || 'Manual Input',
    });
    // Keep max 200 entries
    if (history.length > 200) history.length = 200;
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function renderHistory() {
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    const search = (document.getElementById('history-search')?.value || '').toLowerCase();
    const filtered = search
        ? history.filter(h => h.text.toLowerCase().includes(search) || h.label.toLowerCase().includes(search))
        : history;

    const container = document.getElementById('history-list');
    const btnMore = document.getElementById('btn-load-more');

    if (filtered.length === 0) {
        container.innerHTML = '<p class="empty-state">Belum ada riwayat analisis. Mulai analisis di halaman Home.</p>';
        btnMore.style.display = 'none';
        return;
    }

    const toShow = filtered.slice(0, historyDisplayCount);
    container.innerHTML = toShow.map(h => {
        const isSpam = h.label === 'Judol';
        const snippet = h.text.length > 100 ? h.text.substring(0, 100) + '...' : h.text;
        return `
        <div class="history-card ${isSpam ? 'is-spam' : 'is-safe'}">
            <div class="history-top">
                <div class="history-score ${isSpam ? 'spam' : 'safe'}">${h.confidence}%</div>
                <div class="history-info">
                    <h4>${isSpam ? 'Spam Detected' : 'Safe Content'}</h4>
                    <span class="time">${h.timestamp} &bull; ${escapeHtml(h.source || 'Manual Input')}</span>
                </div>
                <div class="history-meta">
                    <span class="status-badge ${isSpam ? 'spam' : 'safe'}">${isSpam ? 'SPAM' : 'SAFE'}</span>
                </div>
            </div>
            <div class="history-snippet">"${escapeHtml(snippet)}"</div>
        </div>`;
    }).join('');

    btnMore.style.display = filtered.length > historyDisplayCount ? 'inline-block' : 'none';
}

function loadMoreHistory() {
    historyDisplayCount += 10;
    renderHistory();
}

function clearHistory() {
    if (confirm('Hapus semua riwayat analisis?')) {
        localStorage.removeItem(HISTORY_KEY);
        historyDisplayCount = 10;
        renderHistory();
    }
}

// ----------------------------------------------------------
// 7. FAQ ACCORDION
// ----------------------------------------------------------
function toggleFaq(el) {
    const item = el.parentElement;
    const wasOpen = item.classList.contains('open');
    // Close all
    document.querySelectorAll('.faq-item').forEach(f => {
        f.classList.remove('open');
        f.querySelector('.faq-chevron').textContent = '▸';
    });
    // Toggle current
    if (!wasOpen) {
        item.classList.add('open');
        item.querySelector('.faq-chevron').textContent = '▾';
    }
}

// ----------------------------------------------------------
// 8. THEME TOGGLE (Light/Dark)
// ----------------------------------------------------------
function toggleTheme() {
    document.body.classList.toggle('light-mode');
    const isLight = document.body.classList.contains('light-mode');
    const icon = document.getElementById('knob-icon');
    if (icon) {
        icon.textContent = isLight ? 'light_mode' : 'dark_mode';
    }
}

// ----------------------------------------------------------
// 9. YOUTUBE HELP MODAL
// ----------------------------------------------------------
function showYoutubeHelp() {
    document.getElementById('yt-help-modal').style.display = 'flex';
}

function closeYoutubeHelp() {
    document.getElementById('yt-help-modal').style.display = 'none';
}

// ----------------------------------------------------------
// 10. UTILITIES
// ----------------------------------------------------------
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Initialize history on page load
document.addEventListener('DOMContentLoaded', () => {
    renderHistory();
});
