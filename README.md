# Meetings

A menu bar app that records your calls and writes down who said what, live. Everything runs on your own computer.

![Two Meetings windows, light and dark, with a live transcript of three people](docs/hero.png)

- **Both sides of the call.** It records your microphone and the system audio, so it works with any meeting app.
- **Live.** Text shows up while people talk. The grey words may still change.
- **Who said what.** The people on the other side are told apart as they talk, up to eight of them. Click a name to change it.
- **No headphones needed.** What your microphone hears from the speakers is removed, though headphones still give the cleanest result.
- **Clean text.** Fillers such as "um" are left out, and the language is detected.
- **Private.** Nothing is uploaded. The only download is the speech models, once.

## Install

There is no ready-made app yet, so you build it yourself. You need a Mac with Apple Silicon and macOS 14.6 or later, [Bun](https://bun.sh) 1.5 or later, [Rust](https://rustup.rs) and the Xcode Command Line Tools.

```sh
bun install
bun run setup
bun run dev
```

The first time, it asks for your name and downloads the speech models (580 MB). It also asks macOS for the microphone and the system audio.

Windows is planned. The code allows for it, but nobody has run it there yet.

![The welcome screen, and a finished transcript](docs/flow.png)

## Use

Start and stop from the menu bar, or with ⌃⌥R from any app. Closing the window doesn't stop the recording.

<img src="docs/menu.png" width="500" alt="The menu: Stop Recording, Show Transcript, Open Recordings Folder, Quit">

Each meeting is a folder in `~/Meetings`:

| File | |
|---|---|
| `transcript.md` | To read |
| `transcript.json` | Each chunk with its time, track and speaker |
| `me.wav`, `them.wav` | The audio, kept until you delete it |

Many places require you to tell people, or to have their consent, before you record them.

### Settings

These are environment variables:

| Variable | |
|---|---|
| `MEETINGS_DIR` | Where meetings are saved |
| `MEETINGS_LANGUAGE` | A language code such as `en`, to not detect it |
| `MEETINGS_DATA` | Where the models and your name are kept |

## How it works

The app is written in TypeScript with [Electrobun](https://electrobun.dev). A small Rust program, `native/capture`, does the native work, in a process of its own for each task:

1. **Record** both tracks, and remove the echo of the speakers from the microphone.
2. **Transcribe** with [Cohere Transcribe 2 Nano](https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano), through the [llama.cpp](https://github.com/ggml-org/llama.cpp) library.
3. **Tell speakers apart** with [Nemotron 3 Diarization](https://huggingface.co/nvidia/Nemotron-3-Diarization), through the [NeMo-Speech.cpp](https://github.com/NVIDIA/NeMo-Speech.cpp) library.

The window is React and Tailwind, with components from the [a5o design system](https://design.a5o.dev) in `src/mainview/components/ui`. Run `bun run lint` after changing it.

In `src/bun`, `segmenter.ts` cuts each track at its pauses, and `meeting.ts` turns the pieces into chunks and saves them as they come in.

## Develop

```sh
bun run test
bun run typecheck
bun run replay them.wav [me.wav]   # audio files instead of a recording, needs ffmpeg
```

`bun run setup` pins llama.cpp and NeMo-Speech.cpp to exact releases. `transcribe.rs` and `diarize.rs` mirror their C headers, so check those when you change a version.

### Release

`bun run build` makes `artifacts/macos-arm64-Meetings.dmg`. Other Macs block it unless it is signed and notarized, which happens when these are set:

```sh
export ELECTROBUN_DEVELOPER_ID="Developer ID Application: Your Name (TEAMID)"
export ELECTROBUN_TEAMID="TEAMID"
export ELECTROBUN_APPLEID="you@example.com"
export ELECTROBUN_APPLEIDPASS="xxxx-xxxx-xxxx-xxxx"   # an app-specific password
```

The app icon is `icon.svg`. After changing it, run `bun scripts/icon.ts`.

## License

[MIT](LICENSE). The models have their own licenses: Apache 2.0 for Cohere Transcribe and [OpenMDW 1.1](https://openmdw.ai/license/1-1/) for Nemotron.
