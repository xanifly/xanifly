import { context } from "xanix";
import { corsHeaders } from "../../../../events";

function buildWidgetScript(baseOrigin: string): string {
  return `(function(){
  if (window.__XANIFLY_LC_LOADED__) return;
  window.__XANIFLY_LC_LOADED__ = true;

  var script = document.currentScript || document.querySelector('script[data-widget-id]');
  var widgetId = script ? script.getAttribute('data-widget-id') : '';
  if (!widgetId) return;
  var baseUrl = ${JSON.stringify(baseOrigin)};

  var storageKey = 'xanifly_lc_visitor_' + widgetId;
  var visitorId = '';
  try {
    visitorId = localStorage.getItem(storageKey) || '';
    if (!visitorId) {
      visitorId = 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      localStorage.setItem(storageKey, visitorId);
    }
  } catch (e) {
    visitorId = 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  var cfg = { name: 'Live Chat', color: '#0084FF', welcomeMessage: 'Hi! How can we help you today?' };
  var open = false;
  var seenIds = {};
  var pollTimer = null;

  var btn = document.createElement('button');
  btn.setAttribute('aria-label', 'Open chat');
  btn.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483000;width:56px;height:56px;border-radius:9999px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 10px 28px rgba(0,0,0,0.22);transition:transform .15s ease;';
  btn.style.background = cfg.color;
  btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';

  var box = document.createElement('div');
  box.style.cssText = 'position:fixed;bottom:88px;right:20px;z-index:2147483000;width:340px;max-width:calc(100vw - 32px);height:480px;max-height:calc(100vh - 110px);background:#fff;color:#111;border-radius:18px;box-shadow:0 18px 48px rgba(0,0,0,0.2);display:none;flex-direction:column;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;border:1px solid rgba(0,0,0,0.08);';

  var header = document.createElement('div');
  header.style.cssText = 'padding:14px 16px;color:#fff;display:flex;align-items:center;justify-content:space-between;background:' + cfg.color + ';';
  var titleEl = document.createElement('div');
  titleEl.innerHTML = '<div style="font-size:15px;font-weight:700;line-height:1.2">' + cfg.name + '</div><div style="font-size:11px;opacity:.85;margin-top:2px">We typically reply in minutes</div>';
  var closeBtn = document.createElement('button');
  closeBtn.textContent = '×';
  closeBtn.style.cssText = 'background:transparent;border:none;color:#fff;font-size:22px;cursor:pointer;line-height:1;padding:0 4px;';
  header.appendChild(titleEl);
  header.appendChild(closeBtn);

  var messagesEl = document.createElement('div');
  messagesEl.style.cssText = 'flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px;background:#f8fafc;';

  function addBubble(text, mine, label) {
    var wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:' + (mine ? 'flex-end' : 'flex-start') + ';';
    var b = document.createElement('div');
    b.textContent = text;
    b.style.cssText = 'max-width:82%;padding:9px 13px;border-radius:16px;font-size:13.5px;line-height:1.4;white-space:pre-wrap;word-break:break-word;' + (mine ? ('background:' + cfg.color + ';color:#fff;') : 'background:#fff;color:#111;border:1px solid rgba(0,0,0,0.06);');
    wrap.appendChild(b);
    if (label) {
      var l = document.createElement('div');
      l.textContent = label;
      l.style.cssText = 'font-size:10px;color:#64748b;margin-top:2px;padding:0 4px;';
      wrap.appendChild(l);
    }
    messagesEl.appendChild(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  var form = document.createElement('form');
  form.style.cssText = 'padding:10px;border-top:1px solid rgba(0,0,0,0.07);display:flex;gap:8px;background:#fff;';
  var input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Write a message...';
  input.style.cssText = 'flex:1;border:1px solid rgba(0,0,0,0.12);border-radius:9999px;padding:9px 14px;font-size:13.5px;outline:none;';
  var sendBtn = document.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.textContent = 'Send';
  sendBtn.style.cssText = 'border:none;border-radius:9999px;padding:0 16px;color:#fff;font-size:13px;font-weight:600;cursor:pointer;background:' + cfg.color + ';';
  form.appendChild(input);
  form.appendChild(sendBtn);

  box.appendChild(header);
  box.appendChild(messagesEl);
  box.appendChild(form);
  document.body.appendChild(btn);
  document.body.appendChild(box);

  function pollReplies() {
    fetch(baseUrl + '/api/live-chat/message?widget=' + encodeURIComponent(widgetId) + '&visitor=' + encodeURIComponent(visitorId))
      .then(function(r){ return r.json(); })
      .then(function(data){
        if (!data || !Array.isArray(data.messages)) return;
        data.messages.forEach(function(m){
          if (!m || !m.id || seenIds[m.id]) return;
          seenIds[m.id] = true;
          addBubble(m.text, false, m.senderName || 'Support');
        });
      })
      .catch(function(){});
  }

  function setOpen(next) {
    open = next;
    box.style.display = open ? 'flex' : 'none';
    if (open) {
      input.focus();
      pollReplies();
      if (!pollTimer) pollTimer = setInterval(pollReplies, 2500);
    } else if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  btn.addEventListener('click', function(){ setOpen(!open); });
  closeBtn.addEventListener('click', function(){ setOpen(false); });

  form.addEventListener('submit', function(e){
    e.preventDefault();
    var text = (input.value || '').trim();
    if (!text) return;
    input.value = '';
    addBubble(text, true);
    fetch(baseUrl + '/api/live-chat/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ widgetId: widgetId, visitorId: visitorId, text: text })
    }).catch(function(){});
  });

  fetch(baseUrl + '/api/live-chat/config?widget=' + encodeURIComponent(widgetId))
    .then(function(r){ return r.json(); })
    .then(function(data){
      if (data && data.ok && data.widget) {
        cfg = data.widget;
        btn.style.background = cfg.color;
        header.style.background = cfg.color;
        sendBtn.style.background = cfg.color;
        titleEl.innerHTML = '<div style="font-size:15px;font-weight:700;line-height:1.2">' + cfg.name + '</div><div style="font-size:11px;opacity:.85;margin-top:2px">We typically reply in minutes</div>';
      }
      addBubble(cfg.welcomeMessage, false);
    })
    .catch(function(){ addBubble(cfg.welcomeMessage, false); });
})();`;
}

export async function GET() {
  const req = context().request;
  const url = new URL(req.url);
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const origin = fwdHost
    ? `${fwdProto || (fwdHost.startsWith("localhost") ? "http" : "https")}://${fwdHost}`
    : url.origin;

  return new Response(buildWidgetScript(origin), {
    status: 200,
    headers: corsHeaders({
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
    }),
  });
}
