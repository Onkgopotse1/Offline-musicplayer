import { expect, test } from "@playwright/test";
import { Buffer } from "buffer";

function createWavFile(durationSeconds: number) {
	const sampleRate = 8000;
	const dataSize = sampleRate * durationSeconds * 2;
	const wav = Buffer.alloc(44 + dataSize);

	wav.write("RIFF", 0);
	wav.writeUInt32LE(36 + dataSize, 4);
	wav.write("WAVE", 8);
	wav.write("fmt ", 12);
	wav.writeUInt32LE(16, 16);
	wav.writeUInt16LE(1, 20);
	wav.writeUInt16LE(1, 22);
	wav.writeUInt32LE(sampleRate, 24);
	wav.writeUInt32LE(sampleRate * 2, 28);
	wav.writeUInt16LE(2, 32);
	wav.writeUInt16LE(16, 34);
	wav.write("data", 36);
	wav.writeUInt32LE(dataSize, 40);

	return wav;
}

test("uploading and playing audio shows its title in the bottom player", async ({ page }) => {
	await page.goto("/music");
	await page.locator('input[type="file"]').setInputFiles({
		name: "Test Artist - Test Song.wav",
		mimeType: "audio/wav",
		buffer: createWavFile(5),
	});

	const track = page.locator(".horizontal-divs").filter({ hasText: "Test Song" });
	await expect(track).toBeVisible();
	await track.getByRole("button").click();

	await expect(page.getByRole("status", { name: "Now playing" })).toHaveText("Test Song");
	const audio = page.locator("audio");
	await expect.poll(async () =>
		audio.evaluate((element) => {
			const player = element as HTMLAudioElement;
			return !player.paused && player.currentTime > 0;
		}),
	).toBe(true);
});
