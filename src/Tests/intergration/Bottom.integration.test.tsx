import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";

vi.mock("@fortawesome/react-fontawesome", () => ({
  FontAwesomeIcon: () => null,
}));

vi.mock("@fortawesome/free-solid-svg-icons", () => ({
  faShuffle: {},
  faBackward: {},
  faPlay: {},
  faPause: {},
  faForward: {},
  faRepeat: {},
  faVolumeHigh: {},
  faMaximize: {},
  faMinimize: {},
  faEllipsis: {},
}));

import Bottom from "../../components/Layout/Bottom.tsx";
import {
  MediaContext,
  PlayerContext,
} from "../../context/MediaContext.tsx";

function renderBottom(overrides: Partial<{
  files: any[];
  loadFileData: (id: string) => Promise<Blob>;
  currentMediaId: string | null;
  currentMediaType: "audio" | "video" | null;
  isPlaying: boolean;
  isShuffle: boolean;
  isRepeat: boolean;
  queue: string[];
  manualQueue: string[];
  setCurrentMediaId: React.Dispatch<React.SetStateAction<string | null>>;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  setIsShuffle: React.Dispatch<React.SetStateAction<boolean>>;
  setIsRepeat: React.Dispatch<React.SetStateAction<boolean>>;
  setManualQueue: React.Dispatch<React.SetStateAction<string[]>>;
}> = {}) {
  const files = overrides.files ?? [];
  const loadFileData = overrides.loadFileData ?? vi.fn().mockResolvedValue(new Blob());
  const currentMediaId = overrides.currentMediaId ?? null;
  const currentMediaType = overrides.currentMediaType ?? null;
  const isPlaying = overrides.isPlaying ?? false;
  const isShuffle = overrides.isShuffle ?? false;
  const isRepeat = overrides.isRepeat ?? false;
  const queue = overrides.queue ?? [];
  const manualQueue = overrides.manualQueue ?? [];
  const noopSetCurrentMediaId = ((value: React.SetStateAction<string | null>) => value) as React.Dispatch<React.SetStateAction<string | null>>;
  const noopSetIsPlaying = ((value: React.SetStateAction<boolean>) => value) as React.Dispatch<React.SetStateAction<boolean>>;
  const noopSetIsShuffle = ((value: React.SetStateAction<boolean>) => value) as React.Dispatch<React.SetStateAction<boolean>>;
  const noopSetIsRepeat = ((value: React.SetStateAction<boolean>) => value) as React.Dispatch<React.SetStateAction<boolean>>;

  return render(
    <MediaContext.Provider
      value={{
        files,
        setFiles: vi.fn(),
        saveFile: vi.fn(),
        loadFileData,
        loadThumbnails: vi.fn(),
        saveThumbnail: vi.fn(),
      }}
    >
      <PlayerContext.Provider
        value={{
          currentMediaId,
          setCurrentMediaId: overrides.setCurrentMediaId ?? noopSetCurrentMediaId,
          currentMediaType,
          setCurrentMediaType: vi.fn(),
          isPlaying,
          setIsPlaying: overrides.setIsPlaying ?? noopSetIsPlaying,
          videoRef: { current: null },
          recentIds: [],
          addToRecent: vi.fn(),
          queue,
          setQueue: vi.fn(),
          manualQueue,
          setManualQueue: overrides.setManualQueue ?? vi.fn(),
          isShuffle,
          setIsShuffle: overrides.setIsShuffle ?? noopSetIsShuffle,
          isRepeat,
          setIsRepeat: overrides.setIsRepeat ?? noopSetIsRepeat,
        }}
      >
        <Bottom />
      </PlayerContext.Provider>
    </MediaContext.Provider>
  );
}

