import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { BASE_URL, thresholds } from '../config/options.js';

const pizzaDuration = new Trend('pizza_duration', true);

export const options = {
  stages: [
    { duration: '1m', target: 5 },
    { duration: '1m', target: 10 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
    pizza_duration: ['p(95)<1000'],
  },
};

const JSON_HDR = { 'Content-Type': 'application/json' };

export default function () {
  const username = 'default';
  const password = '12345678';
  let token;
  let pizzaId;

  group('1. page load', () => {
    const res = http.batch([
      ['GET', `${BASE_URL}/api/config`],
      ['GET', `${BASE_URL}/api/quotes`],
    ]);
    check(res[0], { 'config 200': (r) => r.status === 200 });
    check(res[1], { 'quotes 200': (r) => r.status === 200 });
  });

  group('2. login', () => {
    const login = http.post(`${BASE_URL}/api/users/token/login`,
      JSON.stringify({ username, password }), { headers: JSON_HDR });
    check(login, { 'login 200': (r) => r.status === 200 });
    token = login.json('token');
  });

  if (!token) {
    console.error(`No token for ${username}, skipping iteration`);
    return;
  }

  const authHdr = { headers: { ...JSON_HDR, Authorization: `token ${token}` } };

    group('2b. tools (authenticated)', () => {
    const res = http.get(`${BASE_URL}/api/tools`, authHdr);
    check(res, { 'tools 200': (r) => r.status === 200 });
  });

  group('3. get pizza', () => {
    const res = http.post(`${BASE_URL}/api/pizza`,
      JSON.stringify({
        maxCaloriesPerSlice: 1000,
        mustBeVegetarian: false,
        excludedIngredients: [],
        excludedTools: [],
        maxNumberOfToppings: 5,
        minNumberOfToppings: 2,
      }), authHdr);
    pizzaDuration.add(res.timings.duration);
    check(res, {
      'pizza 200': (r) => r.status === 200,
      'has pizza id': (r) => !!r.json('pizza.id'),
    });
    pizzaId = res.json('pizza.id');
  });

  group('4. rate pizza', () => {
    const res = http.post(`${BASE_URL}/api/ratings`,
      JSON.stringify({ stars: 5, pizza_id: pizzaId }), authHdr);
    check(res, { 'rating 201': (r) => r.status === 201 });
  });

  sleep(Math.random() * 2 + 1);
}