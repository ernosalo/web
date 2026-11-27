/**
 * ErrorLogger — lightweight in-app logging for troubleshooting.
 * Captures info/warn/error events plus uncaught errors and rejections,
 * and can render them into a panel element for on-device inspection
 * (useful since mobile browsers don't expose a console easily).
 */
const ErrorLogger = (() => {
  const logs = [];
  const MAX_LOGS = 200;
  let panelEl = null;

  function record(level, message, detail) {
    const entry = {
      time: new Date().toISOString(),
      level,
      message,
      detail: detail || null
    };
    logs.push(entry);
    if (logs.length > MAX_LOGS) logs.shift();
    if (level === 'error') {
      console.error(`[${entry.time}] ${message}`, detail || '');
    } else if (level === 'warn') {
      console.warn(`[${entry.time}] ${message}`, detail || '');
    }
    if (panelEl && !panelEl.closest('.hidden')) render();
  }

  function info(message, detail) { record('info', message, detail); }
  function warn(message, detail) { record('warn', message, detail); }
  function error(message, detail) { record('error', message, detail); }

  function getLogs() { return logs.slice(); }

  function clear() {
    logs.length = 0;
    render();
  }

  function attachPanel(element) {
    panelEl = element;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function render() {
    if (!panelEl) return;
    panelEl.innerHTML = logs.slice().reverse().map(l => {
      const time = l.time.split('T')[1].split('.')[0];
      const detail = l.detail ? ` ${escapeHtml(JSON.stringify(l.detail))}` : '';
      return `<div class="log-row log-${l.level}"><span class="log-time">${time}</span><span class="log-msg">${escapeHtml(l.message)}${detail}</span></div>`;
    }).join('') || '<div class="log-row">No logs yet.</div>';
  }

  window.addEventListener('error', (e) => {
    error(e.message, { file: e.filename, line: e.lineno, col: e.colno });
  });
  window.addEventListener('unhandledrejection', (e) => {
    error('Unhandled promise rejection', { reason: String(e.reason) });
  });

  return { info, warn, error, getLogs, clear, attachPanel, render };
})();
