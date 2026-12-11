import { apiService } from './api'
import { devFallbackToken } from '../lib/test-token'
import { ChatMessage, Conversation } from '../types/chat'

/** What went wrong with a chat request; drives how the chat UI shows it. */
export type ChatErrorKind = 'upgrade' | 'rate_limit' | 'auth' | 'network' | 'server'

function namedError(kind: ChatErrorKind, message: string): Error {
  const err = new Error(message)
  err.name = kind
  return err
}

/** Maps any thrown value from a chat call to a kind and a user-facing message. */
export function classifyChatError(error: unknown): { kind: ChatErrorKind; message: string } {
  const e = error as Error | undefined
  const kinds: ChatErrorKind[] = ['upgrade', 'rate_limit', 'auth', 'network', 'server']
  if (e && kinds.includes(e.name as ChatErrorKind)) return { kind: e.name as ChatErrorKind, message: e.message }
  // fetch() rejects with a TypeError when the network is unreachable.
  if (e instanceof TypeError) {
    return { kind: 'network', message: "Couldn't reach Shield AI. Check your connection and try again." }
  }
  return { kind: 'server', message: "Shield AI couldn't finish that answer. Please try again." }
}

async function chatErrorFromResponse(response: Response): Promise<Error> {
  let body: any = null
  try { body = await response.json() } catch {}
  if (body?.error === 'upgrade_required') {
    return namedError('upgrade', body.message || 'This needs a paid plan.')
  }
  if (response.status === 429) {
    return namedError('rate_limit', typeof body?.error === 'string' ? body.error : 'Too many requests. Please wait a moment and try again.')
  }
  if (response.status === 401) {
    return namedError('auth', 'Your session has expired. Sign in again to continue.')
  }
  return namedError('server', "Shield AI couldn't finish that answer. Please try again.")
}

