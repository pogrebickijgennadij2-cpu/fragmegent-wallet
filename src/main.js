import './style.css';

const telegram = window.Telegram?.WebApp;
telegram?.ready();
telegram?.expand();

const user = telegram?.initDataUnsafe?.user ?? null;
const pageTitles = {
  home: 'Главная',
  history: 'История операций',
  support: 'Поддержка',
  settings: 'Настройки',
  profile: 'Профиль',
};

function setAvatar(element, name, photoUrl) {
  if (!element) return;
  element.textContent = name?.trim()?.[0]?.toLocaleUpperCase('ru') ?? 'Г';
  if (photoUrl) {
    element.style.backgroundImage = `url("${photoUrl}")`;
    element.classList.add('has-photo');
  }
}

function renderProfile() {
  const name = user?.first_name ?? 'Гость';
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || name;
  const photoUrl = user?.photo_url ?? '';
  const userId = user?.id ? `ID: ${user.id}` : 'Тестовый аккаунт';

  document.getElementById('welcome-title').textContent = `Добро пожаловать, ${name}!`;
  document.getElementById('account-name').textContent = fullName;
  document.getElementById('sidebar-name').textContent = fullName;
  document.getElementById('sidebar-id').textContent = userId;
  document.getElementById('profile-name').textContent = fullName;
  document.getElementById('profile-id').textContent = userId;

  setAvatar(document.getElementById('sidebar-avatar'), name, photoUrl);
  setAvatar(document.getElementById('topbar-avatar'), name, photoUrl);
  setAvatar(document.getElementById('profile-avatar'), name, photoUrl);
}

async function requestApi(path, options = {}) {
  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers: options.body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Тестовый API вернул некорректный ответ.');
  }

  if (!response.ok) {
    throw new Error(payload.error ?? `Ошибка API (${response.status}).`);
  }
  return payload;
}

function renderTransactions(wallet) {
  const homeList = document.getElementById('home-transactions');
  const historyList = document.getElementById('history-transactions');
  homeList.replaceChildren();
  historyList.replaceChildren();

  wallet.transactions.forEach((transaction, index) => {
    const row = document.createElement('article');
    row.className = 'transaction-row';

    const icon = document.createElement('span');
    icon.className = 'transaction-icon';
    icon.textContent = transaction.direction === 'in' ? '↓' : '↗';

    const details = document.createElement('div');
    details.className = 'transaction-details';
    const description = document.createElement('strong');
    description.textContent = transaction.description;
    const date = document.createElement('small');
    date.textContent = new Intl.DateTimeFormat('ru-RU', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(transaction.createdAt));
    details.append(description, date);

    const amount = document.createElement('span');
    amount.className = 'transaction-amount';
    const sign = transaction.direction === 'in' ? '+' : '−';
    amount.textContent = `${sign}${Number(transaction.amount).toFixed(2)} TEST-USDT`;
    row.append(icon, details, amount);
    historyList.append(row);
    if (index < 4) homeList.append(row.cloneNode(true));
  });

  document.getElementById('home-empty').hidden = wallet.transactions.length > 0;
  document.getElementById('history-empty').hidden = wallet.transactions.length > 0;
}

function renderWallet(wallet) {
  if (
    wallet.mode !== 'sandbox' ||
    wallet.currency !== 'TEST-USDT' ||
    !Number.isFinite(wallet.balance) ||
    wallet.balance < 0 ||
    !Array.isArray(wallet.transactions)
  ) {
    throw new Error('Ответ тестового API не соответствует ожидаемому формату.');
  }

  document.getElementById('balance').innerHTML =
    `${wallet.balance.toFixed(2)} <span>TEST-USDT</span>`;
  document.getElementById('api-status').textContent =
    'Sandbox подключён · реальные деньги не используются';
  renderTransactions(wallet);
}

async function refreshWallet(showError = false) {
  try {
    const { wallet } = await requestApi('/api/wallet');
    renderWallet(wallet);
  } catch (error) {
    document.getElementById('balance').innerHTML = '— <span>TEST-USDT</span>';
    document.getElementById('api-status').textContent =
      'API недоступен · выполните npm run api';
    document.getElementById('home-empty').hidden = false;
    document.getElementById('history-empty').hidden = false;
    document.getElementById('home-transactions').replaceChildren();
    document.getElementById('history-transactions').replaceChildren();
    if (showError) showToast(error.message);
  }
}

function navigate(pageId) {
  const page = document.getElementById(`page-${pageId}`);
  if (!page) return;

  document.querySelectorAll('.page').forEach(item => item.classList.remove('active'));
  page.classList.add('active');

  document.querySelectorAll('[data-page]').forEach(item => {
    item.classList.toggle('active', item.dataset.page === pageId);
  });

  document.getElementById('current-section').textContent = pageTitles[pageId];
  document.getElementById('sidebar').classList.remove('sidebar-open');
  document.getElementById('mobile-menu').setAttribute('aria-expanded', 'false');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

let toastTimer;
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2800);
}

