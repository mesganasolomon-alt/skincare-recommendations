# Skincare recommendations

Korean skincare education centered on Black and brown skin. It teaches a simple routine, checks products for white cast and helps people find care.

## Files

- `index.html` is the page.
- `products.json` is the list of products and tips.
- `videos.json` is the TikTok list. The robot makes it.
- `ai.json` holds the web address of the AI helper.
- `skin-ai-worker.js` is the code for the AI helper. It runs on Cloudflare.
- `links.json` is the last link check. The link robot makes it.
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

`kind` is `product`, `tip`, `page` (a TikTok page), `miscu` (one of Miscu's picks, with a `cat` for its category), `miscunote` (Miscu's advice) or `review` (a checked video, made by the Claude page).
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

1. It asks Apify for new videos from the creators in the `WHO` list in `index.html`. It takes 4 creators a day, so each one gets a turn about every 4 days. Each evening it also takes one hashtag. Every second evening that hashtag looks for videos that question a trend. In the evening it also reads up to 5 comments on a sunscreen video and keeps the ones about white cast, without usernames.
2. It removes ads, paid videos, brand and shop accounts, off-topic videos and risky home remedies. A video needs 10,000 views, 500 likes and 20 comments. To change this, edit `MIN` in both `tiktok.yml` and `index.html`.
3. It saves the links and captions in `videos.json`. A free Hugging Face model, `Xenova/opus-mt-ko-en`, translates Korean into English. The site shows English only.
4. The page reads `videos.json` and shows the videos in TikTok's player.

The Apify key lives in Settings, Secrets and variables, Actions, under the name `APIFY_TOKEN`. Never put the key in a file.

Each morning the robot takes the next hashtag in `TAGS` and gets its most liked videos from the past month, from any creator. Each evening it visits one creator from the `WHO` list. Pressing "Run workflow" does the morning job with the next hashtag.

It also saves what is said in each video, from TikTok's own captions. The AI reads it. The page does not show it, because the words belong to the creator. Some videos have no captions.

To change hashtags, edit the `TAGS` list in `tiktok.yml`.

If you prefer a no-code widget, paste its embed code into `feed.html`.

## The skin AI chat

1. A visitor clicks "Ask AI about this" on a video.
2. The page sends the caption and the question to the helper on Cloudflare.
3. The helper reads `videos.json`, finds the loaded TikToks that fit the question by words and by meaning, and picks the best parts of their scripts.
4. It asks an open AI model, gpt-oss-120b, and sends the answer back. If that model fails, it tries Llama 3.3, then GLM 4.7 Flash. All of them share the free 10,000 neurons a day, which is about 40 questions. To change models, edit `MODELS`.
5. Code checks the answer. It removes any @name that is not in the data, and it links only the videos the answer names.

The address of the helper is in `ai.json`. Only this site may use it. There is no key to hide.

## The video checker

It runs on the Claude version of the page. Save a result there, then use "Copy for GitHub" to show it here.

## The skin type quiz

### Explore, My Skincare and product cards

- `explore.js` runs search, product pages, comparison, ingredients and the match score. `mine.js` runs My Skincare. `explore.css` styles both.
- `facts.json` holds prices, sizes and main ingredients. To fix a price by hand, change `usd`, `store`, `url` and `checked`. `ingredients.json` holds the ingredient library.
- `MENU` in `index.html` holds the menu groups.
- The TikTok robot asks the AI helper to make product cards from the scripts, up to 10 videos a run. The link robot looks for prices and ingredient lists on brand pages each month.
- Run `python3 check_data.py` to find mistakes in the data.
- `DEVLOG.md` says what is done and what is next.

### Find your sunscreen

On the White cast check tab. `SUNN` holds the buttons and which products each one shows. `SUNF` says how each of Miscu's sunscreens feels and who it suits. `SASS` holds picks from Dr. Julian Sass's shop page. Do not copy scores from his database. Link to it instead.

### Pictures in the quiz

The site opens on the quiz. Photos show only on answers that are hard to picture. Six of them are in this repo, next to `index.html`: `quiz-oily.jpg`, `quiz-combination.jpg`, `quiz-nose.jpg`, `quiz-pores.jpg`, `quiz-redness.jpg` and `quiz-breakouts.jpg`. To change one, upload a new photo with the same name. `OWN` in `index.html` holds the credits. `PICS` says which answer gets a photo, and `REALPIC` says which photo it is.

- `SP` holds the skin drawings. They are original. `TONES` holds the four skin tones, and the drawings change when someone picks a tone.
- `PICS` says which drawing goes with which answer.
- `PORE` holds the four pore types: name, what to use, why, and the goal it adds to the routine.
- `REALPIC` puts real skin photos on the answers. A number is a photo on Pexels. Delete a number to take that photo out. If none is left, the drawing shows.
- Open `photo-check.html` to see every photo on one page.
- `PHOTO` holds the medical photos, and `REAL` says which question shows them. They load only when someone opens the box.

