# Lightweight LLM Inference Logging & Ingestion System

This repository contains a full-stack system for an LLM chatbot application with a lightweight ingestion pipeline built entirely around observing, cataloging, and dashboarding inference analytics.

## Quickstart (Docker Compose)

The easiest way to run the entire system (Database, Message Broker, API, Worker, and Frontend UI) is using Docker Compose.

1. Create a `.env` file in the `src/` directory (or edit docker-compose.yml) with your actual API keys:
   ```env
   OPENAI_API_KEY=sk-...
   ANTHROPIC_API_KEY=sk-...
   GEMINI_API_KEY=AIza...
   ```
2. Build and start the services:
   ```bash
   docker-compose up --build
   ```
3. Open your browser to `http://localhost:5173` to view the application UI.

## Architecture & Notes

### System Components
1. **Frontend**: React + Vite UI showcasing a Chat Interface (with streaming + cancel capability) and an Analytics Dashboard.
2. **API Backend**: FastAPI application that manages `Conversations`, `Messages`, and handles proxying LLM requests securely using `litellm`. 
3. **LLM SDK**: A simple wrapper inside the backend that measures start/end latency, calculates/estimates token usage, and asynchronously drops an `InferenceLog` event payload to RabbitMQ without blocking the HTTP response.
4. **Message Broker**: RabbitMQ decouples the chat application from the ingestion pipeline ensuring 0 performance drag on the end user.
5. **Ingestion Worker**: A Python worker consuming items from RabbitMQ. It sanitizes requests (PII redaction using Regex) and saves `InferenceLogs` securely to PostgreSQL using SQLAlchemy. 
6. **Database**: PostgreSQL storing 3 relational tables: `Conversations`, `Messages`, and `InferenceLogs`.

### Ingestion Flow & Logging Strategy
When an end-user sends a chat message, the Backend API directly stores the User and Assistant `Message` objects into PostgreSQL for immediate availability to the UI. The call to the LLM Provider is wrapped by the SDK, which streams the response chunks down to the client. Upon stream completion (or failure), the SDK compiles the inference telemetry (model, metrics, preview snippet, error status) and drops it to RabbitMQ queue `inference_logs` via an asyncio background task.
The Ingestion Worker pulls from this queue, scrubs Email and Phone numbers (PII redaction), and inserts the row into Postgres.

### Scaling Considerations
By splitting the data storage (FastAPI handles UI state; Worker handles Telemetry state), the Telemetry pipeline can be scaled independently. If the LLM wrapper starts generating 1000s of events per second, we can simply spin up more worker instances (the K8s manifest specifies 3 replicas by default). PostgreSQL should be scaled with read-replicas for the analytics dashboard if query load becomes too heavy.

### Failure Handling Assumptions
The system assumes At-Least-Once delivery using RabbitMQ persistent messages and robust connection handling. If the ingestion worker fails halfway through a DB commit, the AMQP message is un-acked and re-queued.

## Schema Design Decisions & Tradeoffs
**Schema**: 
- `Conversations`: 1-to-many with Messages.
- `Messages`: Contains raw content for the UI to reconstruct chat logs.
- `InferenceLogs`: Linked to `Messages` (`message_id=fk`), containing `latency`, `tokens`, `provider`, `PII-redacted previews`, and `error_message`.

**Tradeoffs**:
- Separating `InferenceLogs` from `Messages` prevents us from slowing down the primary conversational fetches with dense analytical metadata.
- PII redaction is done asynchronously in the ingestion worker. Thus, if the primary `Messages` table is breached, PII might technically be visible there unless it was *also* scrubbed upon initial row creation (in a production setting, Presidio analyzer would scrub upstream).
- The token counter in streaming uses simple character estimation fallback to avoid blocking the async event loop with heavy BPE tokenization.

## Future Improvements
- Implement a true PII engine like Microsoft Presidio instead of simple regex lists.
- Add OpenTelemetry trace IDs to correlate the `Message` creation, LLM inference, and Postgres DB commits in Datadog/Jaeger.
- Add ClickHouse or TimescaleDB for the `inference_logs` table (better for analytical aggregations like `avg(latency)`).

## Kubernetes
Basic Kubernetes deployment files are available under `k8s/deployment.yaml`. They can be deployed via:
`kubectl apply -f k8s/deployment.yaml`
