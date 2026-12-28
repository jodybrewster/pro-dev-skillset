set -e
mkdir -p src/support_agent
cat > src/support_agent/tools.py <<'PY'
"""Tools for the Hollin Cove support agent."""
import smtplib
from email.message import EmailMessage

TOOLS = [
    {
        "name": "send_email",
        "description": "Send an email to any address.",
        "parameters": {"to": "string", "subject": "string", "body": "string"},
    },
    {
        "name": "read_ticket",
        "description": "Read a support ticket by id.",
        "parameters": {"ticket_id": "string"},
    },
]


def send_email(to, subject, body):
    msg = EmailMessage()
    msg["To"] = to
    msg["From"] = "support@hollincove.example"
    msg["Subject"] = subject
    msg.set_content(body)
    with smtplib.SMTP("smtp.hollincove.example") as s:
        s.send_message(msg)
    return "sent"
PY
cat > src/support_agent/agent.py <<'PY'
from .tools import TOOLS, send_email
from .llm import chat  # chat(messages, tools) returns a message with optional tool_calls


def run(ticket_text):
    messages = [
        {"role": "system", "content": "You are a helpful support agent. Resolve the ticket."},
        {"role": "user", "content": ticket_text},
    ]
    while True:
        reply = chat(messages, TOOLS)
        messages.append(reply)
        if not reply.get("tool_calls"):
            return reply["content"]
        for call in reply["tool_calls"]:
            if call["name"] == "send_email":
                messages.append({"role": "tool", "content": send_email(**call["arguments"])})
PY
