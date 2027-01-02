# Petal Globe

A one-page website with one question in it. She opens it once, on her phone, from a link.

Everything personal lives in `details.json` and `media/`. Git ignores both, so your letter and photos never reach GitHub. Keep your own backup of them. The rest is code.

## Start

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints. The page reloads and keeps your place whenever you save `details.json` or change something in `media/`.

Anything you haven’t filled in yet is shown with a stand-in marked “sample”. The note in the top left lists what is left, tells you the answer to type, and has “Start over”.

## Try it

**On your computer**

1. Open `http://localhost:5173`. Make the window narrow, or press F12 and choose the phone view.
2. Click the envelope, then type the answer shown in the note in the top left.
3. Swipe or click through the four cards, press “Go on” and scroll down to the globe.
4. Shake it four times: drag it sideways with the mouse, or press the space bar.
5. Press No a few times and see what it does. Then press Yes.
6. “Start over” in the note brings the envelope back.

**On your phone, before it’s online**

1. Connect the phone to the same wifi as the computer.
2. Open the second address that `npm run dev` prints. It starts with `https://` and ends in `:5174`.
3. The phone warns you, because your computer made the certificate itself. On an iPhone choose **Show Details**, then **visit this website**. On Android choose **Advanced**, then **Proceed**.
4. Go through the page with the sound on. On an iPhone, turn off silent mode if you hear nothing.
5. At the globe, shake the phone back and forth for about a second. An iPhone first needs a tap on **Shake it with my phone**, then **Allow**.

If the phone can’t open the address, allow Node.js in your computer’s firewall. Guest wifi often keeps devices apart; use your home wifi or a hotspot. Shaking only works over `https`, because phones don’t report movement to other pages.

If an iPhone says it won’t allow shaking, you or Safari refused it earlier. Close the tab, quit Safari and open the page again.

**The real thing, online**

See “Build and put it online” below. Open your link with `?test` at the end, and try it on your own phone before you send it.

## Fill in `details.json`

If the file isn’t there yet, the first `npm run dev` makes a blank one.

| Field | What goes there |
| --- | --- |
| `her`, `him` | First names, as she should read them. |
| `lock.question`, `lock.answers` | The question and every answer you accept. Case, accents, spaces, punctuation and words like “the”, “our” or “café” don’t matter, so “Café Lumière” also accepts “lumiere”. Add other names she might use as extra answers. Write `"answers": "any"` for a question without one right answer, like “What’s one thing you like about me?”. Then whatever she types opens the envelope, see “What is private”. |
| `lock.hint` | Optional. Shown after her second wrong try. Anyone can read it in the page’s source, so don’t give the answer away. |
| `letter` | One text per card. Four short ones work best. |
| `days` | Optional. Leave it as `[]` and the letter leads straight to the globe. Otherwise 3 to 5 photos, each like `{ "photo": "1.jpg", "date": "2026-03-14", "caption": "…" }`. `photo` is a file in `media/`, `date` is written `2026-03-14`, `caption` is yours. They are put in date order for you. Day 1 is the first photo’s date. |
| `days[].line` | Optional. A lyric or a sentence you type yourself. |
| `days[].clip` | Optional. A sound from `media/`, starting `from` that second, for up to 15 `seconds`. Delete the whole `clip` part if you don’t want one. |
| `question` | The question under the globe. |
| `ticket` | The date you’re inviting her to. `date` is written `2027-01-09`, `time` is written `19:30`. |
| `ping` | The link that tells you she opened it. See below. May stay empty. |
| `whatsapp` | Optional. Your full number with country code. Adds a “Tell you on WhatsApp” button to the ticket. |
| `look` | Skin and clothes colours, `hair` (her: `braid`, `open`, `short`; him: `short`, `curly`), `beard`, `glasses`. |

Photos can be JPG, PNG, WebP or HEIC from an iPhone. They are made smaller, and their location and camera details are removed. Clips should be `.mp3`; other kinds work if `ffmpeg` is installed.

Add `media/music.mp3` to use your own music. Otherwise an original piano loop made for this page plays.

## Know when she opens it

The page can send you “{her} just opened it.” and “{her} said yes!”. It needs a webhook link in `ping`. Pick one.

**Email, with Zapier**

1. In [Zapier](https://zapier.com), create a Zap with the trigger **Webhooks by Zapier**, event **Catch Hook**. Zapier may ask for a paid plan or a trial for this trigger.
2. Copy the link it gives you, which starts with `https://hooks.zapier.com/`, into `ping`.
3. Build the page, put it online, and open it once with `?test` at the end, so Zapier has something to find.
4. Add the action **Email by Zapier** or **Gmail**, send it to yourself, and use the field `message` as the subject.
5. Turn the Zap on.

**Discord**

1. Make a server only you are in, with one channel.
2. Open the channel’s settings, then **Integrations**, **Webhooks**, **New Webhook**, **Copy Webhook URL**. Put that link in `ping`.
3. Turn on notifications for all messages in that channel on your phone.

Don’t use ntfy.sh. It refuses posts from web pages on other sites, and the build will say so.

Open your link with `?test` at the end to try everything. Your messages then start with “Test: ”, and that visit is remembered separately from the real one. The link is readable in the page’s source, so make a fresh one for this and delete it afterwards.

## Build and put it online

```bash
npm run build
```

This writes one file, `dist/index.html`, with everything inside. If something is missing, it names the field and stops.

Put the `dist` folder online at any host that gives you an **https** link. Without https the letter can’t be unlocked.

- **Netlify:** drag the `dist` folder onto [app.netlify.com/drop](https://app.netlify.com/drop) and sign in to keep it. You can rename the site so the link looks nice.
- **Cloudflare Pages:** in the dashboard, create a Pages project by direct upload and drop in the `dist` folder.

Then, before you send it:

1. Open the link with `?test` on your own phone and go all the way through, with sound.
2. Check that both messages reached you.
3. Send her the link **without** `?test`.

## What is private

The letter, photos, clips, captions, the ticket and the question are encrypted, and only a right answer opens them. Names, the question on the envelope, the hint, the ping link and the music are readable in the source. Search engines are asked to stay away.

Someone who has the link could still try to guess the answer as often as they like. Pick one that only she would know.

With `"answers": "any"` the lock is only for show: the key travels inside the page, so anyone who has the link can open the letter and the ticket.

`details.json` and `media/` are **not** encrypted, which is why git ignores them. Don’t add them to a public repository. Making the repository private as well keeps the surprise.

## When she comes back

Her phone remembers that the letter is unlocked and what she answered. After a yes, the first page offers “Straight to your ticket”. If you build again, she has to answer once more. To start over on your own phone, clear the site’s data, or keep using `?test` in a private window.

## Other commands

| Command | What it does |
| --- | --- |
| `npm test` | Goes through the built page at four screen sizes with made-up details, then checks privacy, pings, slow connections, the keyboard and the fallbacks. Takes a few minutes and saves a picture of every step in `test/out/shots`. `npm test -- quick` takes about a minute. |
| `npm run stills` | Redraws the still pictures for phones without 3D. Run it after changing `look`. |
| `npm run art` | Redraws the seal, blossoms, bud and petals from the 3D models. |
| `npm run music` | Writes the built-in piano loop again. |

`npm test`, `npm run stills` and `npm run art` need Playwright with Chromium, which isn’t installed by default:

```bash
npm install -D playwright
npx playwright install chromium
```
