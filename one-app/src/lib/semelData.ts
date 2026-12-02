// Data-adapter layer for the semel. screens.
//
// Each hook fetches real Supabase data (via the oneShot.ts RPC wrappers), maps
// it onto the exact shapes the screens already consume from semelMock.ts, and
// falls back to the mock data on error / no data / no auth. The screens only
// depend on the returned shapes, so the design stays 1:1.

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import {
  buyOneShotPosition,
  cancelOneShotListing,
  engageOneShotPhoto,
  getOneShotBlocks,
  getOneShotGallery,
  getOneShotHandle,
  getOneShotLatestPhoto,
  getOneShotMarket,
  getOneShotTop100,
  getTimedOneShotState,
  listOneShotPosition,
  remainingSeconds,
  type OneShotListing,
  type OneShotPhoto,
  type OneShotTop100Entry,
} from './oneShot';
import {
  accountMock,
  galleryMock,
  liveMock,
  marketMock,
  top100Mock,
  type AccountState,
  type GalleryShot,
  type GalleryState,
  type LivePosition,
  type LiveShot,
  type LiveState,
  type MarketHolding,
  type MarketState,
  type MarketSpot,
  type Tint,
  type Top100Goat,
  type Top100Podium,
  type Top100Range,
  type Top100Row,
  type Top100State,
} from './semelMock';

export type SemelSource = 'real' | 'mock';

