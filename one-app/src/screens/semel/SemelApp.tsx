import React, { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';
import Header from '../../components/Header';
import BottomNav, { type TabId } from '../../components/BottomNav';
import LiveScreen from './LiveScreen';
import GalleryScreen from './GalleryScreen';
import Top100Screen from './Top100Screen';
import MarketScreen from './MarketScreen';
import AccountScreen from './AccountScreen';
import { ChatNotifications } from './ChatNotifications';
import { getOneShotUnreadCount, markOneShotMessagesRead } from '../../lib/oneShot';

type ScreenView = TabId | 'account';

const NAV_LABELS: Record<TabId, string> = {
  live: 'Live',
  gallery: 'Gallery',
  top100: 'Top 100',
  market: 'Market',
};

type Props = {
  userId: string;
  userIdentity: string | null;
  userEmail: string | null;
  phoneVerified: boolean;
};

// Hosts the five semel. screens: a fixed header, the active screen in a
// scroll view, and the floating bottom navigation. The profile icon opens
// the account view (not part of the bottom nav).
export default function SemelApp({ userId, userIdentity, userEmail, phoneVerified }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [view, setView] = useState<ScreenView>('live');
  const [navTab, setNavTab] = useState<TabId>('live');
  const [chatOpen, setChatOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);

  const refreshUnread = useCallback(async () => {
    try {
      setChatUnread(await getOneShotUnreadCount());
    } catch {
      // Transient network errors: keep the last known count.
    }
  }, []);

  // Poll the unread chat count every 30s and on app foreground; opening the
  // chat marks everything read and clears the badge.
  useEffect(() => {
    void refreshUnread();
    const interval = setInterval(() => void refreshUnread(), 30_000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshUnread();
    });
    return () => { clearInterval(interval); listener.remove(); };
  }, [refreshUnread]);

  useEffect(() => {
    if (!chatOpen) return;
    let alive = true;
    void markOneShotMessagesRead()
      .then(() => { if (alive) setChatUnread(0); })
      .catch(() => { /* best effort */ });
    return () => { alive = false; };
  }, [chatOpen]);

  const handleNav = (tab: TabId) => {
    setNavTab(tab);
    setView(tab);
  };

  return <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
    <Header brand="semel." chatBadge={chatUnread} onChat={() => setChatOpen(true)} onBell={() => setNotificationsOpen(true)} onUser={() => setView('account')} />
    {view !== 'market' && (
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {view === 'live' && <LiveScreen userId={userId} userIdentity={userIdentity} userEmail={userEmail} phoneVerified={phoneVerified} onAccount={() => setView('account')} />}
        {view === 'gallery' && <GalleryScreen />}
        {view === 'top100' && <Top100Screen />}
        {view === 'account' && <AccountScreen />}
      </ScrollView>
    )}
    {/* MarketScreen renders outside the shared ScrollView: its modals (one with a
        TextInput) must not be nested in a ScrollView, which freezes Android touch. */}
    {view === 'market' && <MarketScreen />}
    <BottomNav active={navTab} onChange={handleNav} labels={NAV_LABELS} />
    <ChatNotifications
      userId={userId}
      chatOpen={chatOpen}
      notificationsOpen={notificationsOpen}
      onCloseChat={() => setChatOpen(false)}
      onCloseNotifications={() => setNotificationsOpen(false)}
    />
  </SafeAreaView>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 120 },
}));