describe("Bottom player", () => {
  describe("Rendering", () => {
    it("renders the progress bar and player controls", () => {
      renderBottom();

      expect(screen.getByRole("slider", { name: "Seek" })).toBeDisabled();
      expect(screen.getAllByRole("button")).toHaveLength(9);
    });

    it("shows a useful error when stored media bytes are unavailable", async () => {
      const file = { id: "china", name: "china.mp3", type: "audio/mpeg" };
      renderBottom({
        files: [file],
        currentMediaId: "china",
        currentMediaType: "audio",
        loadFileData: vi.fn().mockRejectedValue(
          new Error('Media data for "china.mp3" is missing or invalid. Re-import this file to restore playback.')
        ),
      });

      expect(await screen.findByRole("alert")).toHaveTextContent(
        'Media data for "china.mp3" is missing or invalid. Re-import this file to restore playback.'
      );
    });
  });

  describe("Interaction", () => {
    it("seeks the active audio to the selected time", () => {
    const { container } = renderBottom({ currentMediaType: "audio" });
    const audio = container.querySelector("audio")!;
    const slider = screen.getByRole("slider", { name: "Seek" });
    let audioTime = 0;

    Object.defineProperty(audio, "duration", { configurable: true, value: 120 });
    Object.defineProperty(audio, "currentTime", {
      configurable: true,
      get: () => audioTime,
      set: (time: number) => { audioTime = time; },
    });
    fireEvent.loadedMetadata(audio);

    expect(slider).toHaveAttribute("max", "120");
    fireEvent.change(slider, { target: { value: "45" } });

    expect(audio.currentTime).toBe(45);
      expect(slider).toHaveValue("45");
    });

    it("reveals and updates the volume slider when toggled", () => {
      renderBottom();

      const volumeButton = document.querySelector(".volume-button") as HTMLButtonElement;
      fireEvent.click(volumeButton);

      const slider = document.querySelector(".volume-slider") as HTMLInputElement;
      expect(slider).toBeInTheDocument();

      fireEvent.change(slider, { target: { value: "0.25" } });
      expect(slider.value).toBe("0.25");
    });

    it("calls the play toggle when the main player button is clicked", () => {
      const setIsPlaying = vi.fn();
      renderBottom({ currentMediaType: "audio", setIsPlaying });

      fireEvent.click(document.querySelector(".play-button") as HTMLButtonElement);

      expect(setIsPlaying).toHaveBeenCalledOnce();
      const updatePlaying = setIsPlaying.mock.calls[0]?.[0] as (playing: boolean) => boolean;
      expect(updatePlaying(false)).toBe(true);
      expect(updatePlaying(true)).toBe(false);
    });
  });

  describe("Dataflow", () => {
    it("shows active shuffle and repeat state from player context", () => {
      const { container } = renderBottom({ isShuffle: true, isRepeat: true });

      expect(container.querySelector(".shuffle-button")?.className).toContain("active");
      expect(container.querySelector(".repeat-button")?.className).toContain("active");
    });

    it("moves to the next queue item when the forward button is clicked", () => {
      const setCurrentMediaId = vi.fn();
      const setIsPlaying = vi.fn();

      renderBottom({
        currentMediaId: "track-1",
        currentMediaType: "audio",
        queue: ["track-1", "track-2"],
        manualQueue: [],
        setCurrentMediaId,
        setIsPlaying,
      });

      fireEvent.click(document.querySelector(".forward-fast-button") as HTMLButtonElement);

      expect(setCurrentMediaId).toHaveBeenCalledWith("track-2");
      expect(setIsPlaying).toHaveBeenCalledWith(true);
    });

    it("plays and consumes manual tracks before advancing the automatic queue", () => {
      const setCurrentMediaId = vi.fn();
      const setManualQueue = vi.fn();
      renderBottom({
        currentMediaId: "track-1",
        currentMediaType: "audio",
        queue: ["track-1", "track-2"],
        manualQueue: ["manual-1", "manual-2"],
        setCurrentMediaId,
        setManualQueue,
      });

      fireEvent.click(document.querySelector(".forward-fast-button") as HTMLButtonElement);

      expect(setCurrentMediaId).toHaveBeenCalledWith("manual-1");
      const consumeNext = setManualQueue.mock.calls[0]?.[0] as (queue: string[]) => string[];
      expect(consumeNext(["manual-1", "manual-2"])).toEqual(["manual-2"]);
    });
  });
});