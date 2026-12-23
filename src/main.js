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
  const userId = user?.id ? `ID: ${user.id}` : 'Демо-аккаунт';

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

function readBalance() {
  const storedValue = Number.parseFloat(localStorage.getItem('frag_balance') ?? '0');
  return Number.isFinite(storedValue) && storedValue >= 0 ? storedValue : 0;
}

function renderBalance() {
  const balance = readBalance();
  document.getElementById('balance').innerHTML =
    `${balance.toFixed(2)} <span>USDT</span>`;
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
  renderBalance();
  event.currentTarget.classList.add('spinning');
  window.setTimeout(() => event.currentTarget.classList.remove('spinning'), 450);
});

document.querySelectorAll('[data-action]').forEach(button => {
  button.addEventListener('click', () => {
    showToast('Операции отключены: это демонстрационный интерфейс.');
  });
});

document.getElementById('clear-data').addEventListener('click', () => {
  localStorage.removeItem('frag_balance');
  renderBalance();
  showToast('Локальные данные сброшены.');
});

renderProfile();
renderBalance();
document.getElementById('today-label').textContent =
  new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date())
    .toLocaleUpperCase('ru-RU');
