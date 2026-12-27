// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: star;

// NASA APOD Widget
// Version: 1.0.0-rc.1
// https://github.com/fbnk/nasa-apod-widget

const NASA_PAGE = "https://science.nasa.gov/apod/";
const FEED_URL = "https://science.nasa.gov/wp-json/wp/v2/apod-basic";
const IMAGE_SIZE = 1200;
const RENDER_WIDTH = 400;
const CACHE_DIRECTORY = "NASA-APOD-v1";
const REFRESH_MINUTES = 60;
const RETRY_MINUTES = 30;
const WIDGET_TIMEOUT = 3200;
const APP_TIMEOUT = 14000;

const parameter = config.runsInWidget ? String(args.widgetParameter ?? "").trim().toLowerCase() : "";
if (["probe", "probe-file", "probe-render", "probe-url", "probe-time"].includes(parameter)) {
  let detail = new Date().toTimeString().slice(0, 8);
  if (parameter === "probe-file") {
    try {
      const cached = readCache(FileManager.local());
      detail = cached ? cached.entry.date + " | " + cached.entry.title : "No entry in the local documents folder";
    } catch (error) {
      detail = String(error);
    }
  }
  const widget = messageWidget(parameter === "probe" ? "Widget start OK" : parameter, detail);
  if (parameter === "probe-url" || parameter === "probe-render") widget.url = NASA_PAGE;
  if (parameter === "probe-time" || parameter === "probe-render") {
    widget.refreshAfterDate = new Date(Date.now() + RETRY_MINUTES * 60 * 1000);
  }
  Script.setWidget(widget);
} else {
  let widget;
  try {
    const family = config.runsInWidget ? config.widgetFamily : "large";
    const now = Date.now();
    const expectedDate = new Date(now - 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const textOnly = parameter === "text";
    const picture = parameter === "cache"
      ? loadLocalPicture()
      : await loadPicture(now, expectedDate, textOnly);
    widget = buildWidget(picture, family, expectedDate, textOnly);
  } catch (error) {
    console.log(String(error));
    widget = messageWidget("Widget error", String(error));
    widget.refreshAfterDate = new Date(Date.now() + RETRY_MINUTES * 60 * 1000);
  }
  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentLarge();
  }
}
Script.complete();

function messageWidget(title, detail) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("10244B");
  widget.setPadding(14, 14, 14, 14);
  widget.addSpacer();
  addText(widget, title, Font.boldSystemFont(19), "FFFFFF", 2);
  widget.addSpacer(5);
  addText(widget, detail, Font.systemFont(12), "BBD5FF", 4);
  widget.addSpacer();
  return widget;
}

function dateCode(time) {
  return new Date(time).toISOString().slice(2, 10).replace(/-/g, "");
}

async function requestBefore(url, deadline, format) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error("NASA request timed out");

  const request = new Request(url);
  request.timeoutInterval = remaining / 1000;
  if (format === "json") {
    request.headers = { Accept: "application/json", "Cache-Control": "no-cache" };
  }
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = Timer.schedule(remaining, false, () => reject(new Error("NASA request timed out")));
  });
  try {
    const loading = format === "json" ? request.loadJSON() : request.loadImage();
    const result = await Promise.race([loading, timeout]);
    const status = request.response?.statusCode;
    if (status !== 200) throw new Error("NASA: HTTP " + status);
    return result;
  } finally {
    timer.invalidate();
  }
}

function loadLocalPicture() {
  const fm = FileManager.local();
  const cached = readCache(fm);
  return { entry: cached?.entry, image: readCachedImage(fm, cached), offline: true, localOnly: true };
}

async function loadPicture(now, expectedDate, textOnly) {
  const fm = FileManager.local();
  const cached = readCache(fm);
  if (config.runsInWidget && !textOnly && cached?.entry.date >= expectedDate
      && now - cached.checkedAt < REFRESH_MINUTES * 60 * 1000) {
    const image = readCachedImage(fm, cached);
    if (image || (!cached.entry.imageURL && cached.entry.type !== "image")) {
      return { entry: cached.entry, image };
    }
  }

  const deadline = now + (config.runsInWidget ? WIDGET_TIMEOUT : APP_TIMEOUT);
  const url = FEED_URL + "?date_from=" + dateCode(now - 86400000)
    + "&date_to=" + dateCode(now) + "&per_page=2";
  let entry;
  try {
    const response = await requestBefore(url, deadline, "json");
    const entries = Array.isArray(response) ? response : [response];
    const latest = entries.reduce((newest, item) =>
      typeof item?.date === "string" && (!newest || item.date > newest.date) ? item : newest, null);
    entry = parseEntry(latest);
  } catch (error) {
    console.log(String(error));
    const image = textOnly ? null : readCachedImage(fm, cached);
    return { entry: cached?.entry, image, offline: true };
  }
  if (cached?.entry.date > entry.date) {
    return { entry: cached.entry, image: textOnly ? null : readCachedImage(fm, cached), offline: true };
  }
  if (textOnly) return { entry };

  const sameImage = entry.imageURL && entry.imageURL === cached?.entry.imageURL;
  let image = sameImage ? readCachedImage(fm, cached) : null;
  const savedImage = image ? cached.imageFile : null;
  if (entry.imageURL && !image) {
    try {
      const source = await requestBefore(entry.imageURL, deadline, "image");
      if (!source) throw new Error("Unable to read NASA image");
      const scale = Math.min(1, IMAGE_SIZE / Math.max(source.size.width, source.size.height));
      image = drawImage(
        source,
        Math.max(1, Math.round(source.size.width * scale)),
        Math.max(1, Math.round(source.size.height * scale))
      );
    } catch (error) {
      console.log(String(error));
    }
  }

  // Preserve the last complete entry if a new image could not be downloaded.
  if (!image && (entry.imageURL || entry.type === "image")) {
    const previousImage = readCachedImage(fm, cached);
    if (cached?.entry && previousImage) {
      return { entry: cached.entry, image: previousImage, offline: true };
    }
  }
  const cacheError = writeCache(fm, entry, image, savedImage);
  return { entry, image, cacheError };
}

