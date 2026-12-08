// app/conversation/[id].tsx — full-screen conversation (owner inbox → chat,
// or a notification tap). The UI lives in components/Chat/ConversationView.
import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import ConversationView from '../../components/Chat/ConversationView';
import { useAuth } from '../../context/AuthContext';
import { ThreadStatus } from '../../types/chat';

type Params = { id: string; name?: string; threadId?: string; status?: ThreadStatus };

export default function ConversationScreen() {
  const { id, name, threadId, status } = useLocalSearchParams<Params>();
  const { isOwner } = useAuth();

  return (
    <ConversationView
      otherId={id}
      name={name ?? (isOwner ? 'Client' : 'Owner')}
      threadId={threadId}
      status={status ?? 'accepted'}
      isOwner={!!isOwner}
    />
  );
}
