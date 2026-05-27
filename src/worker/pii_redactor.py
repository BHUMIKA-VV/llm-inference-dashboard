import re

# Simple PII redaction using regex for demo purposes
# E.g., matching emails and 10-digit phone numbers
EMAIL_REGEX = r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+'
PHONE_REGEX = r'\b\d{3}[-.]?\d{3}[-.]?\d{4}\b'

def redact_pii(text: str) -> str:
    if not text:
        return text
    text = re.sub(EMAIL_REGEX, "[EMAIL_REDACTED]", text)
    text = re.sub(PHONE_REGEX, "[PHONE_REDACTED]", text)
    return text
