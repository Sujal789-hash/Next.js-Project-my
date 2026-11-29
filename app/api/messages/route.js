import { NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import {
  getConversations,
  getMessages,
  createMessage,
  findUserById,
  createNotification,
  findConversationBetween,
  createConversation,
  getConversationById,
} from '@/lib/dataService';

function isParticipant(conversation, userId) {
  return !!conversation &&
    Array.isArray(conversation.participants) &&
    conversation.participants.some((p) => p.toString() === userId.toString());
}

function otherParticipantId(conversation, userId) {
  if (!conversation || !Array.isArray(conversation.participants)) return null;
  const other = conversation.participants.find((p) => p.toString() !== userId.toString());
  return other ? other.toString() : null;
}

export async function GET(request) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get('conversationId');

    if (conversationId) {
      const conversation = await getConversationById(conversationId);
      if (!conversation) {
        return NextResponse.json({ success: false, message: 'Conversation not found' }, { status: 404 });
      }
      if (!isParticipant(conversation, user.id)) {
        return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
      }
      const messages = await getMessages(conversationId);
      return NextResponse.json({ success: true, messages });
    }

    const conversations = await getConversations(user.id);

    // Hydrate participant details
    const hydrated = await Promise.all(
      conversations.map(async (c) => {
        const partnerId = otherParticipantId(c, user.id);
        const otherUser = partnerId ? await findUserById(partnerId) : null;

        return {
          ...c,
          counterpart: otherUser
            ? {
                id: otherUser._id,
                fullName: otherUser.fullName,
                role: otherUser.role,
                avatar: otherUser.avatar,
              }
            : { fullName: 'Venture Partner', role: 'member' },
        };
      })
    );

    return NextResponse.json({ success: true, conversations: hydrated });
  } catch (error) {
    console.error('Messages GET error:', error.name || error.message || 'UnknownError');
    return NextResponse.json({ success: false, message: 'An unexpected error occurred. Please try again.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { conversationId, content } = body;
    const suppliedRecipientId = body.recipientId ? String(body.recipientId) : null;

    if (!content || !content.trim()) {
      return NextResponse.json({ success: false, message: 'Message content cannot be empty' }, { status: 400 });
    }

    let targetConvId = conversationId;

    // If starting a fresh chat without conversationId, reuse or create a
    // persisted conversation (MongoDB in production, local store in dev).
    if (!targetConvId && suppliedRecipientId) {
      if (suppliedRecipientId === user.id.toString()) {
        return NextResponse.json({ success: false, message: 'Cannot message yourself' }, { status: 400 });
      }

      const recipient = await findUserById(suppliedRecipientId);
      if (!recipient) {
        return NextResponse.json({ success: false, message: 'Recipient not found' }, { status: 404 });
      }
      if (recipient.status === 'suspended') {
        return NextResponse.json({ success: false, message: 'Recipient is not available' }, { status: 403 });
      }

      const existing = await findConversationBetween(user.id, suppliedRecipientId);

      if (existing) {
        targetConvId = existing._id;
      } else {
        const newConv = await createConversation({
          participants: [user.id, suppliedRecipientId],
          lastMessage: {
            text: content,
            senderId: user.id,
            createdAt: new Date().toISOString(),
          },
          unreadCounts: {
            [suppliedRecipientId]: 1,
            [user.id]: 0,
          },
        });
        targetConvId = newConv._id;
      }
    }

    if (!targetConvId) {
      return NextResponse.json(
        { success: false, message: 'A conversationId or recipientId is required' },
        { status: 400 }
      );
    }

    const conversation = await getConversationById(targetConvId);
    if (!conversation) {
      return NextResponse.json({ success: false, message: 'Conversation not found' }, { status: 404 });
    }
    if (!isParticipant(conversation, user.id)) {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    // Derive the notification target from the persisted conversation. A
    // client-supplied recipientId must never redirect a private message.
    const authorizedRecipientId = otherParticipantId(conversation, user.id);
    if (!authorizedRecipientId) {
      return NextResponse.json({ success: false, message: 'Conversation has no recipient' }, { status: 400 });
    }
    if (suppliedRecipientId && suppliedRecipientId !== authorizedRecipientId) {
      return NextResponse.json(
        { success: false, message: 'Recipient does not match this conversation' },
        { status: 400 }
      );
    }

    const recipient = await findUserById(authorizedRecipientId);
    if (!recipient || recipient.status === 'suspended') {
      return NextResponse.json({ success: false, message: 'Recipient is not available' }, { status: 403 });
    }

    const newMsg = await createMessage({
      conversationId: targetConvId,
      senderId: user.id,
      senderName: user.fullName || 'Member',
      senderRole: user.role,
      content: content.trim(),
      readBy: [user.id],
    });

    await createNotification({
      userId: authorizedRecipientId,
      title: 'New Message Received',
      message: `${user.fullName || 'A contact'} sent you a message: "${content.substring(0, 50)}..."`,
      type: 'message',
      link: '/messages',
    });

    return NextResponse.json({
      success: true,
      message: newMsg,
      conversationId: targetConvId,
    });
  } catch (error) {
    console.error('Messages POST error:', error.name || error.message || 'UnknownError');
    return NextResponse.json({ success: false, message: 'An unexpected error occurred. Please try again.' }, { status: 500 });
  }
}
