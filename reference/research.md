# Dogpack standalone site: research synthesis

Prepared Dec 19, 2026 (PT) for the new `Sip-Coder/Dogpack` repo. Nothing was cloned. Files were pulled with curl and `gh api`.

## Repo status
- `https://github.com/Sip-Coder/Dogpack`: created **public**, matching `Sip-Coder/Sip-Stack` (public). Default branch `main` has two commits: the initial README, then `docs/index.html` (a placeholder that says "Dogpack / Coming soon.").
- GitHub Pages is enabled on `main` `/docs`, the same setup Sip-Stack uses. Status is **built**, and https://sip-coder.github.io/Dogpack/ returns 200 with the placeholder.
- Codex can branch from `main` and open PRs. The site should live in `docs/` so Pages serves it.

## 1. The Dog Pack Company: https://thedogpackcompany.com
- **Brand:** The Dog Pack Company. "A Gabriel St. James company · Las Vegas, Nevada". Contact: email hello@thedogpackcompany.com; phone shows "Number coming soon".
- **Concept:** the whole page is one flipping business card (3.5 × 2 in ratio). Tap or click the card, or the hint text, to flip it. The hint reads "Tap the card to flip".
  - Front: "THE DOG | [Levon's gold paw print with Gabriel's GSJ signature inside] | PACK COMPANY", with a thin gold frame and rounded corners.
  - Back: "OUR MISSION", then the mission copy (below). After the flip, 15 gold paw prints fade in one by one and walk diagonally across the back ("Levon walks across the back each time it is turned over").
  - The flip uses a 2D scaleX "turn" so it behaves the same on iPhone Safari. It respects prefers-reduced-motion and has aria-pressed / aria-label.
- **Mission copy (verbatim):**
  - "The working dog, the family dog, the pretty dog, the ugly dog, the homeless dog. Every dog needs a pack."
  - "We're here to celebrate the bond between people and dogs that nobody can explain. We want to be a part of it — with good gear, good stories, and the people who make them. At the end of the day, that's all that matters to me. I'm Gabriel St. James. Welcome to Our Pack."
