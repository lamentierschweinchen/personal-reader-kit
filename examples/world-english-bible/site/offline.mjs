const $ = selector => document.querySelector(selector);
const scope = new URL('./', import.meta.url).href;
const workerUrl = new URL('./sw.js', import.meta.url).href;

async function getStatus(worker) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      reject(Error('Offline status did not respond.'));
    }, 10000);
    channel.port1.onmessage = event => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(event.data.receipt);
    };
    worker.postMessage('OFFLINE_STATUS', [channel.port2]);
  });
}

async function currentRegistration() {
  const registration = await navigator.serviceWorker.getRegistration(scope);
  if (registration?.scope === scope) return registration;
}

async function activeWorker(registration) {
  if (registration.active?.state === 'activated') return registration.active;
  const worker = registration.installing || registration.waiting || registration.active;
  if (!worker) throw Error('Could not start offline storage.');
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      worker.removeEventListener('statechange', check);
      reject(Error('Offline storage did not start.'));
    }, 10000);
    function check() {
      if (!['activated', 'redundant'].includes(worker.state)) return;
      clearTimeout(timer);
      worker.removeEventListener('statechange', check);
      if (worker.state === 'activated') resolve(worker);
      else reject(Error('Offline storage did not start.'));
    }
    worker.addEventListener('statechange', check);
    check();
  });
}

export function attachOffline() {
  const status = $('#offline-status');
  const save = $('#offline-save');
  const displayReceipt = receipt => {
    if (receipt?.outdated) {
      status.textContent = 'An earlier offline copy is ready. Save this edition to update it.';
      return;
    }
    status.textContent = receipt
      ? `Offline copy ready: ${receipt.count} verified files, including the complete text and both folio images.`
      : 'The edition has not been completely saved for offline reading.';
  };
  if ('serviceWorker' in navigator) {
    currentRegistration().then(registration => registration?.update()).catch(() => {});
  }
  async function refresh() {
    if (!('serviceWorker' in navigator)) {
      status.textContent = 'This browser does not support offline storage.';
      save.disabled = true;
      return;
    }
    const registration = await currentRegistration();
    if (registration?.active?.scriptURL !== workerUrl) {
      status.textContent = 'The edition has not been saved for offline reading.';
      return;
    }
    displayReceipt(await getStatus(registration.active));
  }
  async function refreshDialog() {
    if (save.disabled) return;
    try {
      await refresh();
    } catch (error) {
      status.textContent = `Could not check the offline copy: ${error.message}`;
    }
  }
  $('#offline-open').addEventListener('click', () => {
    $('#offline').showModal();
    refreshDialog();
  });
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if ($('#offline').open) refreshDialog();
  });
  save.addEventListener('click', async () => {
    save.disabled = true;
    status.textContent = 'Saving and verifying the edition…';
    try {
      const registration = await navigator.serviceWorker.register(workerUrl, {scope});
      const worker = await activeWorker(registration);
      worker.postMessage('PREPARE_OFFLINE');
    } catch (error) {
      save.disabled = false;
      status.textContent = `Offline copy was not completed: ${error.message}`;
    }
  });
  navigator.serviceWorker?.addEventListener('message', event => {
    if (event.source?.scriptURL !== workerUrl) return;
    const message = event.data;
    if (message?.type === 'OFFLINE_PROGRESS') status.textContent = `Saving and verifying: ${message.done} of ${message.total} files.`;
    if (message?.type === 'OFFLINE_DONE') {
      save.disabled = false;
      displayReceipt(message.receipt);
    }
    if (message?.type === 'OFFLINE_ERROR') {
      save.disabled = false;
      status.textContent = `Offline copy was not completed: ${message.message}`;
    }
  });
}
