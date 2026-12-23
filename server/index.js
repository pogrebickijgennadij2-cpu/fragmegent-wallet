import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const INITIAL_BALANCE_CENTS = 100_000;
const MAX_AMOUNT_CENTS = 1_000_000;
const TEST_USER_ID = 'test-user';
const TEST_RECIPIENTS = [
  { id: 'test-alex', name: 'Алекс (тестовый аккаунт)' },
  { id: 'test-maria', name: 'Мария (тестовый аккаунт)' },
];

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function createState() {
  return {
    balances: new Map([
      [TEST_USER_ID, INITIAL_BALANCE_CENTS],
      ...TEST_RECIPIENTS.map(recipient => [recipient.id, 0]),
    ]),
    transactions: [],
    nextTransactionId: 1,
  };
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(payload));
}

async function readJson(request) {
  if (!request.headers['content-type']?.includes('application/json')) {
    throw new ApiError(415, 'Ожидается запрос с Content-Type: application/json.');
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16_384) {
      throw new ApiError(413, 'Размер запроса превышает допустимый предел.');
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(400, 'Некорректный JSON.');
  }
}

function parseAmount(value) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value * 100 > MAX_AMOUNT_CENTS ||
    !Number.isInteger(value * 100)
  ) {
    throw new ApiError(400, 'Укажите сумму от 0.01 до 10000.00 с точностью до двух знаков.');
  }
  return Math.round(value * 100);
}

function addTransaction(state, { accountId, type, direction, amountCents, description }) {
  const transaction = {
    id: `test-tx-${state.nextTransactionId++}`,
    type,
    direction,
    amount: amountCents / 100,
    description,
    createdAt: new Date().toISOString(),
  };
  state.transactions.unshift({ accountId, ...transaction });
  return transaction;
}

function getWallet(state) {
  return {
    mode: 'sandbox',
    currency: 'TEST-USDT',
    balance: state.balances.get(TEST_USER_ID) / 100,
    transactions: state.transactions
      .filter(transaction => transaction.accountId === TEST_USER_ID)
      .slice(0, 20)
      .map(({ accountId, ...transaction }) => transaction),
  };
}

export function createApiServer() {
  const state = createState();

  return createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');

    try {
      if (request.method === 'GET' && url.pathname === '/api/health') {
        sendJson(response, 200, { mode: 'sandbox', realFunds: false });
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/wallet') {
        sendJson(response, 200, { wallet: getWallet(state) });
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/recipients') {
        sendJson(response, 200, { recipients: TEST_RECIPIENTS });
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/deposits') {
        const { amount } = await readJson(request);
        const amountCents = parseAmount(amount);
        state.balances.set(
          TEST_USER_ID,
          state.balances.get(TEST_USER_ID) + amountCents,
        );
        addTransaction(state, {
          accountId: TEST_USER_ID,
          type: 'deposit',
          direction: 'in',
          amountCents,
          description: 'Тестовое пополнение',
        });
        sendJson(response, 201, {
          message: 'Тестовые средства добавлены. Реальные деньги не перемещались.',
          wallet: getWallet(state),
        });
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/transfers') {
        const { amount, recipientId } = await readJson(request);
        const recipient = TEST_RECIPIENTS.find(item => item.id === recipientId);
        if (!recipient) {
          throw new ApiError(400, 'Выберите получателя из списка тестовых аккаунтов.');
        }

        const amountCents = parseAmount(amount);
        const senderBalance = state.balances.get(TEST_USER_ID);
        if (amountCents > senderBalance) {
          throw new ApiError(409, 'Недостаточно тестовых средств для перевода.');
        }

        state.balances.set(TEST_USER_ID, senderBalance - amountCents);
        state.balances.set(
          recipient.id,
          state.balances.get(recipient.id) + amountCents,
        );
        addTransaction(state, {
          accountId: TEST_USER_ID,
          type: 'transfer',
          direction: 'out',
          amountCents,
          description: `Тестовый перевод: ${recipient.name}`,
        });
        addTransaction(state, {
          accountId: recipient.id,
          type: 'transfer',
          direction: 'in',
          amountCents,
          description: 'Тестовый перевод получен',
        });
        sendJson(response, 201, {
          message: 'Тестовый перевод выполнен. Реальные деньги не перемещались.',
          wallet: getWallet(state),
        });
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/reset') {
        const freshState = createState();
        state.balances = freshState.balances;
        state.transactions = freshState.transactions;
        state.nextTransactionId = freshState.nextTransactionId;
        sendJson(response, 200, {
          message: 'Тестовый кошелёк сброшен.',
          wallet: getWallet(state),
        });
        return;
      }

      sendJson(response, 404, { error: 'API-маршрут не найден.' });
    } catch (error) {
      if (error instanceof ApiError) {
        sendJson(response, error.status, { error: error.message });
        return;
      }
      console.error('Sandbox API error:', error);
      sendJson(response, 500, { error: 'Внутренняя ошибка тестового API.' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.API_PORT ?? 3001);
  const server = createApiServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`Sandbox API: http://127.0.0.1:${port} (test funds only)`);
  });
}