- **Dogs and people:** Gabriel St. James (founder) and Levon (his dog; the paw print is Levon's).
- **Brand links under the card ("Our brands"):** I Can't Hear the Rain (icantheartherain.com), Dog Pack Tees (dogpacktees.com), and **"3 Dogs 1 Pack"** (the Claude artifact link). This is the parent "umbrella" brand for the other three.
- **Design:** dark theme. Colors are black #0b0b0a, card black #0b0b0b, gold #f3d6a7, gold2 #c9a764, soft #a8a091, line #2c2924, with a warm radial glow behind the card. Fonts are Oswald 500/600 (uppercase, wide letter-spacing) and Inter 400/500. Contact buttons are outlined in gold. Static HTML, CSS and JS with no framework.
- **Assets saved:** `assets/dpc-card-front.svg`, `assets/dpc-card-back-nopaws.svg`, `assets/dpc-favicon.svg`, `thedogpackcompany.com.html`, and renders in `renders/`. The paw-print path is inline in the HTML as `#levon-paw`.

## 2. I Can't Hear the Rain: https://www.icantheartherain.com/
- **Brand:** "I Can't Hear the Rain", tagline **"A Real Life Begins."** Meta description: "Gabriel's story, upcoming podcast, hearing-dog journey, and Dogs for Better Lives fundraiser." Social handle: @areallifebegins.
- **People and dogs:** Gabriel St. James, who is turning 62 and recently moved to Las Vegas. On May 25, 2015, on his way to the WSOP, an 18-wheeler caused a rollover crash on the New Bridge over the Mississippi in Louisiana. The crash left him with spinal and sternum fractures, a TBI, and hearing loss from the airbags. He mentions tinnitus and constant pain. He was helped by Nevada Health and Welfare, Dogs for Better Lives (he was accepted for a hearing service dog and is waiting for placement), an audiologist, Nevada Vocational Rehabilitation, and **Dustin Dove** and his hearing center (a job as a hearing aid specialist).
  - Dogs: **Levon, Jake, Sadie Ann** (also written "Sadie"). They are his past pack, and he "still says our names every night".
- **Sections:** nav has The story, Podcast, Hearing dog, Shop, Support. Page sections:
  1. Hero: "A real life begins." with the buttons "Explore the podcast" and "Support the journey".
  2. Gabriel's story: first person, with inner thoughts "I'm alone" and "I am not sure I deserve this.", then **Levon's letter** (below).
  3. Music: an Apple Music embed of "Waiting for My Real Life to Begin" by Colin Hay (song 65116322).
  4. Podcast: "Stories worth sitting with." Status "In the works".
  5. Hearing dog: "More awareness. More confidence. More life together." Link to dogsforbetterlives.org/hearing-dogs.
  6. Support: the Dogs for Better Lives official giving page, plus "Gabriel's personal fundraiser" ("Fundraiser link coming soon").
  7. Follow along: Instagram, Facebook, TikTok, YouTube and X.
  8. Merch: "Carry the story with you. Artwork, magnets, and more." Links to /shop.html.
- **Key lines:** "I'm building a home for a dog I haven't met." / "That's how he loves. He builds." / "My life didn't restart the moment I got the news. It will start the morning the door opens and I know, without looking, who's at the door." / "I've done enough looking back. From here, everything is looking forward — A Real Life Begins".
- **Levon's letter (amber italics, Levon's paw watermark with the GSJ signature behind it):** "He's waiting, and he's no good at it. He never was. He's bought the books, cut a hole in the back door, put grass where the rocks were — all of it for a dog he hasn't met. That's how he loves. He builds. Jake, Sadie, and me. We had a good run, and we all left too early, especially me. … He doesn't need fixing. He needs a reason to get up at seven. So whoever you are, coming next — he built you a home before he ever knew your name. Be good to him. He's got less left than he lets on. And don't worry — I'll be at the front door to greet you and introduce you to my dad and your new best friend. We miss you too, Dad. Love, Levon, Jake, Sadie and the rest of the pack."
- **Shop page (/shop.html):** "The Sunset Road Magnet" (featured, in development, "Coming Soon", concept preview only). Ideas in development: 01 Apparel ("Wear a reminder that a real life begins."), 02 Coffee Mugs ("Start the day with a little hope."), 03 Stickers ("Take the journey with you."). "More than merchandise. A story still unfolding."
- **Design:** warm, cinematic sunset palette. Colors are night #21191a, dark #261e1d, deep #2d2021, wine #4a2928, rust #a94e35, rose #d99d89, amber #eab96a, paper #f1e6d9, ink #f8f1e9, muted #c9b8ad. Shop page: ink #20191a, gold #d3a56e, cream #f3e8da, ivory #f6ede3. Fonts are Georgia serif for headings and Arial for body, with no web fonts. Plain static HTML.
- **Signature interaction ("Pack walks"):** beside the story, 5 seconds after load, paw prints from the three dogs appear one at a time. Levon (60 lb, ivory paws) runs in, does a loop and leaves. Sadie Ann (80 lb, grey paws) walks a heart. Jake (105 lb, amber paws) S-curves up with a "roll in the grass". Then the three together trace Gabriel's GSJ signature, in mixed-up order, and the scene repeats. It is hidden on small screens and skipped for reduced motion. The paw sizes follow each dog's weight.
- **Artwork:** the sunset road: a man and a dog walk toward the sunset on a straight road under pink, orange and purple clouds, with "I CAN'T HEAR THE RAIN / A REAL LIFE BEGINS" overlaid. There is also an embroidered-patch version, a circular sunset silhouette badge (man in cap with dog looking up at him), and an ivory embroidered "I CAN'T HEAR THE RAIN / A REAL LIFE BEGINS" logo showing man and dog from behind.