export interface SemelData<T> {
  data: T;
  source: SemelSource;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export interface SemelGalleryData extends SemelData<GalleryState> {
  toggleLike: (shotId: string) => Promise<void>;
}

export interface SemelMarketData extends SemelData<MarketState> {
  buy: (spotId: string) => Promise<boolean>;
  sell: (price?: number) => Promise<boolean>;
  cancelSell: () => Promise<boolean>;
  ownListing: OneShotListing | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Deterministic pseudo-random from a string, so the same photo always gets the
// same initials/tint (keeps the design stable across renders).
function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

const TINTS: Tint[] = ['teal', 'orange', 'white'];

function tintFor(id: string): Tint {
  return TINTS[hashString(id) % TINTS.length];
}

function initialsFor(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (clean.length === 0) return 'S';
  if (clean.length === 1) return clean;
  return `${clean[0]}${clean[clean.length - 1]}`;
}

// Photos carry no handle; derive a stable pseudo-handle from the id.
function pseudoHandle(id: string): string {
  return `@${initialsFor(id).toLowerCase()}`;
}

// Top100 entries carry a real handle; fall back to a pseudo-handle.
function handleFor(entry: OneShotTop100Entry): string {
  return entry.handle ? `@${entry.handle}` : pseudoHandle(entry.photo.id);
}

function photoToGalleryShot(photo: OneShotPhoto, index: number): GalleryShot {
  const created = new Date(photo.created_at);
  const hh = String(created.getHours()).padStart(2, '0');
  const mm = String(created.getMinutes()).padStart(2, '0');
  return {
    id: photo.id,
    time: `${hh}:${mm}`,
    user: pseudoHandle(photo.id),
    initials: initialsFor(photo.id),
    tint: tintFor(photo.id),
    likes: photo.likes ?? 0,
    liked: photo.has_liked,
    placeholder: `gallery-${index + 1}`,
  };
}

function mapTop100(entries: OneShotTop100Entry[], fallback: Top100Range): Top100Range {
  if (entries.length === 0) return fallback;
  const goatEntry = entries[0];
  const goat: Top100Goat = {
    id: goatEntry.photo.id,
    user: handleFor(goatEntry),
    sub: '—',
    likes: goatEntry.photo.likes,
    verified: true,
  };
  const podium: Top100Podium[] = entries.slice(1, 3).map((e) => ({
    id: e.photo.id,
    rank: e.rank,
    user: handleFor(e),
    name: '—',
    sub: '—',
    likes: e.photo.likes,
  }));
  const rows: Top100Row[] = entries.slice(3, 8).map((e) => ({
    id: e.photo.id,
    rank: e.rank,
    user: handleFor(e),
    sub: '—',
    likes: e.photo.likes,
    change: 0,
  }));
  return { goat, podium, rows };
}

function listingToSpot(listing: OneShotListing): MarketSpot {
  return {
    id: listing.id,
    rank: listing.position,
    spotId: `SPOT #${listing.position}`,
    seller: '—',
    price: listing.price ?? 0,
    endsInSeconds: 0,
    initials: 'S',
    avatarTint: tintFor(listing.id),
  };
}

// ---------------------------------------------------------------------------
// Live
// ---------------------------------------------------------------------------

export function useSemelLive(): SemelData<LiveState> {
  const [data, setData] = useState<LiveState>(liveMock);
  const [source, setSource] = useState<SemelSource>('mock');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const { state, offset } = await getTimedOneShotState();
        const latest = await getOneShotLatestPhoto();
        if (cancelled) return;

        // Countdown: time of the running spot (active entry deadline), else mock.
        let countdownSeconds = liveMock.countdownSeconds;
        if (state.entry && state.entry.status === 'active' && state.entry.deadline) {
          const remaining = remainingSeconds(state.entry.deadline, Date.now(), offset);
          if (remaining > 0) countdownSeconds = remaining;
        }

        // Current shot: latest published photo, else mock.
        const shot: LiveShot = latest
          ? { user: pseudoHandle(latest.id), city: '—', spot: '—', likes: latest.likes }
          : liveMock.shot;

        // Position: from the caller's own queue entry, else mock.
        let position: LivePosition = liveMock.position;
        if (state.entry) {
          const waiting = state.waiting_count ?? 0;
          if (state.entry.status === 'waiting' && state.entry.position != null) {
            position = {
              number: state.entry.position,
              waitDays: Math.max(1, Math.ceil(waiting / 10)),
              waiting,
              progress: Math.max(0.05, Math.min(1, 1 - state.entry.position / Math.max(1, waiting + 1))),
              stage: 'stageEntrance',
            };
          } else if (state.entry.status === 'active' || state.entry.status === 'offered') {
            position = { number: 1, waitDays: 0, waiting: 0, progress: 1, stage: 'stageEntrance' };
          }
        }

        setData({ countdownSeconds, shot, position });
        setSource('real');
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setData(liveMock);
        setSource('mock');
        setError(err instanceof Error ? err.message : null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return { data, source, loading, error, refresh };
}

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------

export function useSemelGallery(): SemelGalleryData {
  const [data, setData] = useState<GalleryState>(galleryMock);
  const [source, setSource] = useState<SemelSource>('mock');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const photos = await getOneShotGallery('latest');
        if (cancelled) return;
        if (!photos || photos.length === 0) {
          setData(galleryMock);
          setSource('mock');
          setError(null);
          return;
        }
        const now = Date.now();
        const todayCount = photos.filter((p) => now - Date.parse(p.created_at) < 24 * 60 * 60 * 1000).length;
        setData({ todayCount, shots: photos.map(photoToGalleryShot) });
        setSource('real');
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setData(galleryMock);
        setSource('mock');
        setError(err instanceof Error ? err.message : null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  // Optimistic like toggle: update locally, persist via RPC, revert on error.
  const toggleLike = useCallback(async (shotId: string) => {
    const flip = (prev: GalleryState): GalleryState => ({
      ...prev,
      shots: prev.shots.map((s) =>
        s.id === shotId ? { ...s, liked: !s.liked, likes: s.likes + (s.liked ? -1 : 1) } : s,
      ),
    });
    setData(flip);
    try {
      await engageOneShotPhoto(shotId, 'like');
    } catch {
      setData(flip);
    }
  }, []);

  return { data, source, loading, error, refresh, toggleLike };
}

// ---------------------------------------------------------------------------
// Top 100
// ---------------------------------------------------------------------------

export function useSemelTop100(): SemelData<Top100State> {
  const [data, setData] = useState<Top100State>(top100Mock);
  const [source, setSource] = useState<SemelSource>('mock');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const [all, month, week] = await Promise.all([
          getOneShotTop100('all'),
          getOneShotTop100('month'),
          getOneShotTop100('week'),
        ]);
        if (cancelled) return;
        if (!all || all.length === 0) {
          setData(top100Mock);
          setSource('mock');
          setError(null);
          return;
        }
        setData({
          all: mapTop100(all, top100Mock.all),
          month: mapTop100(month ?? [], top100Mock.month),
          week: mapTop100(week ?? [], top100Mock.week),
        });
        setSource('real');
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setData(top100Mock);
        setSource('mock');
        setError(err instanceof Error ? err.message : null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return { data, source, loading, error, refresh };
}

// ---------------------------------------------------------------------------
// Market
// ---------------------------------------------------------------------------

export function useSemelMarket(): SemelMarketData {
  const [data, setData] = useState<MarketState>(marketMock);
  const [source, setSource] = useState<SemelSource>('mock');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ownListing, setOwnListing] = useState<OneShotListing | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const listings = await getOneShotMarket();
        if (cancelled) return;
        if (!listings || listings.length === 0) {
          setData(marketMock);
          setSource('mock');
          setError(null);
          setOwnListing(null);
          return;
        }
        const own = listings.find((l) => l.is_own) ?? null;
        const holding: MarketHolding = own
          ? { position: own.position, marketValue: own.price ?? 0, change: 0 }
          : marketMock.holding;
        const spots = listings.filter((l) => !l.is_own).map(listingToSpot);
        setData({
          holding,
          top500: marketMock.top500,
          volume24h: marketMock.volume24h,
          spots,
        });
        setSource('real');
        setError(null);
        setOwnListing(own);
      } catch (err) {
        if (cancelled) return;
        setData(marketMock);
        setSource('mock');
        setError(err instanceof Error ? err.message : null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const buy = useCallback(
    async (spotId: string): Promise<boolean> => {
      try {
        await buyOneShotPosition(spotId);
        refresh();
        return true;
      } catch {
        return false;
      }
    },
    [refresh],
  );

  const sell = useCallback(
    async (price?: number): Promise<boolean> => {
      try {
        await listOneShotPosition(price);
        refresh();
        return true;
      } catch {
        return false;
      }
    },
    [refresh],
  );

  const cancelSell = useCallback(async (): Promise<boolean> => {
    try {
      await cancelOneShotListing();
      refresh();
      return true;
    } catch {
      return false;
    }
  }, [refresh]);

  return { data, source, loading, error, refresh, buy, sell, cancelSell, ownListing };
}

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------

export function useSemelAccount(): SemelData<AccountState> {
  const [data, setData] = useState<AccountState>(accountMock);
  const [source, setSource] = useState<SemelSource>('mock');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled) return;
        if (!session) {
          setData(accountMock);
          setSource('mock');
          setError(null);
          return;
        }
        const user = session.user;
        const [handle, blocks] = await Promise.all([getOneShotHandle(), getOneShotBlocks()]);
        if (cancelled) return;
        const blocked = (blocks ?? []).map((b) => `@${b.id.slice(0, 8)}`);
        setData({
          globalRank: accountMock.globalRank,
          likes: accountMock.likes,
          photoPlaceholder: accountMock.photoPlaceholder,
          email: user.email ?? accountMock.email,
          username: handle ? `@${handle}` : accountMock.username,
          phone: user.phone ?? accountMock.phone,
          emailConfirmed: user.email_confirmed_at != null,
          passwordSet: true,
          phoneVerified: user.phone_confirmed_at != null,
          blockedCount: blocked.length,
          blocked,
        });
        setSource('real');
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setData(accountMock);
        setSource('mock');
        setError(err instanceof Error ? err.message : null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return { data, source, loading, error, refresh };
}
