import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import {
  getOneShotConversation,
  getOneShotConversations,
  getOneShotNotifications,
  getOneShotPhotoUrl,
  markOneShotNotificationsRead,
  oneShotErrorMessage,
  searchOneShotPeople,
  sendOneShotMessage,
  sendOneShotMessageImage,
  type OneShotConversation,
  type OneShotMessage,
  type OneShotNotification,
  type OneShotPersonSearchResult,
} from '../../lib/oneShot';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';

type Props = {
  userId: string;
  chatOpen: boolean;
  notificationsOpen: boolean;
  onCloseChat: () => void;
  onCloseNotifications: () => void;
};

function formatDateTime(value: string | null, language: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' });
}

type SignedImageProps = {
  path: string;
  style: object;
  label: string;
};

function SignedImage({ path, style, label }: SignedImageProps) {
  const { t } = useTranslation();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setFailed(false);
    getOneShotPhotoUrl(path)
      .then((result) => { if (active) setUrl(result.signedUrl); })
      .catch(() => { if (active) setFailed(true); });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNonce((value) => value + 1);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [path, nonce]);

  if (failed) {
    return (
      <View style={[style, { alignItems: 'center', justifyContent: 'center', gap: 8 }]}>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: '#6B7280' }}>{t('photo.unavailable')}</Text>
        <Pressable onPress={() => setNonce((value) => value + 1)}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#00B2A9' }}>{t('photo.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  if (!url) {
    return (
      <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color="#00B2A9" />
      </View>
    );
  }

  return <Image source={{ uri: url }} style={style} accessibilityLabel={label} />;
}

const styles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.text },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 0,
  },
  iconButtonText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  card: {
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: colors.surface,
    padding: 14,
    gap: 8,
    shadowColor: colors.shadow,
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 0,
  },
  cardUnread: { backgroundColor: colors.accentSoft },
  cardText: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  cardMeta: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  handle: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  handleSub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  empty: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, textAlign: 'center', paddingVertical: 24 },
  loading: { alignItems: 'center', paddingVertical: 24 },
  messageRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  messageRowOwn: { flexDirection: 'row', justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '78%',
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
    padding: 12,
    gap: 6,
  },
  bubbleOwn: { backgroundColor: colors.accentSoft },
  bubbleText: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  bubbleMeta: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.text,
  },
  sendButton: {
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.accent,
    paddingHorizontal: 18,
    paddingVertical: 12,
    shadowColor: colors.shadow,
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 0,
  },
  sendButtonText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.onAccent },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
}));

