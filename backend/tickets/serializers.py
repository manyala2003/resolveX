from rest_framework import serializers
from .models import Ticket, Comment, Attachment


class CommentSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'ticket', 'user', 'user_name', 'user_role', 'message', 'timestamp']
        read_only_fields = ['user', 'timestamp']


class AttachmentSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(source='uploaded_by.get_full_name', read_only=True)

    class Meta:
        model = Attachment
        fields = ['id', 'ticket', 'file', 'uploaded_by', 'uploaded_by_name', 'upload_date']
        read_only_fields = ['uploaded_by', 'upload_date']


class TicketSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    assigned_to_name = serializers.CharField(source='assigned_to.get_full_name', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)
    comments = CommentSerializer(many=True, read_only=True)
    attachments = AttachmentSerializer(many=True, read_only=True)
    comment_count = serializers.SerializerMethodField()
    queue_position = serializers.IntegerField(read_only=True)

    class Meta:
        model = Ticket
        fields = '__all__'
        read_only_fields = [
            'ticket_number', 'created_by', 'created_at', 'updated_at',
            'resolved_at', 'closed_at', 'rated_at'
        ]

    def get_comment_count(self, obj):
        return obj.comments.count()