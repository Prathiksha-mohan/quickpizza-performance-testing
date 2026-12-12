# QuickPizza Performance Testing with k6

## Objective
Measure how Grafana's QuickPizza demo app behaves under increasing load, using k6. Covers smoke, load, a multi-step user journey, and a step test.

## Tools
k6, GitHub Actions, k6 web dashboard (HTML reports)

## Target
`https://quickpizza.grafana.com` (public demo), tested from Sri Lanka. Roughly 270-300ms of every request is network distance, so treat the numbers as a baseline for my location.

## Test scenarios

| Test | File | Load | Duration | Purpose |
|---|---|---|---|---|
| Smoke | `tests/smoke-test.js` | 1 VU | 30s | Confirm script and app work |
| Load | `tests/load-test.js` | up to 10 VUs | 2m | `GET /api/quotes` under normal load |
| Journey | `tests/journey-test.js` | up to 5 VUs | 2m | Config, quotes, login, tools, pizza, rating |
| Step | `tests/step-test.js` | 5 then 10 VUs | 2m30s | Does latency change as load doubles? |

## Thresholds (SLOs)
- `http_req_failed` rate < 1%
- `http_req_duration` p(95) < 800ms
- `pizza_duration` p(95) < 1000ms (journey and step tests)

Chosen because the app's baseline p95 is about 370ms, so 800ms leaves headroom while still catching real degradation.

## Results

| Test | VUs | p(95) | avg | Error rate | Req/s |
|---|---|---|---|---|---|
| Smoke | 1 | 372ms | 312ms | 0% | 0.74 |
| Load | 10 | 314ms | 284ms | 0% | 5.88 |
| Journey | 5 | 360ms | 291ms | 0% | 6.71 |
| Step | 10 | TODO | TODO | TODO | TODO |

`POST /api/pizza` p(95): 385ms in the journey test (TODO in step test).

## Analysis
- Latency stayed flat as load grew from 1 to 10 VUs. The slightly lower latency under load comes from connection reuse (keep-alive), not a faster app.
- `POST /api/pizza` was about 50ms slower than the average request, so recommendation logic was not a bottleneck at this load.
- TODO: one sentence on whether p95 changed between 5 and 10 VUs in the step test.

## Issue found while building the tests
`/api/tools` returned **401 Unauthorized** in my first journey run, which pushed `http_req_failed` to 16.66% and failed the threshold. I found the cause with `k6 run --http-debug`: the endpoint requires an auth token, and I had placed it before login. I moved it after login and the error rate dropped to 0%.

## Scope and limitations
- Stress and spike tests were not run. The only target was Grafana's shared public demo, and pushing it to failure would affect other users. Load was capped at 10 VUs.
- CI runs from a GitHub datacenter, so latency there will differ from my local numbers.
- The demo's login returns a static-looking token, so auth behavior is not representative of a real system.

## Next steps
Run QuickPizza locally with Docker and add stress and spike tests to find the breaking point.

## How to run
```bash
k6 run tests/smoke-test.js
k6 run tests/load-test.js
k6 run tests/journey-test.js
k6 run tests/step-test.js

# with HTML report (PowerShell)
$env:K6_WEB_DASHBOARD="true"
$env:K6_WEB_DASHBOARD_EXPORT="reports/step-report.html"
k6 run tests/step-test.js

```
