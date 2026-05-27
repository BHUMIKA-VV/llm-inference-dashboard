import time
import asyncio
from litellm import acompletion
from .rabbitmq import publish_log_event

async def generate_response_stream(
    model: str,
    messages: list,
    session_id: str,
    message_id: str
):
    start_time = time.time()
    
    streamed_text = ""
    status = "success"
    error_message = None
    
    prompt_preview = str(messages)
    
    try:
        response = await acompletion(
            model=model,
            messages=messages,
            stream=True
        )
        
        async for chunk in response:
            content = chunk.choices[0].delta.content
            if content:
                streamed_text += content
                yield content
                
    except Exception as e:
        status = "error"
        error_message = str(e)
        yield f"An error occurred: {error_message}"
    
    finally:
        latency_ms = (time.time() - start_time) * 1000
        
        from litellm import token_counter
        try:
            prompt_tokens = token_counter(model=model, messages=messages)
            completion_tokens = token_counter(model=model, text=streamed_text)
        except Exception:
            prompt_tokens = len(prompt_preview) // 4
            completion_tokens = len(streamed_text) // 4
            
        total_tokens = prompt_tokens + completion_tokens
        
        provider = model.split('/')[0] if '/' in model else "openai"
        
        log_data = {
            "message_id": message_id,
            "session_id": session_id,
            "model": model,
            "provider": provider,
            "latency_ms": latency_ms,
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "total_tokens": total_tokens,
            "prompt_preview": prompt_preview,
            "completion_preview": streamed_text,
            "status": status,
            "error_message": error_message
        }
        
        # Run publish asynchronously without blocking
        asyncio.create_task(publish_log_event(log_data))