export function ChatNotifications({ userId, chatOpen, notificationsOpen, onCloseChat, onCloseNotifications }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const s = styles(colors);

  const [notifications, setNotifications] = useState<OneShotNotification[] | null>(null);
  const [conversations, setConversations] = useState<OneShotConversation[] | null>(null);
  const [activeConversation, setActiveConversation] = useState<OneShotConversation | null>(null);
  const [messages, setMessages] = useState<OneShotMessage[] | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<OneShotPersonSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const busyRef = useRef(false);

  const act = useCallback(async (operation: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await operation();
    } catch (err) {
      setError(oneShotErrorMessage(err));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return;
    setNotifications(null);
    void (async () => {
      try {
        setNotifications(await getOneShotNotifications());
      } catch {
        setNotifications([]);
      }
    })();
  }, [notificationsOpen]);

  useEffect(() => {
    if (!chatOpen) {
      setActiveConversation(null);
      setMessages(null);
      setMessageInput('');
      setSearchQuery('');
      setSearchResults(null);
      return;
    }
    setConversations(null);
    void (async () => {
      try {
        setConversations(await getOneShotConversations());
      } catch {
        setConversations([]);
      }
    })();
  }, [chatOpen]);

  async function closeNotifications() {
    onCloseNotifications();
    if (notifications?.some((item) => !item.read)) {
      try { await markOneShotNotificationsRead(); } catch { /* best effort */ }
    }
  }

  async function openConversation(conversation: OneShotConversation) {
    setActiveConversation(conversation);
    setMessages(null);
    setSearchQuery('');
    setSearchResults(null);
    try {
      setMessages(await getOneShotConversation(conversation.user_id));
    } catch {
      setMessages([]);
    }
  }

  async function runSearch() {
    const query = searchQuery.trim().replace(/^@/, '').toLowerCase();
    if (!query || searching) return;
    setSearching(true);
    setError(null);
    try {
      setSearchResults(await searchOneShotPeople(query));
    } catch (err) {
      setSearchResults(null);
      setError(oneShotErrorMessage(err));
    } finally {
      setSearching(false);
    }
  }

  function openSearchResult(result: OneShotPersonSearchResult) {
    void openConversation({
      user_id: result.user_id,
      handle: result.handle,
      last_at: new Date().toISOString(),
      last_kind: 'text',
    });
  }

  async function sendTextMessage() {
    const body = messageInput.trim();
    if (!body || !activeConversation || busyRef.current) return;
    setMessageInput('');
    await act(async () => {
      await sendOneShotMessage(activeConversation.user_id, 'text', body);
      setMessages(await getOneShotConversation(activeConversation.user_id));
    });
  }

  async function sendImageMessage() {
    if (!activeConversation || busyRef.current) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(t('errors.permissionDenied'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled || !result.assets[0]) return;
    await act(async () => {
      await sendOneShotMessageImage(activeConversation.user_id, result.assets[0].uri);
      setMessages(await getOneShotConversation(activeConversation.user_id));
    });
  }

  const language = i18n.language;

  return (
    <>
      <Modal visible={notificationsOpen} animationType="slide" onRequestClose={() => void closeNotifications()}>
        <SafeAreaView style={s.container} edges={['top', 'left', 'right', 'bottom']}>
          <ScrollView contentContainerStyle={s.content}>
            <View style={s.header}>
              <Text style={s.title}>{t('notifications.title')}</Text>
              <Pressable style={s.iconButton} onPress={() => void closeNotifications()} accessibilityLabel={t('detail.close')}>
                <Text style={s.iconButtonText}>✕</Text>
              </Pressable>
            </View>
            {error ? <Text style={s.error}>{error}</Text> : null}
            {notifications === null ? (
              <View style={s.loading}><ActivityIndicator color={colors.accent} /></View>
            ) : notifications.length === 0 ? (
              <Text style={s.empty}>{t('notifications.empty')}</Text>
            ) : (
              notifications.map((item) => (
                <View key={item.id} style={[s.card, !item.read ? s.cardUnread : null]}>
                  <Text style={s.cardText}>{t(`notifications.${item.kind}`, { handle: item.actor_handle ?? '—' })}</Text>
                  <Text style={s.cardMeta}>{formatDateTime(item.created_at, language)}</Text>
                  {item.photo?.storage_path ? (
                    <SignedImage
                      path={item.photo.storage_path}
                      style={{ width: '100%', height: 160, borderRadius: 12 }}
                      label={t('photo.label')}
                    />
                  ) : null}
                </View>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal visible={chatOpen} animationType="slide" onRequestClose={onCloseChat}>
        <SafeAreaView style={s.container} edges={['top', 'left', 'right', 'bottom']}>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <View style={s.header}>
              <Text style={s.title}>{t('chat.title')}</Text>
              <Pressable style={s.iconButton} onPress={onCloseChat} accessibilityLabel={t('detail.close')}>
                <Text style={s.iconButtonText}>✕</Text>
              </Pressable>
            </View>
            {error ? <Text style={s.error}>{error}</Text> : null}

            {activeConversation === null ? (
              <>
                <View style={s.inputRow}>
                  <TextInput
                    style={s.input}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder={t('chat.searchPlaceholder')}
                    placeholderTextColor={colors.textSubtle}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onSubmitEditing={() => void runSearch()}
                  />
                  <Pressable style={s.sendButton} onPress={() => void runSearch()} disabled={searching || searchQuery.trim().length === 0}>
                    <Text style={s.sendButtonText}>{searching ? t('chat.searching') : t('chat.search')}</Text>
                  </Pressable>
                </View>
                {searchResults !== null ? (
                  <>
                    <Text style={s.handleSub}>{t('chat.results')}</Text>
                    {searchResults.length === 0 ? (
                      <Text style={s.empty}>{t('chat.noResults')}</Text>
                    ) : (
                      searchResults.map((result) => (
                        <Pressable key={result.user_id} style={s.card} onPress={() => openSearchResult(result)}>
                          <Text style={s.handle}>@{result.handle}</Text>
                        </Pressable>
                      ))
                    )}
                  </>
                ) : null}
                {conversations === null ? (
                  <View style={s.loading}><ActivityIndicator color={colors.accent} /></View>
                ) : conversations.length === 0 ? (
                  <Text style={s.empty}>{t('chat.empty')}</Text>
                ) : (
                  conversations.map((conversation) => (
                    <Pressable key={conversation.user_id} style={s.card} onPress={() => void openConversation(conversation)}>
                      <Text style={s.handle}>{conversation.handle ? `@${conversation.handle}` : t('photoCard.oneShot')}</Text>
                      <Text style={s.handleSub}>{formatDateTime(conversation.last_at, language)}</Text>
                    </Pressable>
                  ))
                )}
              </>
            ) : (
              <>
                <Pressable style={s.iconButton} onPress={() => { setActiveConversation(null); setMessages(null); }} accessibilityLabel={t('chat.back')}>
                  <Text style={s.iconButtonText}>←</Text>
                </Pressable>
                <Text style={s.handle}>{activeConversation.handle ? `@${activeConversation.handle}` : t('photoCard.oneShot')}</Text>
                {messages === null ? (
                  <View style={s.loading}><ActivityIndicator color={colors.accent} /></View>
                ) : (
                  messages.map((message) => (
                    <View key={message.id} style={message.is_own ? s.messageRowOwn : s.messageRow}>
                      <View style={[s.bubble, message.is_own ? s.bubbleOwn : null]}>
                        {message.kind === 'image' && message.storage_path ? (
                          <SignedImage
                            path={message.storage_path}
                            style={{ width: 220, height: 160, borderRadius: 12 }}
                            label={t('photo.label')}
                          />
                        ) : (
                          <Text style={s.bubbleText}>{message.body ?? ''}</Text>
                        )}
                        <Text style={s.bubbleMeta}>{formatDateTime(message.created_at, language)}</Text>
                      </View>
                    </View>
                  ))
                )}
              </>
            )}
          </ScrollView>

          {activeConversation !== null ? (
            <View style={[s.content, { paddingTop: 0, paddingBottom: 18 }]}>
              <View style={s.inputRow}>
                <TextInput
                  style={s.input}
                  value={messageInput}
                  onChangeText={setMessageInput}
                  placeholder={t('chat.placeholder')}
                  placeholderTextColor={colors.textSubtle}
                  editable={!busy}
                  onSubmitEditing={() => void sendTextMessage()}
                />
                <Pressable style={s.iconButton} onPress={() => void sendImageMessage()} disabled={busy} accessibilityLabel={t('chat.image')}>
                  <Text style={s.iconButtonText}>🖼</Text>
                </Pressable>
                <Pressable style={s.sendButton} onPress={() => void sendTextMessage()} disabled={busy || messageInput.trim().length === 0}>
                  <Text style={s.sendButtonText}>{t('chat.send')}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>
    </>
  );
}