The real photos come from DermNet under CC BY-NC-ND 4.0. Keep the credit and the link. Do not crop them, edit them or cover the watermark. The licence covers non-commercial sites only. If this site ever earns money, take the photos out or ask DermNet first. Never use them to train AI.


The quiz is modeled on the GoodRx skin type quiz by Sarah Gupta, MD, reviewed by Maria Robinson, MD, MBA. The wording and drawings here are original, and GoodRx did not make or approve this version. The quiz scores answers in the browser and keeps the result there. Care tips follow American Academy of Dermatology pages, which are linked on the result.

## The white cast check

- Everyone gets a label check. It looks for mineral filters, iron oxides and tone-up claims. It runs in the browser.
- On the Claude page, Claude also searches for reviews from people with brown and deep skin. Save a result there, then use "Copy for GitHub" to show it here.
- A product gets a warning when several people with brown or deep skin report an obvious cast. Fewer than 3 reviews always shows as unclear.

## The comment sorter

After each run, a Hugging Face model reads the new videos and comments: `MoritzLaurer/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7`, in the `Xenova` version made for JavaScript (MIT license, works in Korean and English). It runs on GitHub for free. For each video it decides if it is about Korean skincare, if it looks like an ad, what kind of video it is and which skin concerns it covers. For each comment it picks a topic. To change what it looks for, edit `KIND`, `ABOUT` and `TOPICS` in `tiktok.yml`. No training is needed.

## The link checker

`.github/workflows/links.yml` checks product links on the 3rd of each month. Open the run on the Actions tab to see the report. If an Amazon page is gone, the button on the site searches Amazon instead. It never changes `products.json`. It also asks TikTok if each account on the TikTok and who to follow tab still exists, and hides the ones that are gone.

## Sources

Every source is listed on the site's Sources tab with what it was used for. When you add advice from a new source, add it to the `SRC` list in `index.html`.

## Product photos

Put photos in the `photos` folder. Use JPG, PNG or WebP. Name each file with at least two words from the product name, such as `round lab dokdo.jpg`. The site finds the match and shows it. Products without a photo keep their drawing.

Extra words in the file name are fine if the full product name is in there too. Example: `Black Girl Sunscreen Moisturizing Lotion SPF 30.jpg` matches the product `Black Girl Sunscreen`. To choose a file yourself, add `"photo": "exact file name.jpg"` to the product in `products.json`.

Use your own photos, or ones you have permission to use.

The link robot also looks for free photos on Open Beauty Facts (CC BY-SA), then Wikimedia Commons, and saves them in `free-photos.json`. Your own photo always wins.

Do not copy photos from Amazon. Its rules allow them only through its Associates tools.

## Trend check

Edit the `TREND` list in `index.html`. Each trend has the claim, how it is meant to work, what the evidence says, advice for melanin-rich skin and a source. `p` is the proof score from 0 to 3.

## Who to follow

Edit the `WHO` list for creators and the `BR` list for brands in `index.html`. Leave out `tt` or `ig` and that button does not show. `shop` holds the stores in the Shop menu. Brand cards show the small logo from the brand's website. To use another logo, add it to the `photos` folder as `logo` plus the brand name, such as `logo anua.png`. Circles show initials. If a creator gives you permission to use a photo, add it to the `photos` folder as `creator` plus their TikTok name, such as `creator drjennyliu.jpg`.

To choose the TikTok for a product, add a `video` line with its full TikTok address to that product in `products.json`.

## Miscu's Recommendations

Your products and "My tip" notes are in `products.json`. Each step in the routine opens Miscu's Products with the products whose `step` and `when` match. A step with no products is not clickable. The routine, the week and the dermatologist tips are near the words `ROUTE`, `mweek` and `DOC` in `index.html`. To use your own picture for a step, add it to the `photos` folder as `step cleanse.jpg`, `step tone.jpg`, `step treat.jpg`, `step soften.jpg` or `step protect.jpg`.

## Miscu's Products

Cards are grouped by type or brand. Click a product to open its notes. `about`, `how` and `src` hold the brand's summary, directions and link. `note` holds Miscu's own words and shows on the yellow note. In `products.json`, `\n` in a note starts a new line. The first line shows in bold. `\n\n` starts a part that folds away. The brand comes from the start of the product name. If a new brand has two or more words, add it to the `TWO` list in `index.html`.

## Quiz result to routine

When someone finishes the quiz, they get a morning and evening routine made from the products on the list.

