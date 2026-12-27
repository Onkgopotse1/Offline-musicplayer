import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Playqueue from "../../features/Playqueue.tsx";
import { MediaContext, PlayerContext } from "../../context/MediaContext.tsx";
import type { StoredFile } from "../../type/media.ts";
import "../../styles/local styles/PlayQueue.css";

function makeFile(
  id: string,
  name: string,
  type = "audio/mpeg",
  duration = 180
): StoredFile {
  return {
    id,
    name,
    type,
    lastModified: 1_700_000_000_000,
    size: 1024,
    data: new Blob(),
    uploadedAt: new Date(1_700_000_000_000).toISOString(),
    duration,
  };
}

interface RenderPlayqueueOptions {
  files?: StoredFile[];
  queue?: string[];
  manualQueue?: string[];
  currentMediaId?: string | null;
  isShuffle?: boolean;
}

function renderPlayqueue({
  files = [],
  queue: initialQueue = [],
  manualQueue: initialManualQueue = [],
  currentMediaId = null,
  isShuffle: initialShuffle = false,
}: RenderPlayqueueOptions = {}) {
  const setCurrentMediaId = vi.fn();
  const setCurrentMediaType = vi.fn();
  const setIsPlaying = vi.fn();
  const addToRecent = vi.fn();

  function TestProviders() {
    const [queue, setQueue] = useState(initialQueue);
    const [manualQueue, setManualQueue] = useState(initialManualQueue);
    const [isShuffle, setIsShuffle] = useState(initialShuffle);

    return (
      <MemoryRouter>
        <MediaContext.Provider
          value={{
            files,
            setFiles: vi.fn(),
            saveFile: vi.fn(),
            loadFileData: vi.fn(),
            loadThumbnails: vi.fn(),
            saveThumbnail: vi.fn(),
          }}
        >
          <PlayerContext.Provider
            value={{
              currentMediaId,
              setCurrentMediaId,
              currentMediaType: null,
              setCurrentMediaType,
              isPlaying: false,
              setIsPlaying,
              videoRef: { current: null },
              recentIds: [],
              addToRecent,
              queue,
              setQueue,
              manualQueue,
              setManualQueue,
              isShuffle,
              setIsShuffle,
              isRepeat: false,
              setIsRepeat: vi.fn(),
            }}
          >
            <Playqueue />
            <output data-testid="queue-state">{JSON.stringify(queue)}</output>
            <output data-testid="manual-queue-state">{JSON.stringify(manualQueue)}</output>
          </PlayerContext.Provider>
        </MediaContext.Provider>
      </MemoryRouter>
    );
  }

  render(<TestProviders />);

  return {
    setCurrentMediaId,
    setCurrentMediaType,
    setIsPlaying,
    addToRecent,
  };
}

