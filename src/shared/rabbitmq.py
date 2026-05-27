import os
import json
import aio_pika

RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://user:password@localhost:5672/")
QUEUE_NAME = "inference_logs"

async def get_rabbitmq_channel():
    connection = await aio_pika.connect_robust(RABBITMQ_URL)
    return await connection.channel()

async def publish_log_event(log_data: dict):
    try:
        connection = await aio_pika.connect_robust(RABBITMQ_URL)
        async with connection:
            channel = await connection.channel()
            queue = await channel.declare_queue(QUEUE_NAME, durable=True)
            
            await channel.default_exchange.publish(
                aio_pika.Message(
                    body=json.dumps(log_data).encode(),
                    delivery_mode=aio_pika.DeliveryMode.PERSISTENT
                ),
                routing_key=QUEUE_NAME
            )
    except Exception as e:
        print(f"Failed to publish to RabbitMQ: {e}")
