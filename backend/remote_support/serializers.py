from rest_framework import serializers
from .models import RemoteSession, SessionMessage


class SessionMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source='sender.get_full_name', read_only=True)
    sender_role = serializers.CharField(source='sender.role', read_only=True)

    class Meta:
        model = SessionMessage
        fields = ['id', 'session', 'sender', 'sender_name', 'sender_role', 'message', 'timestamp']
        read_only_fields = ['sender', 'timestamp']


class RemoteSessionSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source='employee.get_full_name', read_only=True)
    technician_name = serializers.CharField(source='technician.get_full_name', read_only=True)
    messages = SessionMessageSerializer(many=True, read_only=True)
    ticket_number = serializers.CharField(source='ticket.ticket_number', read_only=True)

    class Meta:
        model = RemoteSession
        fields = '__all__'
        read_only_fields = ['session_id', 'employee', 'created_at', 'started_at', 'ended_at', 'duration_seconds']