import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, thresholds } from '../config/options.js';

export const options = { vus: 1, duration: '30s', thresholds };

export default function () {
  const res = http.get(`${BASE_URL}/api/quotes`);
  check(res, { 'status 200': (r) => r.status === 200 });
  sleep(1);
}