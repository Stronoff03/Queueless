'use client';

import React, { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { createQueueLessSocket } from '@queueless/api-client';
import type { QueueCalledPayload, QueueSnapshotPayload } from '@queueless/shared';
import { Volume2, VolumeX } from 'lucide-react';
import { LivePulseDot, SplitFlapCode } from '@/components/motion-primitives';
import { api, formatWaitDuration, getStoredAccessToken, WS_URL } from '@/lib/api';

interface KioskPublicStatus {
  businessId: string;
  slug: string;
  name: string;
  kioskEnabled: boolean;
  kioskVoiceEnabled: boolean;
  kioskShowQr: boolean;
  kioskShowEta: boolean;
  kioskCustomBanner: string | null;
}

export default function KioskTvDisplayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [status, setStatus] = useState<KioskPublicStatus | null>(null);
  const [snapshot, setSnapshot] = useState<QueueSnapshotPayload | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [clock, setClock] = useState('');
  const [voiceOn, setVoiceOn] = useState(true);
  const [error, setError] = useState('');
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const tick = () =>
      setClock(new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  const announceCall = useCallback(
    (payload: QueueCalledPayload) => {
      setHighlightedId(payload.entryId);
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
      highlightTimer.current = setTimeout(() => setHighlightedId(null), 8000);

      if (!voiceOn || typeof window === 'undefined') return;
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.16);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.55);
      } catch {
        // Autoplay audio requires user gesture in some browsers
      }

      if ('speechSynthesis' in window) {
        const spoken = `${payload.ticketCode.replace('-', ' ')} numaralı bilet, lütfen ${payload.counterName ?? 'servis noktasına'} yaklaşınız.`;
        const utter = new SpeechSynthesisUtterance(spoken);
        utter.lang = 'tr-TR';
        utter.rate = 0.95;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      }
    },
    [voiceOn],
  );

  useEffect(() => {
    let mounted = true;
    api
      .get<KioskPublicStatus>(`/api/kiosk/public/${slug}/status`, { skipAuth: true })
      .then(async (st) => {
        if (!mounted) return;
        setStatus(st);
        setVoiceOn(st.kioskVoiceEnabled);
        if (!st.kioskEnabled) return;

        const kioskToken = window.localStorage.getItem(`ql_kiosk_token_${slug}`);
        if (kioskToken) {
          const res = await api.get<{ snapshot: QueueSnapshotPayload }>('/api/kiosk/display', {
            skipAuth: true,
            extraHeaders: { 'x-kiosk-token': kioskToken },
          });
          if (mounted) setSnapshot(res.snapshot);
        } else {
          // Owner preview or public snapshot fallback when kioskEnabled is true
          const res = await api.get<{ snapshot: QueueSnapshotPayload }>(`/api/queues/${st.businessId}/snapshot`, {
            skipAuth: true,
          });
          if (mounted) setSnapshot(res.snapshot);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Kiosk ekranı yüklenemedi'));

    return () => {
      mounted = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!status?.kioskEnabled) return;
    const kioskToken = window.localStorage.getItem(`ql_kiosk_token_${slug}`);
    const accessToken = getStoredAccessToken();
    const socket = createQueueLessSocket(
      WS_URL,
      kioskToken ? { kioskToken } : accessToken ? { accessToken } : {},
    );
    socket.emit('join:business', status.businessId);
    socket.emit('join:kiosk', status.businessId);

    socket.on('queue:snapshot', (snap) => setSnapshot(snap));
    socket.on('queue:called', (payload) => announceCall(payload));
    socket.on('kiosk:settings', (cfg) => {
      setStatus((prev) => (prev ? { ...prev, kioskEnabled: cfg.kioskEnabled } : prev));
    });

    return () => {
      socket.disconnect();
    };
  }, [status?.businessId, status?.kioskEnabled, slug, announceCall]);

  // Clean gated view when business has NOT enabled optional Kiosk mode
  if (status && !status.kioskEnabled) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E1116] px-6 text-[#F3F4F6]">
        <div className="max-w-md space-y-4 rounded-xl border border-[#262C36] bg-[#161B22] p-8 text-center">
          <h1 className="font-display text-xl font-bold">{status.name}</h1>
          <p className="text-sm text-[#B5BDC9]">
            Bu işletme için Kiosk / TV bekleme ekranı modu şu an kapalı. İşletme sahibi ayarlardan isteğe bağlı olarak etkinleştirebilir.
          </p>
          <Link
            href={`/q/${slug}`}
            className="inline-block rounded-lg bg-[#14B8A6] px-4 py-2 text-sm font-medium text-[#071716]"
          >
            QR ile sıraya katıl
          </Link>
        </div>
      </div>
    );
  }

  const serving = (snapshot?.entries ?? []).filter((e) => e.status === 'SERVING' || e.status === 'CALLED');
  const waiting = (snapshot?.entries ?? []).filter((e) => e.status === 'WAITING').slice(0, 6);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://qless.app';

  return (
    <div className="flex min-h-screen flex-col bg-[#0E1116] text-[#F3F4F6]">
      {/* 64px Industrial Swiss Departure Board Header */}
      <header className="flex h-16 items-center justify-between border-b border-[#262C36] bg-[#161B22] px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#14B8A6] font-mono-tabular text-xs font-bold text-[#071716]">
            QL
          </span>
          <div>
            <p className="font-display text-lg font-bold leading-tight">{status?.name ?? 'QueueLess TV'}</p>
            {status?.kioskCustomBanner && (
              <p className="text-xs text-[#8B95A5]">{status.kioskCustomBanner}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setVoiceOn((v) => !v)}
            className="flex items-center gap-1.5 rounded-md border border-[#262C36] px-2.5 py-1 text-xs text-[#B5BDC9]"
          >
            {voiceOn ? <Volume2 className="h-4 w-4 text-[#14B8A6]" /> : <VolumeX className="h-4 w-4" />}
            {voiceOn ? 'Sesli anons açık' : 'Sessiz'}
          </button>
          <span className="flex items-center gap-2 text-xs font-medium text-[#14B8A6]">
            <LivePulseDot active color="#14B8A6" />
            Canlı
          </span>
          <span className="font-mono-tabular text-2xl font-bold tracking-tight">{clock}</span>
        </div>
      </header>

      {error ? (
        <div className="flex flex-1 items-center justify-center text-sm text-[#F87171]">{error}</div>
      ) : (
        <main className="grid flex-1 gap-6 p-6 lg:grid-cols-12">
          {/* LEFT 65% — NOW SERVING */}
          <section className="flex flex-col gap-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#B5BDC9]">Şu an çağrılan</h2>
              <span className="rounded-md border border-[#262C36] bg-[#161B22] px-2.5 py-1 font-mono-tabular text-xs text-[#B5BDC9]">
                {serving.length} aktif çağrı
              </span>
            </div>

            {serving.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-[#262C36] bg-[#161B22] p-12 text-center">
                <div>
                  <p className="font-display text-2xl font-semibold text-[#B5BDC9]">Çağrı bekleniyor</p>
                  <p className="mt-2 text-sm text-[#8B95A5]">
                    Sıradaki bilet çağrıldığında burada anında görüntülenecektir.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid flex-1 gap-4">
                {serving.map((entry, idx) => {
                  const isFresh = highlightedId === entry.id || idx === 0;
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-6 rounded-xl border bg-[#161B22] px-8 py-6"
                      style={{
                        borderColor: isFresh ? '#14B8A6' : '#262C36',
                        borderLeftWidth: '6px',
                        borderLeftColor: '#14B8A6',
                      }}
                    >
                      <div>
                        <p className="text-sm font-medium text-[#8B95A5]">Bilet numarası</p>
                        <div className="mt-2">
                          <SplitFlapCode code={entry.ticketCode} size="tv" surface="dark" />
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-block rounded-lg bg-[#0D2927] px-5 py-2.5 font-display text-2xl font-bold text-[#2DD4BF] xl:text-3xl">
                          {entry.counterName ?? 'Servis noktası'}
                        </span>
                        <p className="mt-2 text-sm text-[#B5BDC9]">Lütfen yaklaşınız</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT 35% — UP NEXT & WALK-IN QR */}
          <aside className="flex flex-col justify-between gap-5 lg:col-span-4">
            <div className="flex-1 overflow-hidden rounded-xl border border-[#262C36] bg-[#161B22]">
              <div className="flex items-center justify-between border-b border-[#262C36] px-5 py-3.5">
                <h2 className="font-display text-base font-semibold">Sıradakiler ({snapshot?.waitingCount ?? 0})</h2>
                {status?.kioskShowEta && snapshot && (
                  <span className="font-mono-tabular text-xs text-[#8B95A5]">
                    Ort. {Math.max(1, Math.round(snapshot.avgServiceSeconds / 60))} dk
                  </span>
                )}
              </div>
              <div className="divide-y divide-[#262C36]">
                {waiting.length === 0 ? (
                  <div className="p-6 text-center text-sm text-[#8B95A5]">Bekleyen bilet yok</div>
                ) : (
                  waiting.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-2xl font-bold text-white">{entry.ticketCode}</span>
                        {entry.priority !== 'NORMAL' && (
                          <span className="rounded bg-[#1E1B4B] px-2 py-0.5 text-xs font-medium text-[#A5B4FC]">
                            {entry.priority}
                          </span>
                        )}
                      </div>
                      {status?.kioskShowEta && (
                        <span className="font-mono-tabular text-sm text-[#B5BDC9]">
                          {formatWaitDuration(entry.estimatedWaitSeconds)}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {status?.kioskShowQr && (
              <div className="flex items-center gap-4 rounded-xl border border-[#262C36] bg-[#161B22] p-4">
                <div className="shrink-0 rounded-lg bg-white p-2.5">
                  <QRCodeSVG value={`${origin}/q/${slug}`} size={96} />
                </div>
                <div>
                  <p className="font-display text-base font-bold text-white">QR ile sıraya katılın</p>
                  <p className="mt-1 text-xs text-[#B5BDC9]">
                    Telefon kameranızla okutun, sıranızı canlı takip edin.
                  </p>
                  <p className="mt-2 font-mono-tabular text-xs text-[#14B8A6]">/q/{slug}</p>
                </div>
              </div>
            )}
          </aside>
        </main>
      )}
    </div>
  );
}
