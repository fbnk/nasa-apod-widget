# NASA APOD Widget

NASA Astronomy Picture of the Day on your iOS Home Screen, powered by [Scriptable](https://scriptable.app/). No API key or additional backend required.

![Small, medium and large NASA APOD widgets](assets/widget-preview.webp)

*Image credit: © Luo Hongyang. Source: [NASA APOD, December 27, 2026](https://science.nasa.gov/image-article/apod-2026-december-27-geminid-meteors-over-the-mangyu-waterfall/). Preview assembled from Home Screen screenshots and AI-assisted edge cleanup; not a pixel-exact screenshot.*

## Features

- Small, medium and large widgets
- Automatic refresh, subject to iOS scheduling
- Persistent local storage and offline fallback
- High-resolution image rendering (up to 1,200 pixels) with Retina scaling and gradient overlay
- Lossless PNG cache in an isolated local storage directory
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

Version 1.0.0 has been visually tested on iOS in small, medium and large Home Screen sizes. Automatic daily rollover and offline recovery of the HD version remain pending validation. See [releases](https://github.com/fbnk/nasa-apod-widget/releases).

The preview photograph remains the property of its copyright holder. Attribution does not imply a license to reuse it.
