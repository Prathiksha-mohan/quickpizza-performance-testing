export const BASE_URL = 'https://quickpizza.grafana.com';

export const thresholds = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<800'],
};