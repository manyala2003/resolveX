import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async


class RemoteSessionConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.session_id = self.scope['url_route']['kwargs']['session_id']
        self.group = f'remote_{self.session_id}'
        await self.channel_layer.group_add(self.group, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.group, self.channel_name)

    async def receive(self, text_data):
        data = json.loads(text_data)
        msg_type = data.get('type')

        # WebRTC signaling — relay to the other peer
        if msg_type in ['webrtc_offer', 'webrtc_answer', 'webrtc_ice']:
            await self.channel_layer.group_send(
                self.group,
                {'type': 'relay_message', 'data': data, 'sender': self.channel_name}
            )

        # Remote control events — relay mouse/keyboard to employee
        elif msg_type in ['mouse_move', 'mouse_click', 'mouse_scroll', 'key_down', 'key_up']:
            await self.channel_layer.group_send(
                self.group,
                {'type': 'relay_message', 'data': data, 'sender': self.channel_name}
            )

        # Chat messages
        elif msg_type == 'chat_message':
            await self.channel_layer.group_send(
                self.group,
                {'type': 'relay_message', 'data': data, 'sender': None}
            )

        # Control grant/revoke
        elif msg_type in ['grant_control', 'revoke_control', 'request_control']:
            await self.channel_layer.group_send(
                self.group,
                {'type': 'relay_message', 'data': data, 'sender': None}
            )

    async def relay_message(self, event):
        # Don't send back to the original sender for signaling
        if event.get('sender') and event['sender'] == self.channel_name:
            return
        await self.send(text_data=json.dumps(event['data']))

    async def session_event(self, event):
        await self.send(text_data=json.dumps(event['data']))