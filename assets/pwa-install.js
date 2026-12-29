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
  const isStandalone = () => standalone.matches || navigator.standalone === true;
  let promptEvent = null, hint = null, dismissed = false, installing = false;
  function eligibleRoute() {
    return (location.pathname === root.pathname ||
      location.pathname === new URL('nebenkostenabrechnung/', root).pathname) &&
      !new URLSearchParams(location.search).has('modus') && !location.hash;
  }
  function removeHint() {
    hint?.remove();
    hint = null;
  }
  function refresh() {
    // Safari and other browsers without a direct install prompt never render
    // an instruction-only box. The browser's own install menu still works.
    if (!promptEvent || installing || dismissed || isStandalone() || !eligibleRoute()) {
      removeHint();
      return;
    }
    if (!document.body || hint?.isConnected) return;
    const target = document.querySelector('footer,.footer,.app > .footer-note');
    if (!target) return;
    hint = document.createElement('aside');
    hint.className = 'nic-pwa-install';
    hint.setAttribute('aria-labelledby', 'nicPwaInstallTitle');
    const title = document.createElement('strong');
    title.id = 'nicPwaInstallTitle';
    title.textContent = 'App speichern';
    const actions = document.createElement('div');
    actions.className = 'nic-pwa-install-actions';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Schließen';
    close.addEventListener('click', () => {
      dismissed = true;
      promptEvent = null;
      removeHint();
    });
    const install = document.createElement('button');
    install.type = 'button';
    install.className = 'nic-pwa-install-primary';
    install.textContent = 'Speichern';
    install.addEventListener('click', async () => {
      if (!promptEvent || installing || dismissed || isStandalone()) return;
      const event = promptEvent;
      promptEvent = null;
      installing = true;
      removeHint();
      try {
        // Called synchronously in the click's user-activation context. The
        // actual system confirmation is controlled by the browser.
        const result = await event.prompt();
        const choice = result?.outcome ? result : await event.userChoice;
        if (choice?.outcome === 'accepted') dismissed = true;
      } catch {
        // The single-use browser prompt is no longer available.
      } finally {
        installing = false;
        refresh();
      }
    });
    actions.append(close, install);
    hint.append(title, actions);
    target.before(hint);
  }
  window.addEventListener('beforeinstallprompt', event => {
    if (dismissed || isStandalone() || typeof event.prompt !== 'function') return;
    event.preventDefault();
    promptEvent = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    dismissed = true;
    promptEvent = null;
    removeHint();
  });
  standalone.addEventListener?.('change', refresh);
  window.addEventListener('nic-route-changed', refresh);
  window.addEventListener('popstate', refresh);
  window.addEventListener('hashchange', refresh);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh, {once:true});
  else refresh();
})();
