# Development log

The big plan is built in stages. Miscu said yes to the preview, so the work is now in the live page.

## Checklist

| Stage | What | State |
|---|---|---|
| 1 | Product facts, evidence labels, Explorer, profiles, comparison, ingredient library, saved products, How we know page | Done. In the live file |
| 2 | My Skincare: budget routines, cost, routine check, opened dates, daily ticks, saved routines | Done. In the live file |
| 3 | TikTok product cards, creator counts, match score, chat buttons, pasted TikTok links | Built. Needs scripts from the robot and the new AI worker to fill up |
| 4 | Prices and full ingredient lists | 19 prices found by hand. The robot looks for the rest each month |
| 5 | Menu in 7 groups | Done |
| 6 | Consumer Lab: charts of what people say | Not started. Needs more comments |
| 7 | Melanin Lab: tinted shades, dark mark guides | Not started. White cast check and sunscreen finder are there |
| 8 | Trends and claim checker, community health, full accessibility check | Not started |

Decided by Miscu: English only. No photos of her own bottles. Use what is online. Thumbs up and down is not built, because it needs a database.

## Stages 2 to 5, December 30, 2026

**New files**: `mine.js` (My Skincare).
**Changed**: `index.html`, `explore.js`, `explore.css`, `facts.json`, `skin-ai-worker.js`, `tiktok.yml`, `links.yml`, `README.md`. `preview.html` is not needed any more.

**How product cards are kept honest**: the AI fills in the card. Then code drops a product that is not named in the video, a skin tone the creator did not say, and a white cast claim when nobody said it. The site counts creators only when 3 or more talk about the same product.

**How prices work**: each price has a store and a date. The robot reads brand pages, not Amazon, and stays out when a site asks robots to. It keeps old prices and notes when an ingredient list changes.

**Tests**: 12 older tests, the full My Skincare flow, all 10 pages at 1200 and 360 pixels, and both robots with fake pages. All pass.
**Not tested**: real store pages, the real AI, a real phone, a screen reader.
**Known limits**: 26 products have no price yet. The Amazon check could not read 37 products. The robot now prints the reason.
**Cost**: $0 for prices. Cards use the free Cloudflare amount, up to 10 videos a run, 13 runs a week.

## Stage 1, December 30, 2026

**New files**
- `preview.html`: the test version of the site. It is a copy of `index.html` plus the Explorer. Search engines are told to skip it.
- `explore.js` and `explore.css`: the Explorer.
- `facts.json`: facts about 45 products. `null` means nobody has checked it.
- `ingredients.json`: 31 ingredients. 17 have a source we read.
- `check_data.py`: finds duplicates, missing sources and wrong data.

**Changed**
- `index.html`: one dry skin tip said the American Academy of Dermatology recommends ceramides. Its page does not say that, so the tip was fixed.
- `products.json` was not changed in this stage.

**Tests**
- 23 real searches, profile, compare, save, refresh and keyboard focus: pass.
- All 9 tabs at 1200 and 360 pixels wide: pass, no errors.
- `check_data.py`: no mistakes. It also caught 4 planted mistakes.
- Not tested: a real phone, a real screen reader, and "Search by meaning", which downloads a model.

**Models and libraries**
- No new ones. "Search by meaning" uses the Hugging Face model the site already had.

**Decisions made without asking**
- Full ingredient lists were not copied from other sites. One sunscreen has several different lists online, because the US and Korean versions differ.
- Products with unknown scent are hidden by the "No added scent" filter.
- Leaving out vitamin C also leaves out acerola. Leaving out retinol also leaves out tretinoin.
- No safety scores and no "clean" labels.

**Limits**
- No prices, sizes or full ingredient lists yet.
- Main ingredients come from the brand, not from a lab.

**Cost**
- $0 a month. It runs in the browser.

## If the site makes money one day
- DermNet photos are for non-commercial use only. Replace them or ask DermNet first.
- Check the terms of Pexels, Unsplash, TikTok embeds, Apify, Tavily and Cloudflare again.
- Say clearly when a link pays you. Keep paid links out of the match score.
