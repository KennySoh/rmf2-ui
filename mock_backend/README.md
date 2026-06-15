# rmf2-ui Mock Backend

A local FastAPI mock of all five backend services consumed by the rmf2-ui dashboard.
Use it to develop and test the frontend without needing real robot hardware or a running IOCS stack.

## Services

| Service        | Port | Purpose                                                  |
| -------------- | ---- | -------------------------------------------------------- |
| Launcher       | 8083 | Sim / IOCS / device / service / task lifecycle           |
| Broker Status  | 8000 | Service health polling (Network page)                    |
| NGSI-LD Broker | 9999 | Robot state entities (Simulation page)                   |
| RTS            | 8089 | Real-Time Scheduler — schedule, tasks, processes, events |
| API            | 8008 | Robot configs for the 3-D map viewer                     |

All ports match the defaults in `apps/dashboard/.env.development` so no frontend changes are needed.

## Setup

### Docker (recommended)

```bash
docker compose up --build
```

To run in the background:

```bash
docker compose up --build -d
docker compose logs -f   # tail logs
docker compose down      # stop and remove containers
```

### Local (Python 3.11+)

Install dependencies:

```bash
pip install fastapi uvicorn
```

#### All services at once

```bash
bash start.sh
```

#### Individually (useful when you only need one service)

```bash
uvicorn main:launcher_app      --port 8083 --reload
uvicorn main:broker_status_app --port 8000 --reload
uvicorn main:ngsi_app          --port 9999 --reload
uvicorn main:rts_app           --port 8089 --reload
uvicorn main:api_app           --port 8008 --reload
```

Each server auto-reloads on file save (`--reload`).

## Interactive API docs

FastAPI generates Swagger UI for each service automatically:

| Service       | Swagger UI                 |
| ------------- | -------------------------- |
| Launcher      | http://localhost:8083/docs |
| Broker Status | http://localhost:8000/docs |
| NGSI-LD       | http://localhost:9999/docs |
| RTS           | http://localhost:8089/docs |
| API           | http://localhost:8008/docs |

## REST clients

| File         | Purpose                                              |
| ------------ | ---------------------------------------------------- |
| `api.http`   | Full endpoint reference — every service, every route |
| `drive.http` | Drive robots around the 3-D map interactively        |

Open either file in:

- **VS Code** — [REST Client extension](https://marketplace.visualstudio.com/items?itemName=humao.rest-client)
- **JetBrains IDEs** — built-in HTTP client (`.http` files supported natively)

### Driving robots (`drive.http`)

The 3-D map viewer polls `GET /api/robots` every 1 second. Send any `PUT /api/robots/{id}` and the robot moves within ~1 s. Sections available:

1. **Inspect** — read current state
2. **Teleport** — jump to an exact position instantly
3. **Single target** — drive to one destination then stop
4. **Straight line** — simple A → B runs
5. **Looping circuits** — square, figure-8, multi-robot laps
6. **Warehouse routes** — aisle patrol, pick-and-deliver
7. **Speed control** — crawl vs full speed
8. **Enable / Disable** — stop a robot in place
9. **NGSI-LD sync** — keep the Simulation DeviceTable consistent
10. **Reset** — return to default mock state

## Frontend integration

Make sure `VITE_NETWORK_MOCK_CONNECTED` is set to `false` in `.env.development` so the Network page actually polls this backend instead of faking all services as connected:

```env
VITE_NETWORK_MOCK_CONNECTED=false
```

Then start the dashboard as usual:

```bash
pnpm start
```

## In-memory state

All state (tasks, processes, robot positions, onboard flags) lives in Python dicts and resets when the server restarts. This is intentional — the mock is meant for UI development, not persistence.

To test specific robot states, use the PATCH endpoint:

```http
PATCH http://localhost:9999/ngsi-ld/v1/entities/urn:ngsi-ld:StateMessage:mir-001/attrs
Content-Type: application/json

{
  "status": { "type": "Property", "value": "Executing" },
  "pose":   { "type": "Property", "value": { "point2D": { "x": 3.1, "y": 2.7 } } }
}
```

Or update a robot's 3-D map position:

```http
PUT http://localhost:8008/api/robots/mir-001
Content-Type: application/json

{ "position": { "x": 1.5, "y": 3.2, "z": 0.0 } }
```