document.querySelectorAll('[data-page]').forEach(button => {
  button.addEventListener('click', event => {
    event.preventDefault();
    navigate(button.dataset.page);
  });
});

document.getElementById('mobile-menu').addEventListener('click', event => {
  const sidebar = document.getElementById('sidebar');
  const isOpen = sidebar.classList.toggle('sidebar-open');
  event.currentTarget.setAttribute('aria-expanded', String(isOpen));
});

document.getElementById('refresh-balance').addEventListener('click', event => {
  const button = event.currentTarget;
  void refreshWallet(true);
  button.classList.add('spinning');
  window.setTimeout(() => button.classList.remove('spinning'), 450);
});

const operationDialog = document.getElementById('operation-dialog');
const operationForm = document.getElementById('operation-form');
const operationError = document.getElementById('operation-error');
let operationType;

async function openOperation(type) {
  operationType = type;
  operationForm.reset();
  operationError.textContent = '';

  const isTransfer = type === 'transfer';
  document.getElementById('operation-title').textContent =
    isTransfer ? 'Тестовый перевод' : 'Тестовое пополнение';
  document.getElementById('operation-description').textContent =
    isTransfer
      ? 'Выберите тестовый аккаунт. Тестовые единицы не имеют денежной стоимости.'
      : 'Будут добавлены тестовые единицы без денежной стоимости.';
  document.getElementById('operation-submit').textContent =
    isTransfer ? 'Выполнить тестовый перевод' : 'Добавить тестовые единицы';
  document.getElementById('recipient-row').hidden = !isTransfer;

  if (isTransfer) {
    try {
      const { recipients } = await requestApi('/api/recipients');
      const selector = document.getElementById('recipient-select');
      selector.replaceChildren(...recipients.map(recipient => {
        const option = document.createElement('option');
        option.value = recipient.id;
        option.textContent = recipient.name;
        return option;
      }));
    } catch (error) {
      operationError.textContent = error.message;
    }
  }

  operationDialog.showModal();
}

document.querySelectorAll('[data-action]').forEach(button => {
  button.addEventListener('click', () => {
    void openOperation(button.dataset.action);
  });
});

document.getElementById('close-operation').addEventListener('click', () => {
  operationDialog.close();
});

operationForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submitButton = document.getElementById('operation-submit');
  const amount = Number(document.getElementById('operation-amount').value);
  const body = { amount };
  if (operationType === 'transfer') {
    body.recipientId = document.getElementById('recipient-select').value;
  }

  submitButton.disabled = true;
  operationError.textContent = '';
  try {
    const endpoint = operationType === 'transfer' ? '/api/transfers' : '/api/deposits';
    const result = await requestApi(endpoint, { method: 'POST', body });
    renderWallet(result.wallet);
    operationDialog.close();
    showToast(result.message);
  } catch (error) {
    operationError.textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
});

document.getElementById('clear-data').addEventListener('click', async () => {
  try {
    const result = await requestApi('/api/reset', { method: 'POST' });
    renderWallet(result.wallet);
    showToast(result.message);
  } catch (error) {
    showToast(error.message);
  }
});

const verificationDialog = document.getElementById('verification-dialog');
const verificationVideo = document.getElementById('verification-video');
const cameraError = document.getElementById('camera-error');
let verificationStream;

function stopVerificationCamera() {
  verificationStream?.getTracks().forEach(track => track.stop());
  verificationStream = undefined;
  verificationVideo.srcObject = null;
  document.getElementById('camera-frame').classList.remove('camera-active');
  document.getElementById('camera-placeholder').hidden = false;
  document.getElementById('start-camera').textContent = 'Включить камеру';
}

document.getElementById('open-verification').addEventListener('click', () => {
  cameraError.textContent = '';
  verificationDialog.showModal();
});

document.getElementById('close-verification').addEventListener('click', () => {
  verificationDialog.close();
});

verificationDialog.addEventListener('close', stopVerificationCamera);

document.getElementById('start-camera').addEventListener('click', async event => {
  const startButton = event.currentTarget;
  cameraError.textContent = '';

  if (verificationStream) {
    stopVerificationCamera();
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.textContent = 'Камера недоступна. Откройте страницу по HTTPS в поддерживаемом браузере.';
    return;
  }

  try {
    verificationStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user' },
      audio: false,
    });
    verificationVideo.srcObject = verificationStream;
    await verificationVideo.play();
    document.getElementById('camera-frame').classList.add('camera-active');
    document.getElementById('camera-placeholder').hidden = true;
    startButton.textContent = 'Выключить камеру';
  } catch (error) {
    stopVerificationCamera();
    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
      cameraError.textContent = 'Нет доступа к камере. Разрешите доступ в настройках браузера.';
      return;
    }
    if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      cameraError.textContent = 'Камера не найдена на этом устройстве.';
      return;
    }
    cameraError.textContent = `Не удалось открыть камеру: ${error.message}`;
  }
});

renderProfile();
void refreshWallet();
document.getElementById('today-label').textContent =
  new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date())
    .toLocaleUpperCase('ru-RU');
