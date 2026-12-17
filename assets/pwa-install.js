/* Online-only installation assistance. Never stores account or settlement data. */
(() => {
  'use strict';
  const manifest = document.querySelector('link[rel="manifest"]');
  if (!manifest || !window.isSecureContext || window.top !== window.self) return;
  const root = new URL('./', manifest.href);
  // The isolated Pages preview deliberately unregisters service workers.
  if ('serviceWorker' in navigator && !location.hostname.endsWith('.github.io')) {
    const worker = new URL('service-worker.js', root);
    navigator.serviceWorker.getRegistration(root.href).then(registration => {
      if (!registration) return navigator.serviceWorker.register(worker.href, {scope: root.href, updateViaCache:'none'});
    }).catch(error => console.warn('ImmoCheck app registration:', error));
  }
  const standalone = matchMedia('(display-mode: standalone)');
  const ios = /iPhone|iPod/i.test(navigator.userAgent);
  const phone = ios || /Android.*Mobile/i.test(navigator.userAgent) || navigator.userAgentData?.mobile === true;
  if (!phone || standalone.matches || navigator.standalone === true) return;
  let promptEvent = null, hint = null, dismissed = false;
  function show() {
    if (dismissed || standalone.matches || navigator.standalone === true || hint || !document.body) return;
    if (location.pathname !== root.pathname && location.pathname !== new URL('nebenkostenabrechnung/',root).pathname) return;
    if (new URLSearchParams(location.search).has('modus') || location.hash) return;
    const target = document.querySelector('footer,.footer,.app > .footer-note');
    if (!target) return;
    hint = document.createElement('aside');
    hint.setAttribute('aria-label','App installieren');
    hint.style.cssText='max-width:680px;margin:16px auto;padding:12px 16px;border:1px solid #e2e9e5;border-radius:12px;background:#fff;color:#172033;box-sizing:border-box;font:inherit;';
    const title = document.createElement('strong'); title.textContent='ImmoCheck als App nutzen';
    const note = document.createElement('p');
    note.textContent=ios ? 'In Safari: Teilen → Zum Home-Bildschirm → Als Web-App öffnen.' : 'Im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.';
    const install = document.createElement('button'); install.type='button';install.textContent='App installieren';install.hidden=!promptEvent;
    install.addEventListener('click',async()=>{if(!promptEvent)return;const event=promptEvent;promptEvent=null;install.hidden=true;try{await event.prompt();const choice=await event.userChoice;if(choice.outcome==='accepted'){dismissed=true;hint?.remove();}}catch{}});
    const close = document.createElement('button');close.type='button';close.textContent='Schließen';close.addEventListener('click',()=>{dismissed=true;hint?.remove();});
    hint.append(title,note,install,close);target.before(hint);
  }
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;if(hint?.isConnected){hint.querySelector('button').hidden=false;}else show();});
  window.addEventListener('appinstalled',()=>{dismissed=true;hint?.remove();});
  const refresh=()=>{if(new URLSearchParams(location.search).has('modus')||location.hash||standalone.matches){hint?.remove();hint=null;}else show();};
  window.addEventListener('nic-route-changed',refresh);
  window.addEventListener('popstate',refresh);
  window.addEventListener('hashchange',refresh);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',show,{once:true});else show();
})();
