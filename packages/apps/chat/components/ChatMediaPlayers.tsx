import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Pause, Play, Volume2, VolumeX } from "lucide-react";

function formatMediaClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function buildWaveformBars(seed: string, count = 28): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    hash ^= i * 2654435761;
    hash = Math.imul(hash, 1597334677);
    const norm = ((hash >>> 0) % 100) / 100;
    // Slight natural envelope so edges look organic
    const edge = Math.sin(((i + 0.5) / count) * Math.PI);
    const h = 22 + Math.round((norm * 0.68 + edge * 0.32) * 74);
    bars.push(Math.min(100, Math.max(20, h)));
  }
  return bars;
}

export function VoiceMessagePlayer({
  src,
  isOutbound = false,
}: {
  src: string;
  isOutbound?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  const bars = useMemo(() => buildWaveformBars(src, 28), [src]);
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
  }, [speed]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      void audio.play().catch(() => {});
    }
  };

  const handleSeek = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const next = Math.max(0, Math.min(duration, ratio * duration));
    audio.currentTime = next;
    setCurrentTime(next);
  };

  const cycleSpeed = () => {
    setSpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  };

  return (
    <div
      className={`flex w-[260px] max-w-[72vw] items-center gap-2.5 rounded-2xl px-3 py-2.5 sm:w-[290px] ${
        isOutbound
          ? "bg-primary text-primary-foreground"
          : "bg-muted/80 text-foreground"
      }`}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? "Pause voice message" : "Play voice message"}
        className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 ${
          isOutbound
            ? "bg-primary-foreground text-primary"
            : "bg-[#0084FF] text-white hover:bg-[#0073E6]"
        }`}
      >
        {isPlaying ? (
          <Pause className="size-4 fill-current" />
        ) : (
          <Play className="ml-0.5 size-4 fill-current" />
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div
          className="flex h-7 cursor-pointer items-center gap-[2px]"
          role="slider"
          aria-label="Seek voice message"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width <= 0) return;
            handleSeek((e.clientX - rect.left) / rect.width);
          }}
        >
          {bars.map((height, idx) => {
            const barRatio = (idx + 1) / bars.length;
            const active = barRatio <= progress;
            return (
              <span
                key={idx}
                style={{ height: `${height}%` }}
                className={`flex-1 rounded-full transition-colors duration-100 ${
                  active
                    ? isOutbound
                      ? "bg-primary-foreground"
                      : "bg-[#0084FF]"
                    : isOutbound
                      ? "bg-primary-foreground/35"
                      : "bg-foreground/20"
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[10.5px] font-medium tabular-nums">
          <span
            className={
              isOutbound ? "text-primary-foreground/80" : "text-muted-foreground"
            }
          >
            {isPlaying || currentTime > 0
              ? formatMediaClock(currentTime)
              : formatMediaClock(duration)}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            className={`rounded-full px-1.5 py-0 text-[10px] font-semibold transition-colors ${
              isOutbound
                ? "bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30"
                : "bg-background/80 text-foreground/80 hover:bg-background"
            }`}
            title="Playback speed"
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
}

export function ChatVideoPlayer({ src }: { src: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
    } else {
      void video.play().catch(() => {});
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void el.requestFullscreen?.().catch(() => {});
    }
  };

  const handleSeek = (ratio: number) => {
    const video = videoRef.current;
    if (!video || !duration) return;
    const next = Math.max(0, Math.min(duration, ratio * duration));
    video.currentTime = next;
    setCurrentTime(next);
  };

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? "group relative flex h-screen w-screen max-h-none max-w-none items-center justify-center overflow-hidden rounded-none bg-black"
          : "group relative max-h-80 w-[300px] max-w-[78vw] overflow-hidden rounded-2xl bg-black sm:w-[340px]"
      }
    >
      <video
        ref={videoRef}
        src={src}
        preload="metadata"
        playsInline
        onClick={togglePlay}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        className={
          isFullscreen
            ? "block h-full w-full max-h-none max-w-none cursor-pointer object-contain"
            : "block max-h-80 w-full cursor-pointer object-contain"
        }
      />

      {/* Center Play Overlay when paused */}
      {!isPlaying && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label="Play video"
          className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors hover:bg-black/35"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-transform hover:scale-105">
            <Play className="ml-0.5 size-5 fill-current" />
          </span>
        </button>
      )}

      {/* Sleek Bottom Control Bar */}
      <div
        className={`absolute inset-x-0 bottom-0 flex flex-col gap-1.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pb-2.5 pt-6 text-white transition-opacity ${
          isPlaying ? "opacity-0 group-hover:opacity-100" : "opacity-100"
        }`}
      >
        <div
          className="h-1.5 w-full cursor-pointer overflow-hidden rounded-full bg-white/25"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width <= 0) return;
            handleSeek((e.clientX - rect.left) / rect.width);
          }}
        >
          <div
            className="h-full rounded-full bg-[#0084FF] transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause video" : "Play video"}
              className="rounded-full p-1 transition-colors hover:bg-white/15"
            >
              {isPlaying ? (
                <Pause className="size-3.5 fill-current" />
              ) : (
                <Play className="size-3.5 fill-current" />
              )}
            </button>
            <span className="text-[10.5px] font-medium tabular-nums text-white/90">
              {formatMediaClock(currentTime)}
              {duration > 0 ? ` / ${formatMediaClock(duration)}` : ""}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              className="rounded-full p-1 transition-colors hover:bg-white/15"
            >
              {isMuted ? (
                <VolumeX className="size-3.5" />
              ) : (
                <Volume2 className="size-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleFullscreen}
              aria-label="Fullscreen"
              className="rounded-full p-1 transition-colors hover:bg-white/15"
            >
              <Maximize2 className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