## 3. Dog Pack Tees: https://www.dogpacktees.com/
- **Brand:** "Dog Pack Tees", custom T-shirt printing. "CUSTOM T-SHIRTS · Orders of 24+ · Your artwork · Free proof before we print".
- **Hero:** "Your design, on 24+ shirts." Copy: "Send us your logo or artwork and we'll print it on quality tees for your rescue, business, team, event, reunion or club." Selling points: free proof, mix sizes S–4XL, shipped to your door. Audiences: dog rescues, businesses, teams, events, family reunions, churches and clubs.
- **How it works:** 1) Send your design. 2) Approve your proof (price and a picture within 1 business day). 3) We print and ship (about 14–15 business days after approval).
- **Shirt options:** Heavyweight Garment-Dyed (most popular, 68 colors), Soft Blend Tee (46 colors), Classic Cotton Tee ("Lots of colors"). The product photos are still placeholders ("PHOTO: …").
- **Pricing tiers:** 24–99 Good, 100–249 Better, 250+ Best. No dollar prices are listed; the exact price comes with the quote. Setup is included.
- **Our story:** "Named for the pack. Dog Pack Tees is named for my pack: Jake, Sadie Ann and Levon. Every shirt we print is made in memory of the pack. — Gabriel St. James"
- **Quote form:** posts to formsubmit.co/dogpacktees@gmail.com and accepts artwork uploads. "Pay for your order" goes to a Stripe payment link. Contact: dogpacktees@gmail.com and footer hello@thedogpackcompany.com · Las Vegas, Nevada. Socials: @dogpacktees on Instagram, TikTok, Facebook and X.
- **FAQ:** minimum 24 shirts of the same design; artwork PNG/PDF/AI/SVG; rush may be available; pay by card through Stripe; free reprint for printing errors.
- **Design:** light, friendly and craft-oriented. Cream backgrounds #FDFCF9 / #F7F4EC / #F5F1E8, deep forest green #1F4A43 / #173A34, mustard gold #E9C25B / #DDB44C / #F0C75E, terracotta accent #C4553D, text #1D2A27 / #4E5C58. Fonts are Fraunces serif for headings and Inter for body. Rounded cards (28px radius). Built as a React "DCLogic" component page.
- **Logo:** "D [gold paw] G" in cream serif over "PACK TEES" in gold spaced sans, plus a round badge mark (green circle, gold ring, gold paw). Saved in `assets/tees/`.

## 4. Claude artifact "3 Dogs 1 Pack": https://claude.ai/artifact/LmRgnjiJfuUsVRNWLPR7pU
Viewed in the box browser. The earlier curl, headless and WebFetch attempts only reached a Cloudflare check or an empty JS shell.
- **Title and tagline:** "3 Dogs 1 Pack". Tagline: "Clothing off the rack". "Featuring Budderick, Dalton Lee & Gareputo".
- **Description:** "Dog apparel and accessories for daily walks and rainy days: collars, leashes, harnesses, bandanas and coats. Part of The Dog Pack Company."
- **Dogs featured:** Budderick, Dalton Lee and Gareputo. These are different from the memorial pack (Jake, Sadie Ann and Levon).
- **Feature strip:**
  - Sized for every pack: XS–XL with a fit guide.
  - Built for walks: reflective stitching on leashes and coats.
  - Easy returns: placeholder policy, to be set by Gabriel.
  - Pack made: from the people behind Dog Pack Tees.
- **Shop the gear:** 11 sample items, filterable by All, Collars, Leashes, Harnesses, Bandanas, Apparel and Accessories. Each has a size dropdown and an interactive Add to bag / Bag counter. The page labels these as sample preview products and prices.

| # | Item | Price | Sizes | Description |
|---|------|-------|-------|-------------|
| 1 | Everyday nylon collar | $18 | XS–XL | Soft webbing, quick-release buckle, D-ring for tags. |
| 2 | Reflective collar | $22 | S–XL | Reflective thread for early and late walks. |
| 3 | Pack walk leash, 6 ft | $26 | One size | Padded handle and sturdy swivel clip. |
| 4 | Hands-free leash | $34 | One size | Wear it around your waist for runs. |
| 5 | No-pull harness | $42 | XS–XL | Front and back clips, four adjustment points. |
| 6 | Pack bandana | $14 | S–L | Cotton, slides over the collar. |
| 7 | Night sky bandana | $14 | S–L | Matches the Dog Pack Tees night print. |
| 8 | Rainy day coat | $48 | XS–XL | Waterproof shell with fleece lining. |
| 9 | Pack hoodie for dogs | $36 | XS–L | Soft fleece, easy to pull on. |
| 10 | Engraved ID tag | $16 | One size | Name and phone engraved on the back ("PACK"). |
| 11 | Travel bowl | $20 | One size | Collapsible silicone, clips to a bag. |

- **Find your dog's size** (inches; leave room for two fingers). The page notes that industry ranges will be swapped for supplier charts.

