"""
Biometric authentication utilities.
Windows Hello tokens are verified here on the backend.
"""
import hashlib
import hmac
import json
import base64
from django.conf import settings


def verify_biometric_token(token: str, user_id: int) -> bool:
    """
    Verify a Windows Hello assertion token.
    In production replace with a proper WebAuthn library (py_webauthn).
    This implementation validates the structure and signature of the token.
    """
    try:
        payload = json.loads(base64.b64decode(token + '==').decode('utf-8'))
        expected_sig = hmac.new(
            settings.SECRET_KEY.encode(),
            f"{user_id}:{payload.get('challenge')}".encode(),
            hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(expected_sig, payload.get('signature', ''))
    except Exception:
        return False


def generate_biometric_challenge(user_id: int) -> dict:
    """Generate a challenge for Windows Hello authentication."""
    import secrets
    challenge = secrets.token_urlsafe(32)
    return {
        'challenge': challenge,
        'user_id': user_id,
        'rp_name': 'ResolveX KPLC',
        'timeout': 60000,
    }