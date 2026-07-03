from rest_framework import serializers
from .models import Department


class DepartmentSerializer(serializers.ModelSerializer):
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = '__all__'

    def get_member_count(self, obj):
        return obj.members.count()