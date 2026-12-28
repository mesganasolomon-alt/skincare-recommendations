# Skincare recommendations

A page with my morning and evening routine, products and tips.

## Files

- `index.html` is the page.
- `products.json` is the list of products and tips.
- `videos.json` is the TikTok list. The robot makes it.
- `feed.html` is an optional spot for a widget.
- `THEME.md` describes the colors and drawing style.

## Put it online

1. Open Settings in this repository.
2. Select Pages.
3. Under Branch, choose `main` and `/ (root)`. Select Save.
4. Wait a few minutes. GitHub shows your link at the top of the Pages screen.

## Update the products

1. Open the Claude version of the page.
2. Add or edit products.
3. Select "Copy for GitHub".
4. Open `products.json` here and select the pencil icon.
5. Replace everything in the file with what you copied. Commit the change.

One item looks like this:

```json
{
  "kind": "product",
  "name": "Product name",
  "url": "https://www.amazon.com/dp/XXXXXXXXXX",
  "step": "cleanser",
  "when": "both",
  "note": "Why you like it",
  "concerns": ["dry", "sensitive"]
}
```

`kind` is `product`, `tip`, `page` (a TikTok page) or `review` (a checked video, made by the Claude page).
`step` is `cleanser`, `toner`, `treatment`, `serum`, `moisturizer`, `sunscreen`, `eye` or `makeup`.
`when` is `am`, `pm` or `both`.
`concerns` can use `acne`, `dark`, `dry`, `oily`, `red`, `sensitive`, `lines`, `dull`, `pores`, `texture`, `eyes` and `sun`.

## The AI matcher

Visitors describe their skin and get matches from `products.json`.

- Model: `Xenova/all-MiniLM-L6-v2` from Hugging Face, run with Transformers.js.
- It runs in the visitor's browser. It needs no server and no key.
- It compares the meaning of the visitor's words with each product's name, note and concerns.
- If the model cannot load, the page matches by concern labels.

The matcher does not diagnose skin conditions.

## The live TikToks

`.github/workflows/tiktok.yml` is a robot that runs twice a day.

1. It asks Apify for new videos from one skincare hashtag.
2. It removes ads, off-topic videos and risky home remedies.
3. It saves the links and captions in `videos.json`.
4. The page reads `videos.json` and shows the videos in TikTok's player.

The Apify key lives in Settings, Secrets and variables, Actions, under the name `APIFY_TOKEN`. Never put the key in a file.

To change hashtags, edit the `TAGS` line in `tiktok.yml`.

If you prefer a no-code widget, paste its embed code into `feed.html`.

## The video checker

It runs on the Claude version of the page. Save a result there, then use "Copy for GitHub" to show it here.
