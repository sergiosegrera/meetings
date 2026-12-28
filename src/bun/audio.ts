import { closeSync, openSync, writeSync } from "node:fs";

export const SAMPLE_RATE = 16_000;

function wavHeader(dataBytes: number): Uint8Array {
	const view = new DataView(new ArrayBuffer(44));
	const ascii = (at: number, text: string) => {
		for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i));
	};
	ascii(0, "RIFF");
	view.setUint32(4, 36 + dataBytes, true);
	ascii(8, "WAVEfmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true); // PCM
	view.setUint16(22, 1, true); // mono
	view.setUint32(24, SAMPLE_RATE, true);
	view.setUint32(28, SAMPLE_RATE * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	ascii(36, "data");
	view.setUint32(40, dataBytes, true);
	return new Uint8Array(view.buffer);
}

const bytesOf = (samples: Int16Array) =>
	new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);

/** From 0 for silence to 1 for loud speech. */
export function loudness(samples: Int16Array): number {
	if (!samples.length) return 0;
	const power = samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length;
	const decibels = 10 * Math.log10(power / 32768 ** 2 + 1e-10);
	return Math.min(1, Math.max(0, (decibels + 50) / 42));
}

/** A WAV file that is playable at any moment, so a crash only loses the last second. */
export class WavFile {
	private readonly file: number;
	private bytes = 0;
	private headerBytes = 0;

	constructor(path: string) {
		this.file = openSync(path, "w");
		writeSync(this.file, wavHeader(0));
	}

	write(samples: Int16Array) {
		writeSync(this.file, bytesOf(samples), 0, samples.byteLength, 44 + this.bytes);
		this.bytes += samples.byteLength;
		if (this.bytes - this.headerBytes >= SAMPLE_RATE * 2) this.updateHeader();
	}

	close() {
		this.updateHeader();
		closeSync(this.file);
	}

	private updateHeader() {
		writeSync(this.file, wavHeader(this.bytes), 0, 44, 0);
		this.headerBytes = this.bytes;
	}
}
