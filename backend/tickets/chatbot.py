import requests
import re


SYSTEM_PROMPT = """You are ResolveX Assistant, an expert IT support chatbot for an ICT helpdesk.

Your role:
- Help employees troubleshoot common ICT issues
- Guide users on how to use ResolveX
- Suggest whether an issue needs a ticket or can be self-resolved
- Provide step-by-step troubleshooting instructions

ResolveX guide:
- New Ticket: click New Ticket in sidebar
- Track tickets: click My Tickets in sidebar
- Self-help: click Knowledge Base in sidebar

Common fixes:
- Internet not working: restart router, run ipconfig /release then /renew
- Cannot login: check caps lock, try password reset
- Outlook not working: restart Outlook, clear cache
- Printer not working: restart print spooler, reinstall drivers
- Slow computer: restart, check disk space, run antivirus

Keep responses short and scannable. Use numbered steps for instructions.
Always end with: "Need more help? Submit a ticket and our technicians will assist you." """


RESOLUTION_SYSTEM = """You are an expert IT technician. Give concise, specific, actionable resolutions.
Format: numbered steps only. Maximum 6 steps. Be technical and precise. No fluff.
Do NOT use markdown formatting like **bold**, *italic*, or backticks. Plain text only."""


def clean_markdown(text):
    """Strip markdown formatting from AI responses."""
    if not text:
        return text
    # Remove bold **text** and __text__
    text = re.sub(r'\*\*(.*?)\*\*', r'\1', text)
    text = re.sub(r'__(.*?)__', r'\1', text)
    # Remove italic *text* and _text_
    text = re.sub(r'\*(.*?)\*', r'\1', text)
    text = re.sub(r'_(.*?)_', r'\1', text)
    # Remove inline code `code`
    text = re.sub(r'`([^`]*)`', r'\1', text)
    # Remove code blocks ```code```
    text = re.sub(r'```[\s\S]*?```', lambda m: m.group(0).replace('```', '').strip(), text)
    # Remove headers ### ## #
    text = re.sub(r'^#{1,6}\s+', '', text, flags=re.MULTILINE)
    # Remove horizontal rules
    text = re.sub(r'^[-*_]{3,}$', '', text, flags=re.MULTILINE)
    # Clean up extra blank lines
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


def ask_ollama(messages, timeout=45):
    try:
        response = requests.post(
            'http://localhost:11434/api/chat',
            json={
                'model': 'gemma3:4b',
                'messages': messages,
                'stream': False,
                'options': {
                    'temperature': 0.3,
                    'num_predict': 300,
                    'top_p': 0.9,
                }
            },
            timeout=timeout,
        )
        data = response.json()
        raw = data.get('message', {}).get('content', 'Sorry, I could not generate a response.')
        return clean_markdown(raw)
    except requests.exceptions.ConnectionError:
        return "Ollama is not running. Start it with: ollama serve"
    except requests.exceptions.Timeout:
        return "The AI model timed out. Try again or submit a ticket for manual support."
    except Exception as e:
        return f"Error: {str(e)}"


def ask_ollama_fast(messages, timeout=30):
    try:
        response = requests.post(
            'http://localhost:11434/api/chat',
            json={
                'model': 'gemma3:4b',
                'messages': messages,
                'stream': False,
                'options': {
                    'temperature': 0.2,
                    'num_predict': 150,
                    'top_p': 0.8,
                }
            },
            timeout=timeout,
        )
        data = response.json()
        raw = data.get('message', {}).get('content', 'No suggestion available.')
        return clean_markdown(raw)
    except Exception:
        return None


def build_messages(history, user_message):
    messages = [{'role': 'system', 'content': SYSTEM_PROMPT}]
    for msg in history[-6:]:
        messages.append({'role': msg['role'], 'content': msg['content']})
    messages.append({'role': 'user', 'content': user_message})
    return messages


def build_resolution_messages(ticket_title, ticket_category, ticket_priority, ticket_description):
    prompt = f"""Ticket: {ticket_title}
Category: {ticket_category} | Priority: {ticket_priority}
Issue: {ticket_description[:300]}

Give 4-5 specific resolution steps. Plain text only, no markdown formatting."""

    return [
        {'role': 'system', 'content': RESOLUTION_SYSTEM},
        {'role': 'user', 'content': prompt}
    ]