import json
from channels.generic.websocket import AsyncWebsocketConsumer


class RemoteSessionConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.session_id = self.scope['url_route']['kwargs']['session_id']
        self.group = f'remote_{self.session_id}'
        await self.channel_layer.group_add(self.group, self.channel_name)
        await self.accept()
        # Tell the group someone joined
        await self.channel_layer.group_send(
            self.group,
            {
                'type': 'relay_message',
                'data': {'type': 'peer_joined'},
                'sender': self.channel_name,
            }
        )

    async def disconnect(self, close_code):
        await self.channel_layer.group_send(
            self.group,
            {
                'type': 'relay_message',
                'data': {'type': 'peer_left'},
                'sender': None,
            }
        )
        await self.channel_layer.group_discard(self.group, self.channel_name)

    async def receive(self, text_data):
        data = json.loads(text_data)
        await self.channel_layer.group_send(
            self.group,
            {
                'type': 'relay_message',
                'data': data,
                'sender': self.channel_name,
            }
        )

    async def relay_message(self, event):
        # Don't echo back to sender for signaling messages
        if event.get('sender') == self.channel_name:
            return
        await self.send(text_data=json.dumps(event['data']))

    async def session_event(self, event):
        await self.send(text_data=json.dumps(event['data']))