import africastalking
from django.conf import settings


def init_at():
    africastalking.initialize(
        username=settings.AT_USERNAME,
        api_key=settings.AT_API_KEY,
    )
    return africastalking.SMS


def send_sms(phone: str, message: str) -> bool:
    """
    Send SMS via Africa's Talking.
    phone must include country code e.g. +254712345678
    Returns True if sent successfully.
    """
    try:
        sms = init_at()
        response = sms.send(
            message=message,
            recipients=[phone],
            sender_id=getattr(settings, 'AT_SENDER_ID', 'RESOLVEX'),
        )
        status = response.get('SMSMessageData', {}).get('Recipients', [{}])[0].get('status', '')
        return status == 'Success'
    except Exception as e:
        print(f"SMS error: {e}")
        return False