describe("Playqueue integration", () => {
  describe("Rendering", () => {
    it("renders a styled empty state and disables clearing an empty queue", () => {
      renderPlayqueue();

      expect(screen.getByRole("heading", { name: "Play queue" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Your queue is empty" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Browse music" })).toHaveAttribute("href", "/music");
      expect(screen.getByRole("button", { name: "Clear queue" })).toBeDisabled();
      expect(document.querySelector(".playqueue-empty")).toBeInTheDocument();
      expect(document.querySelector(".playqueue-library-link")).toBeInTheDocument();
      expect(getComputedStyle(document.querySelector(".playqueue-empty")!).display).toBe("flex");
    });

    it("renders queued audio and video in queue order with music-list styling hooks", () => {
      const files = [
        makeFile("audio-1", "Artist One - First Song.mp3", "audio/mpeg", 180),
        makeFile("video-1", "Creator - Concert.mp4", "video/mp4", 245),
      ];

      renderPlayqueue({
        files,
        queue: ["video-1", "missing-file", "audio-1"],
      });

      expect(screen.getByText("2 tracks")).toBeInTheDocument();
      expect(screen.getByText("Concert")).toBeInTheDocument();
      expect(screen.getByText("First Song")).toBeInTheDocument();
      expect(screen.queryByText("missing-file")).not.toBeInTheDocument();
      expect(screen.getAllByText(/^(Video|Audio)$/).map((item) => item.textContent)).toEqual([
        "Video",
        "Audio",
      ]);

      const rows = document.querySelectorAll(".playqueue-row");
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveClass("horizontal-divs");
      expect(document.querySelector(".playqueue-header")).toBeInTheDocument();
      expect(document.querySelector(".music-main.playqueue-main")).toBeInTheDocument();
    });
  });

  describe("Data flow", () => {
    it("resolves queue IDs to saved media and marks the current item as playing", () => {
      const files = [
        makeFile("song-1", "Artist One - First Song.mp3"),
        makeFile("song-2", "Artist Two - Second Song.mp3"),
      ];

      renderPlayqueue({
        files,
        queue: ["song-2", "song-1"],
        currentMediaId: "song-1",
      });

      const rows = document.querySelectorAll(".playqueue-row");
      expect(within(rows[0] as HTMLElement).getByText("Second Song")).toBeInTheDocument();
      expect(within(rows[1] as HTMLElement).getByText("First Song")).toBeInTheDocument();
      expect(rows[1]).toHaveClass("playing");
      expect(rows[1]).toHaveAttribute("aria-current", "true");
      expect(rows[0]).not.toHaveClass("playing");
    });

    it("sends selected media playback details to the shared player state", () => {
      const video = makeFile("video-1", "Creator - Live Set.mp4", "video/mp4");
      const actions = renderPlayqueue({
        files: [video],
        queue: ["video-1"],
      });

      fireEvent.click(screen.getByRole("button", { name: "Play Live Set" }));

      expect(actions.setCurrentMediaId).toHaveBeenCalledWith("video-1");
      expect(actions.setCurrentMediaType).toHaveBeenCalledWith("video");
      expect(actions.setIsPlaying).toHaveBeenCalledWith(true);
      expect(actions.addToRecent).toHaveBeenCalledWith("video-1");
    });
  });

  describe("Interaction", () => {
    it("removes the selected item from shared queue state", () => {
      renderPlayqueue({
        files: [
          makeFile("song-1", "Artist One - First Song.mp3"),
          makeFile("song-2", "Artist Two - Second Song.mp3"),
        ],
        queue: ["song-1", "song-2"],
      });

      fireEvent.click(screen.getByRole("button", { name: "Remove First Song from queue" }));

      expect(screen.getByTestId("queue-state")).toHaveTextContent('["song-2"]');
      expect(screen.queryByText("First Song")).not.toBeInTheDocument();
      expect(screen.getByText("Second Song")).toBeInTheDocument();
    });

    it("toggles shuffle state and applies its active styling hook", () => {
      renderPlayqueue({ isShuffle: false });

      const shuffleButton = screen.getByRole("button", { name: "⇄ Shuffle off" });
      fireEvent.click(shuffleButton);

      expect(screen.getByRole("button", { name: "⇄ Shuffle on" })).toHaveAttribute(
        "aria-pressed",
        "true"
      );
      expect(screen.getByRole("button", { name: "⇄ Shuffle on" })).toHaveClass("active");
    });

    it("clears every item from the shared queue", () => {
      renderPlayqueue({
        files: [makeFile("song-1", "Artist One - First Song.mp3")],
        queue: ["song-1"],
      });

      fireEvent.click(screen.getByRole("button", { name: "Clear queue" }));

      expect(screen.getByTestId("queue-state")).toHaveTextContent("[]");
      expect(screen.getByRole("heading", { name: "Your queue is empty" })).toBeInTheDocument();
    });

    it("shows manual tracks before automatic tracks and clearing them preserves autoplay", () => {
      renderPlayqueue({
        files: [
          makeFile("auto-song", "Artist One - Automatic Song.mp3"),
          makeFile("manual-song", "Artist Two - Manual Song.mp3"),
        ],
        queue: ["auto-song"],
        manualQueue: ["manual-song"],
      });

      const rows = document.querySelectorAll(".playqueue-row");
      expect(within(rows[0] as HTMLElement).getByText("Manual Song")).toBeInTheDocument();
      expect(within(rows[1] as HTMLElement).getByText("Automatic Song")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Clear manual queue" }));

      expect(screen.getByTestId("manual-queue-state")).toHaveTextContent("[]");
      expect(screen.getByTestId("queue-state")).toHaveTextContent('["auto-song"]');
      expect(screen.getByText("Automatic Song")).toBeInTheDocument();
    });
  });
});