function storageDirectory(fm) {
  return fm.joinPath(fm.documentsDirectory(), CACHE_DIRECTORY);
}

function readCache(fm) {
  try {
    return readCacheFile(fm, storageDirectory(fm), "nasa-apod-entry.json");
  } catch (error) {
    console.log(String(error));
    return null;
  }
}

function readCacheFile(fm, directory, name) {
  const path = fm.joinPath(directory, name);
  if (!fm.fileExists(path)) return null;
  const cached = JSON.parse(fm.readString(path));
  if (!cached?.entry?.title || !/^\d{4}-\d{2}-\d{2}$/.test(cached.entry.date)) return null;
  return { ...cached, directory };
}

function readCachedImage(fm, cached) {
  try {
    if (isCacheImage(cached?.imageFile)) {
      const path = fm.joinPath(cached.directory, cached.imageFile);
      return fm.fileExists(path) ? Image.fromData(fm.read(path)) : null;
    }
    return null;
  } catch (error) {
    console.log(String(error));
    return null;
  }
}

function writeCache(fm, entry, image, savedImage) {
  try {
    const directory = storageDirectory(fm);
    if (!fm.fileExists(directory)) fm.createDirectory(directory, true);
    const path = fm.joinPath(directory, "nasa-apod-entry.json");
    const previous = readCache(fm);
    if (previous?.entry.date > entry.date) return null;
    let imageFile = savedImage || null;
    if (image && !imageFile) {
      const name = "nasa-apod-" + entry.date + "-" + UUID.string() + ".png";
      try {
        fm.write(fm.joinPath(directory, name), Data.fromPNG(image));
        imageFile = name;
      } catch (error) {
        return "Unable to save image. " + String(error);
      }
    }
    if (!imageFile && (entry.imageURL || entry.type === "image") && previous?.imageFile) return null;
    fm.writeString(path, JSON.stringify({ entry, imageFile, checkedAt: Date.now() }));
    if (isCacheImage(previous?.imageFile) && previous.imageFile !== imageFile) {
      const previousPath = fm.joinPath(directory, previous.imageFile);
      if (fm.fileExists(previousPath)) fm.remove(previousPath);
    }
    return null;
  } catch (error) {
    return "Unable to save entry. " + String(error);
  }
}

function isCacheImage(name) {
  return typeof name === "string" && /^nasa-apod-\d{4}-\d{2}-\d{2}-[\da-f-]+\.png$/i.test(name);
}