| Size | Neck | Chest | Back | Typical breeds |
|------|------|-------|------|----------------|
| XS | 8–12 | 12–16 | 8–11 | Chihuahua, Yorkie |
| S | 10–14 | 16–22 | 11–14 | Dachshund, Pug |
| M | 14–18 | 22–28 | 14–18 | Beagle, Cocker Spaniel |
| L | 18–22 | 28–34 | 18–22 | Lab, Boxer |
| XL | 22–26 | 34–40 | 22–26 | Shepherd, Great Dane |

- **Visual design:** the hero is a purple-to-magenta-to-orange diagonal gradient. The background is dark brown / near-black. Headings are warm cream serif, body text is tan/grey sans, the bag button is gold, and the illustrations are flat and geometric.
- **Assets:** no files from this artifact were downloaded. Rebuild the product illustrations as original flat geometric SVG or CSS art.

## 5. GitHub repo icantheartherain/i-cant-hear-the-rain
- Public, described as "Gabriel's Website". Default branch main, deployed on Vercel (i-cant-hear-the-rain.vercel.app). 20 commits from Nov 21 to Dec 9, 2026. The repo `index.html` and `shop.html` are **byte-identical** to the live icantheartherain.com.
- Files: README.md, index.html, shop.html, vercel.json (/shop redirect), sitemap.xml, robots.txt, favicon.ico, favicon-v22.ico, apple-touch-icon.png, and assets/:
  - `i-cant-hear-the-rain-sunset.jpg` (1536×655): sunset road hero art
  - `embroidered-sunset-preview.jpg` (1400×597): embroidered sunset road
  - `Ivory embroidered man and dog logo.png` (1254×1254): ivory embroidered logo, man and dog from behind
  - `gabriel-dog-sunset-favicon-v22.png` (512×512): circular sunset silhouette badge
  - `merch-reference-1389ca90.jpg` (623×268): sunset art on a black background, merch reference
  - `merch-reference-32cd4576.png` (512×512): circular sunset badge merch reference
  - `paw-print.svg` and `paw-print-preview.png` (700×800): Levon's paw print
- **Reusable:** all of the story, letter, shop and support copy; the sunset artwork set; Levon's paw and GSJ signature; the pack-walk animation code; the palette. All saved under `/workspace/dogpack-research/repo/` and `/workspace/dogpack-research/assets/`.

## Cohesive brand direction (draft for the build)
- **Umbrella:** The Dog Pack Company (Gabriel St. James, Las Vegas). Promise: "Every dog needs a pack." The three sub-brands are I Can't Hear the Rain (story, podcast, hearing dog, support), Dog Pack Tees (custom shirts, 24+), and 3 Dogs 1 Pack (off-the-rack dog apparel and accessories: collars, leashes, harnesses, bandanas, coats; "Clothing off the rack").
- **Shared thread:** the pack is Jake, Sadie Ann and Levon, remembered "in memory of the pack". Levon's paw and Gabriel's GSJ signature are the recurring marks, and paw-print "walks" are the recurring motion.
- **Suggested structure:** a home page with the flipping business card hero or mission; "Our Pack" (Gabriel and the three dogs); the brands as three sections or pages (Story/ICHTR with Levon's letter, music and support; Tees with how it works, shirts, pricing and quote; 3 Dogs 1 Pack); a Shop/keepsakes teaser; and contact. Keep each sub-brand's palette as an accent: black and gold for DPC, sunset amber and wine for ICHTR, forest green and mustard for Tees.
- **Caution:** the story covers Gabriel's crash, hearing loss and hardship. Keep that copy verbatim and respectful, and don't invent fundraiser or podcast links that are marked "coming soon".

## Gaps
- The Claude artifact "3 Dogs 1 Pack" has now been viewed in the box browser, and its findings are in section 4. No image assets from it were saved.
- 3 Dogs 1 Pack products and prices are sample previews. Its returns policy is a placeholder, and its size chart uses industry ranges until supplier charts arrive.
- 3 Dogs 1 Pack features Budderick, Dalton Lee and Gareputo, while the other brands remember Jake, Sadie Ann and Levon. How the two groups relate is not stated.
- Dog Pack Tees has no real product photos and no dollar prices.
- The Dog Pack Company phone number, the ICHTR fundraiser link and the podcast links are all "coming soon".
