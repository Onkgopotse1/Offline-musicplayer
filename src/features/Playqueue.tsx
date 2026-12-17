import { Link } from "react-router-dom";
import { useMedia, usePlayer } from "../context/MediaContext.tsx";
import { formatDuration, parseFileName } from "../utils/mediaUtils.ts";

function Playqueue() {
  const { files } = useMedia();
  const {
    queue,
    setQueue,
    currentMediaId,
    setCurrentMediaId,
    setCurrentMediaType,
    setIsPlaying,
    addToRecent,
    isShuffle,
    setIsShuffle,
  } = usePlayer();

  const queuedItems = queue.flatMap((id, index) => {
    const file = files.find((item) => item.id === id);
    return file ? [{ file, index }] : [];
  });

  const playItem = (id: string, type: string) => {
    setCurrentMediaId(id);
    setCurrentMediaType(type.startsWith("video/") ? "video" : "audio");
    setIsPlaying(true);
    addToRecent(id);
  };

  const removeItem = (index: number) => {
    setQueue((currentQueue) => currentQueue.filter((_, itemIndex) => itemIndex !== index));
  };

  return (
    <div className="right-main">
      <div className="topbar">
        <div className="topbar-row">
          <h1 className="topbar-h1">Play queue</h1>
          <span className="playqueue-count">
            {queuedItems.length} {queuedItems.length === 1 ? "track" : "tracks"}
          </span>
        </div>
        <div className="sub-menu playqueue-controls">
          <button
            type="button"
            className={`sub-menu-shuffle-btn${isShuffle ? " active" : ""}`}
            aria-pressed={isShuffle}
            onClick={() => setIsShuffle((shuffle) => !shuffle)}
          >
            ⇄ Shuffle {isShuffle ? "on" : "off"}
          </button>
          <button
            type="button"
            className="playqueue-clear-btn"
            disabled={queue.length === 0}
            onClick={() => setQueue([])}
          >
            Clear queue
          </button>
        </div>
      </div>

      <main className="music-main playqueue-main">
        {queuedItems.length > 0 ? (
          <>
            <div className="music-header playqueue-header">
              <div></div>
              <div className="header-text">Title</div>
              <div className="header-text">Artist</div>
              <div className="header-text">Type</div>
              <div className="header-text">Time</div>
              <div></div>
            </div>
            {queuedItems.map(({ file, index }) => {
              const { artist, song } = parseFileName(file);
              const isVideo = file.type.startsWith("video/");

              return (
                <div
                  key={`${file.id}-${index}`}
                  className={`horizontal-divs playqueue-row${file.id === currentMediaId ? " playing" : ""}`}
                  aria-current={file.id === currentMediaId ? "true" : undefined}
                >
                  <div className="play">
                    <button
                      type="button"
                      className="play-buttons"
                      aria-label={`Play ${song}`}
                      onClick={() => playItem(file.id, file.type)}
                    >
                      ▶
                    </button>
                  </div>
                  <div className="song-name">
                    <p className="text">{song}</p>
                  </div>
                  <div className="artist-name">
                    <p className="text">{artist}</p>
                  </div>
                  <div className="playqueue-type">{isVideo ? "Video" : "Audio"}</div>
                  <div className="time">
                    <p className="text">{formatDuration(file.duration)}</p>
                  </div>
                  <button
                    type="button"
                    className="playqueue-remove-btn"
                    aria-label={`Remove ${song} from queue`}
                    onClick={() => removeItem(index)}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </>
        ) : (
          <section className="playqueue-empty">
            <div className="playqueue-empty-icon" aria-hidden="true">♫</div>
            <h2>Your queue is empty</h2>
            <p>Choose something from your library to get the music going.</p>
            <Link to="/music" className="playqueue-library-link">Browse music</Link>
          </section>
        )}
      </main>
    </div>
  );
}

export default Playqueue;
