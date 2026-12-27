import "../../styles/local styles/Bottom.css";
import React, { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faShuffle,
  faBackward,
  faPlay,
  faPause,
  faForward,
  faRepeat,
  faVolumeHigh,
  faMaximize,
  faMinimize,
  faEllipsis,
} from "@fortawesome/free-solid-svg-icons";

import ErrorBoundary from "../../Error boundaries/Error boundry.tsx";
import { useMedia } from "../../context/MediaContext.tsx";
import { usePlayer } from "../../context/MediaContext.tsx";
import { parseFileName } from "../../utils/mediaUtils.ts";


export default function Bottom() {
  const { files, loadFileData } = useMedia();
  const {
    currentMediaId,
    setCurrentMediaId,
    isPlaying,
    setIsPlaying,
    currentMediaType,
    videoRef,
    queue,          // ← ordered list of IDs set by whichever page is playing
    manualQueue,
    setManualQueue,
    isShuffle, 
    setIsShuffle,
    isRepeat,
    setIsRepeat
  } = usePlayer();


  const [volume, setVolume] = useState(1);
  const [showVolume, setShowVolume] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const volumeCloseTimerRef = useRef<number | null>(null);
  const volumePointerInsideRef = useRef(false);
  const volumeDraggingRef = useRef(false);

  const clearVolumeCloseTimer = () => {
    if (volumeCloseTimerRef.current !== null) {
      window.clearTimeout(volumeCloseTimerRef.current);
      volumeCloseTimerRef.current = null;
    }
  };

  const scheduleVolumeClose = () => {
    clearVolumeCloseTimer();
    if (volumePointerInsideRef.current || volumeDraggingRef.current) return;

    volumeCloseTimerRef.current = window.setTimeout(() => {
      volumeCloseTimerRef.current = null;
      setShowVolume(false);
    }, 3000);
  };

  const toggleVolume = () => {
    if (showVolume) {
      clearVolumeCloseTimer();
      setShowVolume(false);
    } else {
      setShowVolume(true);
      scheduleVolumeClose();
    }
  };

  useEffect(() => () => clearVolumeCloseTimer(), []);

  // Keep refs in sync so closures inside useEffect always read the latest value
  const isShuffleRef = useRef(false);
  const isRepeatRef = useRef(false);
  useEffect(() => { isShuffleRef.current = isShuffle; }, [isShuffle]);
  useEffect(() => { isRepeatRef.current = isRepeat; }, [isRepeat]);

  // The ONE audio element for the whole app
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressRef = useRef<HTMLInputElement | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const loadRequestRef = useRef(0);

  // Derive the current file from the ID
  const currentFile = files.find((f) => f.id === currentMediaId) ?? null;


  // ── Load & play when the track changes ──────────────────────────────
  useEffect(() => {
    if (!currentFile || !currentMediaType) return;

    const media =
      currentMediaType === "video" ? videoRef.current : audioRef.current;
    if (!media) return;

    const requestId = ++loadRequestRef.current;
    setPlaybackError(null);
    loadFileData(currentFile.id).then((blob) => {
      if (requestId !== loadRequestRef.current) return;
      const url = URL.createObjectURL(blob);

      currentUrlRef.current = url;
      media.src = url;
      if (isPlaying) media.play();
    }).catch((error: unknown) => {
      if (requestId === loadRequestRef.current) {
        media.removeAttribute("src");
        setPlaybackError(error instanceof Error ? error.message : "Unable to load this media file.");
      }
    });
    

    return () => {
      loadRequestRef.current += 1;
      if (currentUrlRef.current) {
        URL.revokeObjectURL(currentUrlRef.current);
        currentUrlRef.current = null;
      }
    };
  }, [currentMediaId, currentMediaType]);

  // ── Sync play / pause state to the media element ────────────────────
  useEffect(() => {
    if (!currentMediaType) return;

    const media =
      currentMediaType === "video" ? videoRef.current : audioRef.current;
    if (!media) return;

    if (isPlaying) {
      media.play();
    } else {
      media.pause();
    }
  }, [isPlaying, currentMediaType]);


  // ── Next track ───────────────────────────────────────────────────────
  // Uses the queue set by whichever page is currently playing.
  // Music.tsx sets its sorted audio list, Video.tsx sets its sorted video
  // list, PlaylistMusic.tsx sets that playlist's sorted list.
  // Bottom.tsx never needs to know which page it is.
  const handleNext = () => {
    if (manualQueue.length > 0) {
      const nextId = manualQueue[0]!;
      setManualQueue((pendingQueue) => pendingQueue.slice(1));
      setCurrentMediaId(nextId);
      setIsPlaying(true);
      return;
    }

    if (!currentMediaId || queue.length === 0) return;

    const currentIndex = queue.indexOf(currentMediaId);

    let nextId: string;
    if (isShuffleRef.current) {
      const others = queue.filter((id) => id !== currentMediaId);
      if (others.length === 0) return;
      nextId = others[Math.floor(Math.random() * others.length)]!;
    } else {
      const nextIndex =
        currentIndex + 1 >= queue.length ? 0 : currentIndex + 1;
      nextId = queue[nextIndex]!;
    }

    setCurrentMediaId(nextId);
    setIsPlaying(true);
  };


  // ── Previous track ───────────────────────────────────────────────────
  const handlePrevious = () => {
    if (!currentMediaId || queue.length === 0) return;

    const currentIndex = queue.indexOf(currentMediaId);
    const prevIndex =
      currentIndex - 1 < 0 ? queue.length - 1 : currentIndex - 1;

    setCurrentMediaId(queue[prevIndex]!);
    setIsPlaying(true);
  };


  // ── Auto-play: when a track ends, repeat or go next ─────────────────
  useEffect(() => {
    if (!currentMediaType) return;

    const media =
      currentMediaType === "video" ? videoRef.current : audioRef.current;
    if (!media) return;

    const handleEnded = () => {
      if (isRepeatRef.current) {
        media.currentTime = 0;
        media.play();
      } else {
        handleNext();
      }
    };

    media.addEventListener("ended", handleEnded);
    return () => media.removeEventListener("ended", handleEnded);
  }, [currentMediaId, currentMediaType, queue, manualQueue]);
  // queue is in the dep array so handleNext always closes over the latest queue


  // ── Sync volume ──────────────────────────────────────────────────────
  useEffect(() => {
    const media =
      currentMediaType === "video" ? videoRef.current : audioRef.current;
    if (media) media.volume = volume;
  }, [volume, currentMediaType]);


  // ── Progress bar ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!currentMediaType) return;

    const media =
      currentMediaType === "video" ? videoRef.current : audioRef.current;
    if (!media || !progressRef.current) return;

    setCurrentTime(0);
    setDuration(0);
    const updateProgress = () => {
      setCurrentTime(Number.isFinite(media.currentTime) ? media.currentTime : 0);
      setDuration(Number.isFinite(media.duration) ? media.duration : 0);
    };

    updateProgress();
    media.addEventListener("timeupdate", updateProgress);
    media.addEventListener("loadedmetadata", updateProgress);
    media.addEventListener("durationchange", updateProgress);
    return () => {
      media.removeEventListener("timeupdate", updateProgress);
      media.removeEventListener("loadedmetadata", updateProgress);
      media.removeEventListener("durationchange", updateProgress);
    };
  }, [currentMediaId, currentMediaType]);

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(event.target.value);
    const media = currentMediaType === "video" ? videoRef.current : audioRef.current;
    if (!media || !Number.isFinite(nextTime)) return;
    media.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  };


  // ── Play / Pause toggle ──────────────────────────────────────────────
  const togglePlay = () => {
    if (!currentMediaType) return;
    setIsPlaying((prev) => !prev);
  };

  const goFullscreen = () => {
  const video = videoRef.current;
  if (!video) return;
  const fullscreenTarget = video.closest(".video-player-panel") as HTMLElement | null;
  const target = fullscreenTarget ?? video;

  if (target.requestFullscreen) {
    void target.requestFullscreen();
  } else if ((target as any).webkitRequestFullscreen) {
    (target as any).webkitRequestFullscreen();
  } else if ((target as any).msRequestFullscreen) {
    (target as any).msRequestFullscreen();
  }
};

  // ── Render ───────────────────────────────────────────────────────────
  return (
    <div className="bottom">
      <ErrorBoundary>
        <div className="bottom-mother-container">

          {playbackError && (
            <div role="alert" style={{ position: "fixed", bottom: "128px", left: "50%", transform: "translateX(-50%)", zIndex: 101, maxWidth: "min(90vw, 700px)", padding: "8px 12px", background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca", borderRadius: 6, textAlign: "center" }}>
              {playbackError}
            </div>
          )}

          {currentMediaType === "audio" && <audio ref={audioRef} />}

          {/* Progress Bar */}
          <input
            ref={progressRef}
            type="range"
            aria-label="Seek"
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(currentTime, duration || 0)}
            onChange={handleSeek}
            disabled={!currentMediaType || duration <= 0}
            className="progressBar"
            style={{ "--progress": `${duration > 0 ? (currentTime / duration) * 100 : 0}%` } as React.CSSProperties}
          />

          <div className="bottom-controls-row">
            <div
              className="now-playing-title"
              role="status"
              aria-label="Now playing"
              aria-hidden={!currentFile || currentMediaType !== "audio"}
            >
              {currentFile && currentMediaType === "audio" ? parseFileName(currentFile).song : ""}
            </div>

            {/* Main Controls */}
            <div className="middle-playstation">
              <button
                className={`shuffle-button ${isShuffle ? "active" : ""}`}
                onClick={() => setIsShuffle((p) => !p)}
              >
                <FontAwesomeIcon icon={faShuffle} />
              </button>

              <button className="backward-fast-button" onClick={handlePrevious}>
                <FontAwesomeIcon icon={faBackward} />
              </button>

              <button className="play-button" onClick={togglePlay}>
                <FontAwesomeIcon icon={isPlaying ? faPause : faPlay} />
              </button>

              <button className="forward-fast-button" onClick={handleNext}>
                <FontAwesomeIcon icon={faForward} />
              </button>

              <button
                className={`repeat-button ${isRepeat ? "active" : ""}`}
                onClick={() => setIsRepeat((p) => !p)}
              >
                <FontAwesomeIcon icon={faRepeat} />
              </button>
            </div>

            {/* Secondary Controls */}
            <div className="second-playstation">
              <div className="volume-slot">
                <div
                  className={`volume-wrapper ${showVolume ? "volume-open" : ""}`}
                  onMouseEnter={() => {
                    volumePointerInsideRef.current = true;
                    clearVolumeCloseTimer();
                  }}
                  onMouseLeave={() => {
                    volumePointerInsideRef.current = false;
                    scheduleVolumeClose();
                  }}
                >
                  <button
                    className="volume-button"
                    onClick={toggleVolume}
                  >
                    <FontAwesomeIcon icon={faVolumeHigh} />
                  </button>
                  {showVolume && (
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={volume}
                      onChange={(e) => setVolume(parseFloat(e.target.value))}
                      onPointerDown={() => {
                        volumeDraggingRef.current = true;
                        clearVolumeCloseTimer();
                      }}
                      onPointerUp={() => {
                        volumeDraggingRef.current = false;
                        scheduleVolumeClose();
                      }}
                      onPointerCancel={() => {
                        volumeDraggingRef.current = false;
                        scheduleVolumeClose();
                      }}
                      onKeyDown={(event) => {
                        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) {
                          clearVolumeCloseTimer();
                        }
                      }}
                      onKeyUp={(event) => {
                        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) {
                          scheduleVolumeClose();
                        }
                      }}
                      className="volume-slider"
                    />
                  )}
                </div>
              </div>
              <button className="maximize-button" onClick={goFullscreen}>
                <FontAwesomeIcon icon={faMaximize} />
              </button>
              <button className="minimize-button">
                <FontAwesomeIcon icon={faMinimize} />
              </button>
              <button className="threedots-button">
                <FontAwesomeIcon icon={faEllipsis} />
              </button>
            </div>
          </div>

        </div>
      </ErrorBoundary>
    </div>
  );
}