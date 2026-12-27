# NASA APOD Widget

NASA Astronomy Picture of the Day on your iOS Home Screen, powered by [Scriptable](https://scriptable.app/). No API key or additional backend required.

## Features

- Small, medium and large widgets
- Automatic refresh, subject to iOS scheduling
- Persistent local storage and offline fallback
- High-resolution image rendering and gradient overlay (HD release candidate)
- English interface and date labels
- Video previews when available
- Links to NASA articles

## Installation

1. Install Scriptable from the App Store.
2. Copy the contents of `NASA-APOD.js` into a new Scriptable script named NASA APOD.
3. Run the script once in the app to initialize local storage and preview the large widget.
4. Add a Scriptable widget to your Home Screen and select NASA APOD. Leave the parameter empty.

## Diagnostics

| Parameter | Purpose |
| --- | --- |
| Empty | Normal operation |
| `cache` | Display locally stored content |
| `text` | Test metadata retrieval without images |
| `probe` | Test widget execution |
| `probe-file` | Check stored metadata |
| `probe-render` | Test basic widget rendering |
| `probe-url` | Test widget link configuration |
| `probe-time` | Test refresh scheduling |

## Limitations

The widget requests refreshes every 30–60 minutes; iOS determines actual execution times. The NASA Science feed is an external dependency and may change. Video playback is not supported inside widgets.

## Credits and rights

Astronomy content is provided by [NASA APOD](https://science.nasa.gov/apod/). Individual images may belong to third-party copyright holders. No rights to NASA content or third-party photographs are granted by this project. This is an independent, unofficial project, not affiliated with NASA.

## Release status

The HD release candidate has been visually tested on iOS in small, medium and large Home Screen sizes. Automatic daily rollover and offline recovery of the HD version remain pending validation. The repository script will be updated once the exact tested candidate is available.

Example APOD: [Geminid Meteors over the Mangyu Waterfall](https://science.nasa.gov/image-article/apod-2026-december-27-geminid-meteors-over-the-mangyu-waterfall/), photograph © Luo Hongyang. Screenshots containing third-party photography are not redistributed without confirmed permission.