function parseEntry(data) {
  const title = plainText(data?.title);
  const date = data?.date;
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("NASA feed contains no valid daily entry");
  }
  const type = data.media_type;
  const html = data.basic_html || "";
  const mainImage = html.match(/<img\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
  const preview = html.match(/<meta\b[^>]*\bproperty=["']og:image["'][^>]*\bcontent=["']([^"']+)["']/i)?.[1];
  const candidates = type === "image" ? [data.hdurl, mainImage, preview] : [data.hdurl, preview];
  if (preview?.startsWith("https://assets.science.nasa.gov/dynamicimage/")) {
    candidates.unshift(preview);
  }
  const source = candidates.map(plainText).find(url => /^https:\/\//i.test(url));
  const article = data.permalink || data.url || "";
  return {
    title,
    date,
    type,
    imageURL: source ? sizedImageURL(source) : null,
    article: /^https:\/\/science\.nasa\.gov\//i.test(article) ? article : NASA_PAGE,
    explanation: plainText(data.explanation).replace(/^Explanation:\s*/i, ""),
  };
}

function plainText(value) {
  if (typeof value !== "string") return "";
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
    ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…" };
  return value
    .replace(/<\/?(?:br|p|div)\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, entity) => {
      const token = entity.toLowerCase();
      if (!token.startsWith("#")) return entities[token] || original;
      const point = token.startsWith("#x") ? parseInt(token.slice(2), 16) : Number(token.slice(1));
      return point <= 0x10ffff ? String.fromCodePoint(point) : original;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function sizedImageURL(url) {
  // Request smaller dimensions from the NASA image server.
  if (!/^https:\/\/assets\.science\.nasa\.gov\/dynamicimage\//i.test(url)) return url;
  const width = Number(url.match(/[?&]w=(\d+)(?:&|$)/)?.[1]);
  const height = Number(url.match(/[?&]h=(\d+)(?:&|$)/)?.[1]);
  if (!width && !height && !url.includes("?")) {
    return url + "?w=" + IMAGE_SIZE + "&h=" + IMAGE_SIZE + "&fit=clip";
  }
  if (!width || !height || Math.max(width, height) <= IMAGE_SIZE) return url;
  const scale = IMAGE_SIZE / Math.max(width, height);
  return url.replace(/([?&])([wh])=(\d+)(?=&|$)/g, (_, separator, dimension, pixels) =>
    separator + dimension + "=" + Math.max(1, Math.round(Number(pixels) * scale)));
}

function drawImage(image, width, height, shade = false) {
  const context = new DrawContext();
  context.size = new Size(width, height);
  context.opaque = true;
  context.respectScreenScale = shade;
  context.setFillColor(new Color("080D1C"));
  context.fillRect(new Rect(0, 0, width, height));
  const scale = Math.max(width / image.size.width, height / image.size.height);
  const drawnWidth = image.size.width * scale;
  const drawnHeight = image.size.height * scale;
  context.drawImageInRect(image, new Rect((width - drawnWidth) / 2, (height - drawnHeight) / 2,
    drawnWidth, drawnHeight));

  if (shade) {
    const bands = 64;
    const start = Math.round(height * 0.3);
    for (let i = 0; i < bands; i++) {
      const y = Math.round(start + (height - start) * i / bands);
      const end = Math.round(start + (height - start) * (i + 1) / bands);
      context.setFillColor(new Color("050813", 0.92 * Math.pow((i + 1) / bands, 1.15)));
      context.fillRect(new Rect(0, y, width, end - y));
    }
  }
  return context.getImage();
}

function buildWidget({ entry, image, offline, localOnly, cacheError }, family, expectedDate, textOnly) {
  const widget = new ListWidget();
  widget.url = entry?.article || NASA_PAGE;
  widget.setPadding(13, 14, 14, 14);
  const small = family === "small";
  const wide = family === "medium" || family === "extraLarge";
  const compact = small || family === "medium";

  const stale = entry && entry.date < expectedDate;
  const retrySoon = offline || stale
    || (!textOnly && !image && (entry?.type === "image" || entry?.imageURL));
  widget.refreshAfterDate = new Date(Date.now() + (retrySoon ? RETRY_MINUTES : REFRESH_MINUTES) * 60 * 1000);

  if (image) {
    const ratio = wide ? 2.12 : (small ? 1 : 1.05);
    widget.backgroundImage = drawImage(image, RENDER_WIDTH, Math.round(RENDER_WIDTH / ratio), true);
  } else {
    widget.backgroundColor = new Color("10244B");
  }

  widget.addSpacer();

  if (textOnly) {
    const date = new Date();
    const clock = [date.getHours(), date.getMinutes()].map(value => String(value).padStart(2, "0")).join(":");
    addText(widget, "Text test · " + clock, Font.semiboldSystemFont(11), "BBD5FF", 1);
    widget.addSpacer(5);
  }

  if (!entry) {
    addText(widget, "NASA APOD", Font.semiboldSystemFont(11), "BBD5FF", 1);
    widget.addSpacer(5);
    const message = localOnly ? "No saved entry yet" : "NASA feed currently unavailable";
    addText(widget, message, Font.boldSystemFont(17), "FFFFFF", 3);
    return widget;
  }

  const [year, month, day] = entry.date.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mediaLabel = entry.type === "video" ? "Video" : entry.type === "iframe" ? "Interactive" : "";
  const status = offline ? "Cache" : stale ? "Older" : "";
  const label = ["NASA", day + " " + months[Number(month) - 1] + " " + year, mediaLabel, status]
    .filter(Boolean).join("  ·  ");
  addText(widget, label, Font.semiboldSystemFont(10), "BBD5FF", 1);
  widget.addSpacer(4);
  addText(widget, entry.title, Font.boldSystemFont(compact ? 17 : 23), "FFFFFF", small ? 3 : 2);

  const detail = !textOnly && entry.type === "image" && !image ? "Image currently unavailable" : entry.explanation;
  if (!small && detail) {
    widget.addSpacer(5);
    addText(widget, detail, Font.systemFont(compact ? 11 : 13), "E4EBFA", compact ? 2 : 4);
  }
  if (cacheError) {
    widget.addSpacer(5);
    addText(widget, cacheError, Font.systemFont(11), "FFCCAA", 2);
  }
  return widget;
}

function addText(widget, value, font, color, lines) {
  const label = widget.addText(value);
  label.font = font;
  label.textColor = new Color(color);
  label.lineLimit = lines;
  label.minimumScaleFactor = 0.75;
  label.shadowColor = new Color("000000", 0.8);
  label.shadowRadius = 2;
}
