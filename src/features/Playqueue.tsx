import { Link } from "react-router-dom";
import { useMedia, usePlayer } from "../context/MediaContext.tsx";
import { formatDuration, parseFileName } from "../utils/mediaUtils.ts";

function Playqueue() {
  const { files } = useMedia();
  const {
    queue,
    setQueue,
    manualQueue,
    setManualQueue,
    currentMediaId,
    setCurrentMediaId,
    setCurrentMediaType,
    setIsPlaying,
    addToRecent,
    isShuffle,
    setIsShuffle,
  } = usePlayer();

  const manualItems = manualQueue.flatMap((id, index) => {
    const file = files.find((item) => item.id === id);
    return file ? [{ file, index, source: "manual" as const }] : [];
  });
  const automaticItems = queue.flatMap((id, index) => {
    const file = files.find((item) => item.id === id);
    return file ? [{ file, index, source: "automatic" as const }] : [];
  });
  const queuedItems = [...manualItems, ...automaticItems];
  const queueSections = [
    ...(manualItems.length > 0
      ? [{ key: "manual", title: "Manually added · plays first", items: manualItems }]
      : []),
    ...(automaticItems.length > 0
      ? [{
          key: "automatic",
          title: null,
          items: automaticItems,
        }]
      : []),
  ];

  const playItem = (id: string, type: string, source: "manual" | "automatic", index: number) => {
    if (source === "manual") {
      setManualQueue((pendingQueue) => pendingQueue.slice(index + 1));
    } else {
      setQueue((currentQueue) => {
        const startIndex = currentQueue.indexOf(id);
        return startIndex > 0
          ? [...currentQueue.slice(startIndex), ...currentQueue.slice(0, startIndex)]
          : currentQueue;
      });
    }
    setCurrentMediaId(id);
    setCurrentMediaType(type.startsWith("video/") ? "video" : "audio");
    setIsPlaying(true);
    addToRecent(id);
  };

  const removeItem = (source: "manual" | "automatic", index: number) => {
    if (source === "manual") {
      setManualQueue((currentQueue) => currentQueue.filter((_, itemIndex) => itemIndex !== index));
      return;
    }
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
            disabled={manualQueue.length === 0 && queue.length === 0}
            onClick={() => {
              if (manualQueue.length > 0) {
                setManualQueue([]);
              } else {
                setQueue([]);
              }
            }}
          >
            {manualQueue.length > 0 ? "Clear manual queue" : "Clear queue"}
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
            {queueSections.map(({ key, title, items }) => (
              <section className="playqueue-section" key={key}>
                {title && <h2 className="playqueue-section-title">{title}</h2>}
                {items.map(({ file, index, source }) => {
                  const { artist, song } = parseFileName(file);
                  const isVideo = file.type.startsWith("video/");
                  const isCurrent = file.id === currentMediaId;

                  return (
                    <div
                      key={`${source}-${file.id}-${index}`}
                      className={`horizontal-divs playqueue-row${isCurrent ? " playing" : ""}`}
                      aria-current={isCurrent ? "true" : undefined}
                    >
                      <div className="play">
                        <button
                          type="button"
                          className="play-buttons"
                          aria-label={`Play ${song}`}
                          onClick={() => playItem(file.id, file.type, source, index)}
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
                        onClick={() => removeItem(source, index)}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </section>
            ))}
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