export class ChatService {
  /**
   * Send a chat message with RAG (Retrieval-Augmented Generation)
   */
  async sendMessage(message: string, conversationId?: string, mode: 'gentle' | 'scholarly' | 'debate' = 'gentle', session?: any): Promise<{ messages: ChatMessage[], conversationId?: string }> {
    try {
      const token = session?.access_token || devFallbackToken();

      // Try RAG API first, fall back to regular chat API
      let response;
      try {
        response = await fetch('/api/chat-rag', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            message,
            conversationId,
            mode,
            stream: false
          })
        });
      } catch (ragError) {
        console.warn('RAG API failed, falling back to regular chat API:', ragError);
        // Fall back to regular chat API
        response = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            message,
            conversationId,
            mode,
            stream: false
          })
        });
      }

      if (!response.ok) {
        throw await chatErrorFromResponse(response);
      }

      if (false) {
        // Handle streaming response (not used in this method)
        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('No response body reader available');
        }

        let fullText = '';
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          const chunk = decoder.decode(value, { stream: true });
          fullText += chunk;
        }

        return {
          messages: [{
            id: Date.now().toString(),
            content: fullText,
            role: 'assistant',
            timestamp: new Date()
          }],
          conversationId: conversationId
        };
      } else {
        // Handle non-streaming response
        const data = await response.json();
        
        // Get the updated conversation messages
        const conversationData = await this.getConversation(data.conversationId, session);
        
        return {
          messages: conversationData,
          conversationId: data.conversationId
        };
      }
    } catch (error) {
      console.error('Error sending message:', error);
      throw error;
    }
  }

  /**
   * Send a streaming chat message with real-time updates
   */
  async sendStreamingMessage(
    message: string,
    conversationId: string | undefined,
    mode: 'gentle' | 'scholarly' | 'debate' = 'gentle',
    onChunk: (chunk: string) => void,
    onComplete: (fullMessage: ChatMessage) => void,
    onError: (error: Error) => void,
    options?: { regenerate?: boolean; signal?: AbortSignal }
  ): Promise<void> {
    const regenerate = !!options?.regenerate;
    const signal = options?.signal;
    // Hoisted so a user-initiated stop can still hand back what streamed.
    let fullText = '';
    let returnedConversationId: string | undefined = conversationId;
    try {
      // Get auth token from Supabase
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      
      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error('Missing Supabase environment variables');
      }
      
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw namedError('auth', 'Sign in to send messages.');
      }
      const token = session.access_token;

      // NOTE: the user message is persisted server-side by the chat endpoint
      // (after retrieval / before streaming completes), which is the single
      // source of truth. We intentionally do NOT pre-save it here — doing so
      // duplicated the row and the in-prompt user turn for existing
      // conversations.

      // Try RAG API first, fall back to regular chat API.
      let response;
      try {
        response = await fetch('/api/chat-rag', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            message,
            conversationId,
            mode,
            stream: true,
            regenerate
          }),
          signal
        });
      } catch (ragError) {
        // A stop is not a failure; never retry it against the fallback.
        if ((ragError as Error)?.name === 'AbortError') throw ragError;
        // The fallback endpoint has no regenerate semantics, so don't use it for
        // regeneration — surface the error instead of duplicating the user turn.
        if (regenerate) throw ragError;
        console.warn('RAG API failed, falling back to regular chat API:', ragError);
        response = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            message,
            conversationId,
            mode,
            stream: true
          }),
          signal
        });
      }

      if (!response.ok) {
        throw await chatErrorFromResponse(response);
      }

      // Capture conversation ID from response header before reading body
      returnedConversationId = response.headers.get('x-conversation-id') || conversationId || undefined;

      // Handle streaming response
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body reader available');
      }

      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        fullText += chunk;
        onChunk(chunk);
      }

      const completeMessage: ChatMessage & { conversationId?: string } = {
        id: Date.now().toString(),
        content: fullText,
        role: 'assistant',
        timestamp: new Date(),
        conversationId: returnedConversationId
      };

      onComplete(completeMessage);
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') {
        // Stopped by the user: keep the partial answer as the reply.
        onComplete({
          id: Date.now().toString(),
          content: fullText,
          role: 'assistant',
          timestamp: new Date(),
          conversationId: returnedConversationId
        } as ChatMessage & { conversationId?: string });
        return;
      }
      console.error('Error sending streaming message:', error);
      onError(error as Error);
    }
  }

  /**
   * Get conversation history
   */
  async getConversation(conversationId: string, session?: any): Promise<ChatMessage[]> {
    try {
      const token = session?.access_token;
      if (!token) return [];
      const response = await fetch(`/api/conversations/${conversationId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      const messages = data.messages || [];
      return messages.map((msg: any) => ({
        id: msg.id,
        content: msg.content,
        role: msg.role,
        timestamp: new Date(msg.created_at || msg.timestamp || new Date()),
        conversation_id: msg.conversation_id,
        metadata: msg.metadata
      }));
    } catch (error) {
      console.error('❌ Error getting conversation:', error);
      return [];
    }
  }

  /**
   * Get all conversations for the user
   */
  async getConversations(session?: any): Promise<Conversation[]> {
    try {
      const token = session?.access_token || devFallbackToken();
      const response = await fetch('/api/conversations', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      const conversations = data.conversations || [];
      return conversations.map((conv: any) => ({
        id: conv.id,
        title: conv.title,
        created_at: new Date(conv.created_at),
        updated_at: new Date(conv.updated_at),
        message_count: conv.message_count || 0,
        last_message: conv.last_message
      }));
    } catch (error) {
      console.error('❌ Error getting conversations:', error);
      return [];
    }
  }

  /**
   * Create a new conversation
   */
  async createConversation(title?: string): Promise<Conversation> {
    try {
      // Get auth token from Supabase
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      
      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error('Missing Supabase environment variables');
      }
      
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token || devFallbackToken();

      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: title || 'New Conversation'
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error creating conversation:', error);
      // Return a mock conversation for testing
      const mockConversation = {
        id: `conv-${Date.now()}`,
        title: title || 'New Conversation',
        created_at: new Date(),
        updated_at: new Date(),
        message_count: 0
      };
      return mockConversation;
    }
  }

  /**
   * Delete a conversation
   */
  async deleteConversation(conversationId: string): Promise<void> {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(supabaseUrl!, supabaseAnonKey!);
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) throw new Error('Please sign in to delete conversations');
    const response = await fetch(`/api/conversations/${conversationId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!response.ok) throw new Error(`Failed to delete conversation: ${response.status}`);
  }

  /**
   * Update conversation title
   */
  async updateConversationTitle(conversationId: string, title: string): Promise<Conversation> {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(supabaseUrl!, supabaseAnonKey!);
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) throw new Error('Please sign in to rename conversations');
    const response = await fetch(`/api/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ title })
    });
    if (!response.ok) throw new Error(`Failed to rename conversation: ${response.status}`);
    return response.json();
  }

  /**
   * Get conversation suggestions based on context
   */
  async getSuggestions(_context?: string): Promise<string[]> {
    const response = await apiService.getChatSuggestions()
    return response.suggestions
  }
}

export const chatService = new ChatService()

