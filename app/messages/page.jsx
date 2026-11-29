'use client';
import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/app/dashboard/layout';
import ConversationList from '@/components/messaging/ConversationList';
import ChatWindow from '@/components/messaging/ChatWindow';
import { MessageSquare, Shield, Sparkles, AlertCircle } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

export default function MessagesPage() {
  const [user, setUser] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load conversations. preserveActive avoids resetting the selected thread
  // after a mutation; the functional state update avoids stale closures.
  const loadConversations = async (preserveActive = false) => {
    try {
      const [meRes, convRes] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/messages'),
      ]);

      const me = meRes.ok ? await meRes.json() : {};
      const convData = convRes.ok ? await convRes.json() : { conversations: [] };
      const nextConversations = convData.conversations || [];

      setUser(me.user || null);
      setConversations(nextConversations);

      setActiveConvId((current) => {
        if (current && nextConversations.some((c) => c._id?.toString() === current.toString())) {
          return current;
        }
        if (!preserveActive && nextConversations.length > 0) {
          return nextConversations[0]._id;
        }
        return current;
      });

      if (!meRes.ok || !convRes.ok) {
        setError('Unable to load all conversation data. Please retry.');
      } else {
        setError('');
      }
    } catch (e) {
      console.error(e);
      setError('Unable to load conversations. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  // Load messages whenever active conversation changes. Previous thread data
  // is cleared immediately so it can never appear under a new counterpart.
  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setMessages([]);
    setError('');

    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/messages?conversationId=${activeConvId}`);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !data.success) {
          setError(data?.message || 'Unable to load this conversation. Please retry.');
          return;
        }
        setMessages(data.messages || []);
      } catch (e) {
        if (cancelled) return;
        console.error(e);
        setError('Unable to load this conversation. Please retry.');
      }
    };

    fetchMessages();
    return () => {
      cancelled = true;
    };
  }, [activeConvId]);

  const handleSendMessage = async (text) => {
    if (!activeConvId) return false;

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeConvId,
          content: text,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMessages((prev) => [...prev, data.message]);
        loadConversations(true);
        setError('');
        return true;
      }
      setError(data?.message || 'Unable to send the message. Please retry.');
      return false;
    } catch (e) {
      console.error(e);
      setError('Unable to send the message. Please retry.');
      return false;
    }
  };

  const activeConv = conversations.find(
    (c) => c._id?.toString() === activeConvId?.toString()
  );

  if (loading) return <DashboardLayout><LoadingSpinner fullScreen label="Loading communications..." /></DashboardLayout>;
  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-sage/60">
          <div>
            <h1 className="text-2xl font-extrabold text-charcoal tracking-tight flex items-center gap-2">
              <span>Direct In-App Venture Messaging</span>
            </h1>
            <p className="text-xs text-charcoal-muted mt-1">
              End-to-end coordinated communications between verified startup founders and accredited partners.
            </p>
          </div>

          <Badge variant="gold">
            <Shield className="w-3.5 h-3.5 text-gold-dark" />
            Confidential Venture Channel
          </Badge>
        </div>

        {error && (
          <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <ConversationList
              conversations={conversations}
              activeId={activeConvId}
              onSelect={(id) => setActiveConvId(id)}
            />
          </div>

          <div className="lg:col-span-2">
            {activeConv ? (
              <ChatWindow
                conversation={activeConv}
                messages={messages}
                currentUserId={user?.id}
                onSendMessage={handleSendMessage}
              />
            ) : (
              <div className="h-[600px] bg-white rounded-3xl border border-sage/60 flex flex-col items-center justify-center p-8 text-center">
                <MessageSquare className="w-12 h-12 text-forest opacity-40 mb-3" />
                <h4 className="text-base font-bold text-charcoal">Select a conversation thread</h4>
                <p className="text-xs text-charcoal-muted max-w-sm mt-1">
                  Choose a founder or investor contact from the left list to review message history and collaborate on diligence.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

