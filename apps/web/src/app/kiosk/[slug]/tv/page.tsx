'use client';

import React, { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { createQueueLessSocket } from '@queueless/api-client';
import type { QueueCalledPayload, QueueSnapshotPayload } from '@queueless/shared';
import { Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { BrandLogo, LivePulseDot, SplitFlapCode } from '@/components/motion-primitives';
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState('');
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be blocked by browser sandbox
    }
  };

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
      <div className="flex min-h-screen items-center justify-center bg-[#141210] px-6 text-[#FAF8F5]">
        <div className="max-w-md space-y-4 rounded-3xl border border-[#2F2A26] bg-[#1D1917] p-8 text-center">
          <div className="flex justify-center">
            <BrandLogo size={48} />
          </div>
          <h1 className="font-display text-xl font-extrabold">{status.name}</h1>
          <p className="text-sm text-[#C8C1B8]">
            Bu işletme için isteğe bağlı Kiosk / TV bekleme ekranı modu şu an kapalı. İşletme sahibi ayarlardan dilediğinde açabilir.
          </p>
          <Link
            href={`/q/${slug}`}
            className="inline-block rounded-full bg-[#FF4D2E] px-5 py-2.5 text-sm font-semibold text-white"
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
    <div className="flex min-h-screen flex-col bg-[#141210] text-[#FAF8F5]">
      {/* Warm Charcoal 16:9 TV Header with New Brand Mark */}
      <header className="flex h-20 items-center justify-between border-b border-[#2E2925] bg-[#1B1715] px-7">
        <div className="flex items-center gap-3.5">
          <BrandLogo size={40} />
          <div>
            <p className="font-display text-xl font-extrabold leading-tight">{status?.name ?? 'QueueLess TV'}</p>
            {status?.kioskCustomBanner && (
              <p className="text-xs text-[#A8A096]">{status.kioskCustomBanner}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="flex cursor-pointer items-center gap-2 rounded-full border border-[#322C28] bg-[#221E1B] px-3.5 py-1.5 text-xs font-medium text-[#C8C1B8]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            {isFullscreen ? 'Çık' : 'Tam ekran'}
          </button>
          <button
            type="button"
            onClick={() => setVoiceOn((v) => !v)}
            className="flex cursor-pointer items-center gap-2 rounded-full border border-[#322C28] bg-[#221E1B] px-3.5 py-1.5 text-xs font-medium text-[#C8C1B8]"
          >
            {voiceOn ? <Volume2 className="h-4 w-4 text-[#FF4D2E]" /> : <VolumeX className="h-4 w-4" />}
            {voiceOn ? 'Sesli anons açık' : 'Sessiz'}
          </button>
          <span className="flex items-center gap-2 rounded-full bg-[#0E2920] px-3 py-1 text-xs font-semibold text-[#34D399]">
            <LivePulseDot active color="#34D399" />
            Canlı
          </span>
          <span className="font-mono-tabular text-2xl font-bold tracking-tight">{clock}</span>
        </div>
      </header>

      {error ? (
        <div className="flex flex-1 items-center justify-center text-sm text-[#FCA5A5]">{error}</div>
      ) : (
        <main className="grid flex-1 gap-6 p-7 lg:grid-cols-12">
          {/* LEFT 65% — NOW SERVING */}
          <section className="flex flex-col gap-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#C8C1B8]">Şu an çağrılan</h2>
              <span className="rounded-full border border-[#322C28] bg-[#1B1715] px-3 py-1 font-mono-tabular text-xs text-[#C8C1B8]">
                {serving.length} aktif çağrı
              </span>
            </div>

            {serving.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-3xl border border-[#2E2925] bg-[#1B1715] p-12 text-center">
                <div>
                  <p className="font-display text-3xl font-extrabold text-[#FAF8F5]">Çağrı bekleniyor</p>
                  <p className="mt-2 text-sm text-[#9A9288]">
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
                      className="flex flex-wrap items-center justify-between gap-6 rounded-3xl border bg-[#1B1715] px-8 py-6"
                      style={{
                        borderColor: isFresh ? '#FF4D2E' : '#2E2925',
                        borderLeftWidth: '8px',
                        borderLeftColor: '#FF4D2E',
                      }}
                    >
                      <div>
                        <p className="text-sm font-medium text-[#A8A096]">Bilet numarası</p>
                        <div className="mt-2">
                          <SplitFlapCode code={entry.ticketCode} size="tv" surface="dark" />
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-block rounded-2xl bg-[#FF4D2E] px-6 py-3 font-display text-2xl font-extrabold text-white xl:text-3xl">
                          {entry.counterName ?? 'Servis noktası'}
                        </span>
                        <p className="mt-2.5 text-sm font-medium text-[#C8C1B8]">Lütfen yaklaşınız</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT 35% — UP NEXT & WALK-IN QR */}
          <aside className="flex flex-col justify-between gap-5 lg:col-span-4">
            <div className="flex-1 overflow-hidden rounded-3xl border border-[#2E2925] bg-[#1B1715]">
              <div className="flex items-center justify-between border-b border-[#2E2925] px-6 py-4">
                <h2 className="font-display text-base font-bold">Sıradakiler ({snapshot?.waitingCount ?? 0})</h2>
                {status?.kioskShowEta && snapshot && (
                  <span className="font-mono-tabular text-xs font-semibold text-[#F59E0B]">
                    Ort. {Math.max(1, Math.round(snapshot.avgServiceSeconds / 60))} dk
                  </span>
                )}
              </div>
              <div className="divide-y divide-[#2E2925]">
                {waiting.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#9A9288]">Bekleyen bilet yok</div>
                ) : (
                  waiting.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-2xl font-bold text-[#FAF8F5]">{entry.ticketCode}</span>
                        {entry.priority !== 'NORMAL' && (
                          <span className="rounded-full bg-[#311914] px-2.5 py-0.5 text-xs font-semibold text-[#FF826B]">
                            {entry.priority}
                          </span>
                        )}
                      </div>
                      {status?.kioskShowEta && (
                        <span className="font-mono-tabular text-sm font-semibold text-[#F59E0B]">
                          {formatWaitDuration(entry.estimatedWaitSeconds)}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {status?.kioskShowQr && (
              <div className="flex items-center gap-4 rounded-3xl border border-[#2E2925] bg-[#1B1715] p-5">
                <div className="shrink-0 rounded-2xl bg-white p-3">
                  <QRCodeSVG value={`${origin}/q/${slug}`} size={96} />
                </div>
                <div>
                  <p className="font-display text-base font-extrabold text-[#FAF8F5]">QR ile sıraya katıl</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#C8C1B8]">
                    Telefon kameranla okut, sıranı cebinden canlı takip et.
                  </p>
                  <p className="mt-2 font-mono-tabular text-xs font-semibold text-[#FF4D2E]">/q/{slug}</p>
                </div>
              </div>
            )}
          </aside>
        </main>
      )}
    </div>
  );
}