- `FIT` in `index.html` says which skin types each product is for, what it helps with and who should skip it.
- `GOAL` holds the "What do you want help with?" buttons.
- `PLAN` holds the steps. A `1` at the end marks a "Start here" step.
- A new product can carry this in `products.json` instead: `"best":["dry"], "ok":["normal"], "helps":["dark"], "skip":["sensitive"]`.
- Exfoliants and retinol only show in the evening Treatment step. Sensitive skin does not get them.

## Quiz choices

- Short quiz: `QZ`, 6 questions.
- Longer quiz: `QL`, 18 questions in our own words. `PART` holds the "Why we ask" text. It covers oil, reactions, dark marks, lines, sun, eyes, sunscreen, pregnancy and your goal.
- `B16` makes the links to the 16 Baumann type pages. The type we show is an estimate.
- Baumann letters: `CODE`. People take that quiz on Dr. Baumann's site, then tap their 4 letters here.
- `MODES` holds the names and text on the three cards.

## Plan my week or month

On the Miscu's Recommendations tab. It uses the quiz answers.

- `NIGHTS` sets the nights. 0 is Monday, `a` is exfoliate, `b` is retinol, `c` is another product for a goal, and any night not listed is rest. `easy` is weeks 1 and 2 for beginners, the same as Miscu's own week. `full` is 2 exfoliate, 2 retinol and 3 rest.
- `OUT` holds products that are not on Miscu's list, with the source for each one.
- `ISSUE` holds the answers for things people type in, such as razor bumps. `re` is the list of words that match.
- Rules: never two strong products on one night, retinol may follow exfoliate, then rest, and no acids or retinol for skin that reacts easily.
- The AI answer shows only when `ai.json` has your Cloudflare Worker address. Tips, products and TikTok links work without it.

## The skin check

The AI does not assume a skin tone. It asks 5 short questions first, and people can skip any of them.

- `CHECK` in `index.html` holds the questions. `SHADES` holds the 6 broad skin tones: very light, light, medium, tan, brown and deep. `MONK` holds the 10 colors of the Monk Skin Tone Scale (Ellis Monk, CC BY 4.0).
- `SKINREAL` shows real photos from Pexels. Each photo shows several skin tones, and we do not label anyone.
- For products and warnings, very light and light count as light. Medium and tan count as medium.
- The answers stay in the browser. They go to the AI with each question.
- `{s}` in a search, such as `acne {s} dermatologist`, turns into the person's words, such as `Black skin` or `fair skin`.
- When you change `skin-ai-worker.js`, paste it into Cloudflare again and press Deploy. GitHub does not update Cloudflare.

## The MVP toner

`PADS` in `index.html` holds the MEDIHEAL pad colors, what each one is for and how often to use it. `PADNOTE` holds Miscu's note. `padFor` picks a color from the quiz. Add `"mvp": true` to any product in `products.json` to give it the MVP badge.

Photos for the pads and the Korea cards come from the `photos` folder. Name the file after the product, such as `MEDIHEAL Madecassoside Blemish Pad.jpg`.

## The retinol rule

`RETRULE` in `index.html` holds the words. `RETIN` holds the product names that get the warning. It shows on product cards, the quiz routine, the calendar, picks outside the list and AI answers. Retinol can never land in a morning step.

## Live search and white cast checks

- `skin-ai-worker.js` uses the TikToks loaded on the site first. It searches TikTok only when fewer than 2 loaded videos fit. It searches the health sites in `ADVICE` when a question needs advice. The creators in the `WHO` list come first. It throws out ads, brand accounts, shops and videos that never mention the issue. It cannot see view counts, so the 10,000 view rule applies only to the feed on the site. Add a Cloudflare secret named `TAVILY_KEY` to turn it on. Never put the key in a file here.
- Each question uses 0, 1 or 2 of 1,000 free searches a month. When they run out, the AI still answers without live search.
- `AD`, `BRANDISH` and `VIDEO` in the worker file decide which videos count.
- The code counts the posts that mention a cast. The AI does not count them.
- `products.json` holds a `cast` note for sunscreens: `level` is `low`, `some`, `high` or `unclear`, with sources.
- Every third evening the TikTok robot reads 15 comments on one sunscreen or white cast video. It marks people who say they have brown or deep skin. No usernames are saved.

`"notFor": ["deep"]` on a product keeps it out of the quiz, planner and AI picks for that skin tone, and when the tone is not known.

## Big in Korea and white cast warnings

- `korea.yml` runs every Sunday. It reads the "Top in Korea" skincare list on Olive Young Global and saves the top 10 to `korea.json`. One run can spend 6 cents at most.
- Until it runs, the banner shows the 2026 Olive Young Awards winners.
- The TikTok robot skips Sunday evening, to stay inside the free $5.
- `cast.warn` in `products.json` sets the white cast warning on the photo and in the description.
- `KC` in `index.html` holds white cast test results for popular Korean sunscreens.
