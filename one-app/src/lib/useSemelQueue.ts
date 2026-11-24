import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  engageOneShotPhoto,
  getOneShotCurrentBrandBroadcast,
  getOneShotLatestPhoto,
  getTimedOneShotState,
  joinOneShot,
  leaveOneShot,
  OneShotBrandBroadcast,
  OneShotPhoto,
  OneShotState,
  OneShotUploadError,
  oneShotErrorMessage,
  publishOneShot,
  publishOneShotBrandLivePhoto,
  remainingSeconds,
  uploadAndPublishOneShot,
} from './oneShot';

export type SemelQueue = {
  state: OneShotState | null;
  photo: OneShotPhoto | null;
  brandBroadcast: OneShotBrandBroadcast | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  notice: string | null;
  seconds: number;
  visibleSeconds: number;
  launchSeconds: number;
  launchAt: string | null;
  pendingEntry: string | null;
  join: () => Promise<void>;
  leave: () => Promise<void>;
  uploadPhoto: (uri: string) => Promise<void>;
  retryPublish: () => Promise<void>;
  recoverUpload: () => Promise<void>;
  vote: () => Promise<void>;
  like: () => Promise<void>;
  openPhoto: (photo: OneShotPhoto) => void;
};

export function useSemelQueue(userId: string): SemelQueue {
  const { t } = useTranslation();
  const [state, setState] = useState<OneShotState | null>(null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [photo, setPhoto] = useState<OneShotPhoto | null>(null);
  const [brandBroadcast, setBrandBroadcast] = useState<OneShotBrandBroadcast | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingEntry, setPendingEntry] = useState<string | null>(null);
  const busyRef = useRef(false);
  const stateInFlight = useRef(false);
  const latestInFlight = useRef(false);
  const inFlight = useRef(false);
  const latestRefresh = useRef<() => Promise<void>>(async () => {});

  const refresh = useCallback(async () => {
    if (stateInFlight.current) return;
    stateInFlight.current = true;
    try {
      const timed = await getTimedOneShotState();
      setState(timed.state);
      setOffset(timed.offset);
      setNow(Date.now());
    } catch (failure) {
      setError(oneShotErrorMessage(failure));
    } finally {
      stateInFlight.current = false;
    }
  }, []);

  const refreshLatest = useCallback(async () => {
    if (latestInFlight.current) return;
    latestInFlight.current = true;
    try {
      const [latest, broadcast] = await Promise.all([getOneShotLatestPhoto(), getOneShotCurrentBrandBroadcast()]);
      setPhoto(latest);
      setBrandBroadcast(broadcast);
    } catch {
      // The latest moment is a public feed; the queue clock stays authoritative.
    } finally {
      latestInFlight.current = false;
    }
  }, []);

  const refreshAll = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await Promise.all([refresh(), refreshLatest()]);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [refresh, refreshLatest]);

  useEffect(() => {
    latestRefresh.current = refreshLatest;
  }, [refreshLatest]);

  useEffect(() => {
    void refreshAll();
    const interval = setInterval(() => void refreshAll(), 5000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refreshAll();
    });
    return () => {
      clearInterval(interval);
      clearInterval(clock);
      subscription.remove();
    };
  }, [refreshAll]);

  const act = useCallback(
    async (work: () => Promise<void>) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setError(null);
      try {
        await work();
      } catch (failure) {
        setError(oneShotErrorMessage(failure));
      } finally {
        await latestRefresh.current();
        busyRef.current = false;
        setBusy(false);
      }
    },
    [],
  );

  const join = useCallback(() => {
    return act(async () => {
      const result = await joinOneShot();
      setNotice(result.notificationWarning ?? t('queue.joined'));
    });
  }, [act, t]);

  const leave = useCallback(() => {
    return act(async () => {
      await leaveOneShot();
      setNotice(t('queue.left'));
    });
  }, [act, t]);

  const uploadPhoto = useCallback(
    (uri: string) => {
      return act(async () => {
        const entry = state?.entry;
        if (!entry || entry.status !== 'active' || remainingSeconds(entry.deadline, Date.now(), offset) === 0) {
          throw new Error(t('errors.timeEndedQueue'));
        }
        try {
          await uploadAndPublishOneShot(uri, userId, entry, offset);
          setPendingEntry(null);
          setNotice(t(entry.is_ad ? 'brandContent.livePublished' : 'queue.publishedNotice'));
        } catch (failure) {
          if (failure instanceof OneShotUploadError && failure.stage !== 'prepare' && failure.stage !== 'blocked') {
            setPendingEntry(entry.id);
            setNotice(t('queue.uploadUnconfirmed'));
            return;
          }
          throw failure;
        }
      });
    },
    [act, offset, state, t, userId],
  );

  const retryPublish = useCallback(() => {
    return act(async () => {
      if (!pendingEntry) return;
      const entry = state?.entry;
      if (entry?.is_ad) {
        await publishOneShotBrandLivePhoto(pendingEntry);
      } else {
        await publishOneShot(pendingEntry);
      }
      setPendingEntry(null);
      setNotice(t('queue.published'));
    });
  }, [act, pendingEntry, state, t]);

  const recoverUpload = useCallback(() => {
    return act(async () => {
      const entry = state?.entry;
      if (!entry || entry.status !== 'active' || entry.is_ad || pendingEntry === entry.id) return;
      await publishOneShot(entry.id);
      setNotice(t('queue.published'));
    });
  }, [act, pendingEntry, state, t]);

  const vote = useCallback(() => {
    return act(async () => {
      if (!photo) return;
      await engageOneShotPhoto(photo.id, 'vote');
    });
  }, [act, photo]);

  const like = useCallback(() => {
    return act(async () => {
      if (!photo) return;
      await engageOneShotPhoto(photo.id, 'like');
    });
  }, [act, photo]);

  const openPhoto = useCallback((next: OneShotPhoto) => {
    void engageOneShotPhoto(next.id, 'view').catch(() => {});
  }, []);

  const entry = state?.entry ?? null;
  const seconds = remainingSeconds(entry?.deadline ?? null, now, offset);
  const visibleSeconds = remainingSeconds(photo?.visible_until ?? null, now, offset);
  const launchSeconds = remainingSeconds(state?.launch_at ?? null, now, offset);

  return {
    state,
    photo,
    brandBroadcast,
    loading,
    busy,
    error,
    notice,
    seconds,
    visibleSeconds,
    launchSeconds,
    launchAt: state?.launch_at ?? null,
    pendingEntry,
    join,
    leave,
    uploadPhoto,
    retryPublish,
    recoverUpload,
    vote,
    like,
    openPhoto,
  };
}
