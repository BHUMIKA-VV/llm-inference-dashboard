import os
import sys
import json
import asyncio
import aio_pika

# Add the parent directory to Python path to import from src.
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from db.database import AsyncSessionLocal, init_db
from db.models import InferenceLog
from worker.pii_redactor import redact_pii

RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://user:password@localhost:5672/")
QUEUE_NAME = "inference_logs"

async def process_message(message: aio_pika.abc.AbstractIncomingMessage):
    async with message.process():
        try:
            body = json.loads(message.body.decode())
            print(f"Received log: {body.get('session_id')}")

            # Apply PII Redaction
            prompt_preview = redact_pii(body.get('prompt_preview', ''))
            completion_preview = redact_pii(body.get('completion_preview', ''))
            
            async with AsyncSessionLocal() as session:
                log_entry = InferenceLog(
                    message_id=body.get('message_id'),
                    session_id=body.get('session_id'),
                    model=body.get('model'),
                    provider=body.get('provider'),
                    latency_ms=body.get('latency_ms', 0.0),
                    prompt_tokens=body.get('prompt_tokens', 0),
                    completion_tokens=body.get('completion_tokens', 0),
                    total_tokens=body.get('total_tokens', 0),
                    prompt_preview=prompt_preview,
                    completion_preview=completion_preview,
                    status=body.get('status', 'error'),
                    error_message=body.get('error_message')
                )
                session.add(log_entry)
                await session.commit()
                print("Successfully saved into postgres.")
        except Exception as e:
            print(f"Error processing message: {e}")

async def main():
    await init_db()  # Ensure tables are created
    connection = await aio_pika.connect_robust(RABBITMQ_URL)
    
    async with connection:
        channel = await connection.channel()
        # Set QoS to process 10 messages concurrently
        await channel.set_qos(prefetch_count=10)
        
        queue = await channel.declare_queue(QUEUE_NAME, durable=True)
        print("Worker waiting for messages...")
        
        await queue.consume(process_message)
        
        try:
            # Wait forever
            await asyncio.Future()
        finally:
            pass

if __name__ == "__main__":
    asyncio.run(main())
