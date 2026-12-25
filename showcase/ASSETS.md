# Showcase assets

## Dubliners · November 30, 2026

The jacket’s fifteen windows and blue-and-copper color scheme are original CSS artwork. The share card `assets/social-dubliners.jpg` uses that jacket and the catalog’s existing typefaces.

## Goblin Market · November 27, 2026

The library jacket and 1200 × 630 share card use the reader’s approved crop of Dante Gabriel Rossetti’s 1862 frontispiece, with blue and gold lettering drawn from the reader cover. The original plate reproduction and contributors are credited in the [edition’s source and rights record](../examples/goblin-market/docs/SOURCE-RIGHTS.md). The share card uses Georgia rasterized into the image. It contains no reading records or book passages.

## Edition social cards · 25 October 2026

The 23 `assets/social-<edition>.jpg` cards and `assets/social-library.jpg` are 1200 × 630 JPEG renderings of the existing public library covers. Each edition keeps its cover artwork and lettering; the surrounding title, author and feature come from the reviewed public `library/entries.json`. The library card shows Austen, Alice, Pictures after dark and Caesar and the emperors. No book passages, annotations, reading positions or private preparation appear.

These are derivative layouts of the cover compositions in `library/covers.mjs` and `library/style.css`. Their historical artwork, generated illustration and original vector credits remain as documented below and in each edition's linked source and rights record. The layouts add no rights claim over those sources. The surrounding type uses the locally licensed IM Fell English, Piazzolla and Martian Mono fonts; all font notices remain available in `assets/` and the edition's source view.

`social-images.mjs` prepares self-contained HTML candidates from a reviewed combined build. Browser captures were reviewed individually and together before their exact bytes were pinned in `social-previews.json` and `publication.json`. Changing a title, author or feature requires reviewing its card again. The build verifies coverage and image hashes, then serves the same edition image at its reader and library item URLs with separate canonical addresses. Candidate HTML, browser captures and review receipts remain local and ignored.

The October 26 additions use three reviewed cover compositions: Antigone pairs its title with the complete Metropolitan Museum lekythos photograph (object 255949, CC0); A Doll’s House uses original rules and act numbers; The Book of Tea uses an original vector cup and Source Serif 4. The complete image and font credits are in the linked [Antigone](../examples/antigone/docs/SOURCE-RIGHTS.md), [Ibsen](../examples/a-dolls-house/docs/SOURCE-RIGHTS.md) and [Tea](../examples/book-of-tea/docs/SOURCE-RIGHTS.md) records. The three new social cards contain these covers and catalogue copy, with no source passages. Their 1200 × 630 JPEG bytes are pinned individually.

The catalogue first published at `read.lookatseel.com` followed the visual language of [Lukas Seel’s personal website](https://lookatseel.com/), at his explicit request on 16 October 2026. That first release borrowed the warm paper palette, Fraunces typography and the existing book object. That first release did not copy personal-reader material or presentation captures.

## Personal cover opening · 17 October 2026

At the owner’s explicit request, `personal/` now uses the accepted short cover-to-reader opening, adapted to the tan palette and Fraunces typography of lookatseel.com. The three covers are original HTML/CSS compositions. Alice reuses the reviewed Rackham rabbit; Walden reuses the reviewed pond survey. Canetti’s typographic cover uses an original simple open-circle motif derived from the existing reader’s identity, not a publisher’s cover scan. The Canetti title/author identify the illustrated book; no book text is copied and no reader destination is exposed.

The current reveal uses native HTML for Alice and Walden, rather than screenshot text. Alice reproduces the exact first two paragraphs of `chapter-01` (`chapter-01-b003` and `chapter-01-b004`) in the reviewed Rackham edition; the final question in the first paragraph is highlighted. Walden newly typesets the thirteen house-account entries and $28.12½ total from “Economy”, with shortened row labels and the following paragraph’s exclusion of labour, timber, stones and sand. These are illustrative views, not functioning reader controls. No edition source changes.

The illustrated “Read it. Explore it.” page reuses the same `assets/alice-rabbit.png` pixels and quotes `chapter-01-b006` exactly, with an inline highlight. It adds no new asset or edition permission. The phone frames and opening transition are CSS; no device artwork is imported.

- `assets/personal-canetti-map.png`: 748 × 940 lossless map-only capture from the owner’s local reference concept, selected on 17 October 2026. It shows six numbered stops and suggested detours in today’s Marrakech, not a reconstruction of Canetti’s exact itinerary. No literary prose, notes, reading records or device location appears. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under ODbL; visible attribution is preserved, with a clickable attribution in the colophon. Display-only permission does not authorize a link to the private reader or any other Canetti material.

The following three older 450 × 700 captures are retained for history review but are no longer included in the deployed page or build:

- `assets/personal-alice-reader.jpg`: 450 × 700 screenshot of the maintained public Alice reader, open at Chapter I with no saved notes or personal reading data. Captured from the reviewed local app during the accepted prototype. The exact [edition and contributor evidence](../examples/alice-in-wonderland/docs/SOURCE-AND-RIGHTS.md) applies. This is one of the four specifically authorized public examples.
- `assets/personal-canetti-map.jpg`: 450 × 700 screenshot of the existing Canetti walking tour, with its map expanded. Captured 17 October 2026. The owner originally selected this map view; the current instruction removes the reader destination. Only the map, map controls and route legend appear: no literary prose, private notes, reading records or device location. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under ODbL. The screenshot preserves the visible attribution; a clickable attribution is also in the page’s credits. The suggested present-day route is editorial, not a reconstruction of Canetti’s exact itinerary. This single approved presentation image does not authorize copying the Canetti application, book, EPUB or map database into this kit.
- `assets/personal-walden-reader.jpg`: 450 × 700 screenshot of the current public [Walden companion](https://newreading.app/walden/#companion), captured 17 October 2026 without annotations or personal records. It shows “Keeping account”, a sourced editorial companion. [Edition and contributor evidence](../examples/walden/docs/SOURCE-RIGHTS.md).
- `assets/personal-opening-share.jpg`: 1200 × 630 screenshot of the new opening’s HTML/CSS cover composition, rendered with the same locally licensed Fraunces fonts and the three covers above, with Canetti left, Alice center and Walden right. No reader text or map data appears in this social preview.
- `assets/personal-share.jpg`: retained historical four-book preview from `2bebaf0`; superseded by `personal-opening-share.jpg`. Its exact pin and source credits remain for reachable-history review.

- `assets/book.webp`: the existing [book graphic](https://lookatseel.com/_astro/book.CGxSQOGY_Zcbmoi.webp), downloaded unchanged from the public personal site. Lukas specifically authorized its use here. This branded artwork is not represented as public domain or licensed under the kit’s MIT code license; replace it in an independently branded fork unless you have permission to reuse it.
- `assets/fraunces-normal.woff2` and `assets/fraunces-italic.woff2`: unchanged Latin variable font subsets served by that site ([normal](https://lookatseel.com/_astro/fraunces-latin-wght-normal.ukD16Tqj.woff2), [italic](https://lookatseel.com/_astro/fraunces-latin-wght-italic.Py8at3oI.woff2)). Copyright 2018 The Fraunces Project Authors. Licensed under SIL Open Font License 1.1; the complete [license](assets/OFL.txt), from [the upstream project](https://github.com/undercasetype/Fraunces/blob/master/OFL.txt), accompanies the files and the website build.
- `favicon.svg`: original vector artwork for this showcase, under the kit’s MIT license.

## New reading identity · 17 October 2026

The user selected Open Shelf for `newreading.app`, then asked for a more distinctive typeface, an intriguing book-led entrance and a faster start. The new identity uses Bricolage Grotesque with the same four reviewed catalogue images. No literary text or edition image is altered.

- `assets/bricolage-grotesque.woff2`: the unchanged variable webfont from [Bricolage Grotesque](https://github.com/ateliertriay/bricolage/tree/84745e5b96261ae5f8c6c856e262fe78d1d6efdd), pinned revision `84745e5b96261ae5f8c6c856e262fe78d1d6efdd`, path `fonts/webfonts/BricolageGrotesque[opsz,wdth,wght].woff2`. Its SHA-256 is `b51a8ebd169637e47cb7db430431ab3e122d2f09b03ee2a03ea06f4cb46f1a8e`. The complete upstream SIL Open Font License 1.1 accompanies the file as [OFL-Bricolage.txt](assets/OFL-Bricolage.txt). Downloaded without modification; no remote font request is made by the site.
- The book favicon is original vector artwork in the new palette, under the kit’s MIT license.
- The updated social-preview composition uses only these reviewed images and the local licensed Bricolage font. Earlier image hashes and provenance remain available for history review.

## Current catalogue artwork · 17 October 2026

The four catalogue entrances use three unchanged edition images and one newly generated editorial illustration. They are artwork-led links to the readers, not screenshots or claims about the applications' exact appearance. Images were visually inspected at phone, tablet and desktop sizes. The software and editions themselves are unchanged.

- `assets/austen-cover.jpg`: exact bytes of [`austen-cover.jpg`](../examples/pride-and-prejudice/edition/austen-cover.jpg), the reviewed 1500 × 2114 gold-and-black peacock binding. Displayed complete on a dark field. [Source and contributor evidence](../examples/pride-and-prejudice/docs/SOURCE-RIGHTS.md).
- `assets/alice-rabbit.png`: the exact decoded `p0003-rabbithole-png` payload in the reviewed [Alice edition](../examples/alice-in-wonderland/edition/library.json), 600 × 825. The catalogue's CSS crop brings the rabbit forward; the file is unedited and the complete illustration remains in the reader. [Source and contributor evidence](../examples/alice-in-wonderland/docs/SOURCE-AND-RIGHTS.md).
- `assets/walden-survey.jpg`: exact bytes of the 731 × 412 [`walden-pond-map.jpg`](../examples/walden/edition/walden-pond-map.jpg), displayed complete. [Source and contributor evidence](../examples/walden/docs/SOURCE-RIGHTS.md).
- `assets/two-halls-portraits.webp`: a contemporary AI-generated editorial illustration of Hegel and Schopenhauer, made with the built-in image-generation tool on 17 October 2026 for this catalogue. No source image, book passage or private reader material was supplied. The 1536 × 1024 generated PNG was resized and encoded as a 1280 × 853 WebP; no compositional retouching was applied. The print treatment and shared book are invented staging, not evidence of a meeting, historical engraving or lecture-room reconstruction. This project places no additional restriction on reuse of this generated asset and makes no claim of exclusive rights. It is separate from the historical artwork and protected literary editions.
- `assets/read-share.jpg`: 1200 × 630 social preview rendered by [share-image.mjs](share-image.mjs) from the four catalogue assets and local Fraunces font. The typography is live HTML during rendering. This derivative layout retains the source-image notices above; the MIT code license does not relicense the historical art or font. Open Graph and large-image card metadata point directly to this locally hosted file. The older generic book preview remains credited but is no longer the social image.

The Two Halls illustration fills its catalogue frame at each breakpoint; the responsive crop and social layout keep both faces visible. The earlier contained layout left bands around the image. Its replacement changes CSS presentation and the rendered social JPEG, not the source illustration. The earlier social JPEG hash remains reviewed for reachable history.

The three historical image files retain their original bytes. CSS blending/cropping is confined to this catalogue presentation and does not modify source books. The linked edition rights, source terms and jurisdiction limits still apply; the kit's MIT code license does not relicense historical artwork. No private reader, promotional-video or user-library material is included.

<details>
<summary>Two Halls generation prompt</summary>

```text
Use case: illustration-story
Asset type: original editorial artwork for the "Two lecture halls" entrance on a literary reader catalogue. Wide landscape, approximately 3:2.
Primary request: an arresting, beautifully composed portrait confrontation between Georg Wilhelm Friedrich Hegel and Arthur Schopenhauer. Make it feel like a carefully commissioned wood engraving printed with two spot inks on warm ivory paper, sophisticated and slightly witty.
Subject: Hegel at left, Schopenhauer at right, facing one another in clear three-quarter profile. Recognizable historical likenesses: Hegel's long thoughtful face, high forehead, receding grey hair swept around the sides, clean-shaven and a high cravat; Schopenhauer's angular face, prominent brow and extraordinary outward white hair wings, clean-shaven and a dark coat. Each portrait is substantial, head and shoulders, beautifully delineated with exact directional hatching and strong silhouette. The two profiles create a generous pale central gap like a narrow aisle. One small open book, elegantly drawn, bridges the lower foreground. No invented buildings or factual diagram.
Composition: bold large portraits fill the image yet have comfortable breathing room around hair; Hegel anchored to the left edge and Schopenhauer to the right, both faces fully visible. A unified physical print composition, not two rectangular panels. Avoid strict mirror symmetry; make Schopenhauer slightly closer. Calm flat ivory background, rich sharp dark ink, restrained muted Prussian-blue ink behind and through Hegel's coat and restrained burnt-sienna ink through Schopenhauer's coat. Very subtle physical ink texture, no dirty antiquing. Central negative space.
Mood: intellectual rivalry, poised and dryly humorous, not grotesque caricature.
Constraints: no text, names, letters, numbers, labels, UI, frames, badges, logos, watermark, modern objects, cartoon expressions, photorealistic gloss, gradients, decorative sparks. Strong legibility at a 360px-wide catalogue thumbnail. This is an original contemporary illustration, not a reproduction of a particular historical engraving.
```

</details>

## Retired screenshot previews · release 5a55295

Four JPEGs show the actual public reader entrances, captured in fresh browser profiles with no annotations or reading positions. `capture.mjs` waits for each edition's loaded content, images and fonts before capturing. The 4:5 crops start at the main content and omit browser chrome. Austen, Alice and Walden are 960 × 1200 pixels; Two Halls is 1200 × 1500 to include both entrances. Captures were visually reviewed before copying into `assets/`; intermediate captures and receipts remain ignored. The source reader code and editions are unchanged from kit `7fb6849`.

- `assets/austen-preview.jpg`: [Austen](https://austen.lookatseel.com/), with Hugh Thomson's 1894 peacock ornament. [Edition and contributor evidence](../examples/pride-and-prejudice/docs/SOURCE-RIGHTS.md).
- `assets/alice-preview.jpg`: [Alice](https://alice.lookatseel.com/), with Arthur Rackham's rabbit-hole illustration. [Edition and contributor evidence](../examples/alice-in-wonderland/docs/SOURCE-AND-RIGHTS.md).
- `assets/walden-preview.jpg`: [Walden](https://walden.lookatseel.com/), with the source pond survey. [Edition and contributor evidence](../examples/walden/docs/SOURCE-RIGHTS.md).
- `assets/two-halls-preview.jpg`: [Two Halls](https://two-halls.lookatseel.com/), showing the original interface composition and source titles. [Edition and contributor evidence](../examples/schopenhauer-hegel/docs/SOURCE-RIGHTS.md).

These are previews of the specifically authorized public examples, not personal-library or promotional-video captures. The linked edition rights, source terms and jurisdiction limits still apply; the kit's MIT code license does not relicense source artwork. Each preview links directly to its complete reader and source notices.

These four screenshot files were retired after the independent design review; they are no longer build or upload inputs. Their exact hashes remain in both the historical-path review and the asset pins so earlier reachable Git history can still be inspected without rewriting it.

`publication.json.reviewedSiteAssets` records each current and historical binary by exact path and content hash. No asset directory receives a blanket scanner exemption. These assets and the showcase are excluded from `starterFiles` and the stock reader build. All images and fonts are served locally; opening the catalogue makes no request to the personal site, sample readers or a font provider.

## New reading redesign · 17 October 2026

The owner selected a new identity for `newreading.app`: IM Fell English for the logo and headlines, Reenie Beanie for the reader's handwritten notes, Martian Mono for labels and Piazzolla for body text. Exploration panels reuse the reviewed Rabbit plate and the approved map-only Canetti screenshot above; the word grid and Walden account are live HTML from the verified editions (“pride” 47 times across chapters 1–61; Thoreau’s house account as printed in *Economy*). The 30 book covers are original HTML/CSS compositions with no publisher artwork.

- `assets/im-fell-normal.woff2`, `assets/im-fell-italic.woff2`: unchanged Latin subsets of [IM Fell English](https://github.com/google/fonts/tree/main/ofl/imfellenglish) by Igino Marini, downloaded from Google Fonts. [SIL OFL 1.1](assets/OFL-IMFell.txt).
- `assets/reenie-beanie.woff2`: unchanged Latin subset of [Reenie Beanie](https://github.com/google/fonts/tree/main/ofl/reeniebeanie) by James Grieshaber. [SIL OFL 1.1](assets/OFL-ReenieBeanie.txt).
- `assets/martian-mono-normal.woff2`: unchanged Latin variable subset of [Martian Mono](https://github.com/evilmartians/mono). [SIL OFL 1.1](assets/OFL-MartianMono.txt).
- `assets/piazzolla-normal.woff2`, `assets/piazzolla-italic.woff2`: unchanged Latin variable subsets of [Piazzolla](https://github.com/huertatipografica/piazzolla). [SIL OFL 1.1](assets/OFL-Piazzolla.txt).
- `assets/reader-keep.jpg`: 450 × 978 screenshot of the public [Pride and Prejudice example](../examples/pride-and-prejudice/docs/SOURCE-RIGHTS.md) opened at Chapter 1, keeping the novel’s first sentence. The note text is illustrative; no personal reading records appear.
- `assets/play-homeward.jpg`: 780 × 1180 screenshot of the opening screen of [Homeward](../examples/odyssey/docs/GAME.md), the Odyssey example’s original game. Its ship, sea, crew, rocks and lettering are the game’s own canvas/SVG drawings and copy under the example’s MIT license; no book text or personal records appear.
- `assets/favicon-32.png`, `assets/apple-touch-icon.png`: original artwork (an IM Fell “r” under a red caret), under the kit’s MIT license.

No font is requested remotely; all files are served from this site.

## Monday launch preview · 18 October 2026

The current `assets/read-share.jpg` is a 1200 × 630 HTML-rendered composition made by `share-image.mjs`: “Make any book your own.” and “Read it. Explore it.” beside Austen’s peacock binding, Rackham’s White Rabbit and Thoreau’s pond survey. It uses the existing exact image files, IM Fell English roman/italic and Martian Mono licensed above. The full images remain unchanged; CSS positions them on paper during rendering. No personal notes, reader captures or additional book material enter this asset. The full-size candidate was visually inspected. Previous social-image hashes remain pinned for reachable-history review.

## Community library bookshelf · 18 October 2026

The library reuses the exact existing Austen binding, Rackham rabbit, Walden survey and contemporary Two Halls portraits, with their unchanged font and image pins. `library/covers.mjs` contains original HTML/CSS/SVG compositions for the six catalogue objects: the Odyssey’s sea and boat and Dracula’s castle are contemporary original vectors; Alice, Walden and Two Halls combine bibliographic type with the four existing reviewed artworks. The historical Austen binding is contained at its original aspect ratio. These are catalogue covers, not historical source-cover facsimiles or new literary editions. The original cover code is under the kit’s MIT license; it does not relicense historical artwork, books or fonts. No new binary artwork, remote asset, personal-site preview or private reader material is added. Full edition attribution remains in the reader and its source review; the library links those records and the four existing OFL notices.

## Five meetings of writers · 18 October 2026

The library composes five new covers around original vectors from their reviewed readers: At Table’s place setting (`examples/at-table/site/table.svg`), The Inward Life’s aperture (`examples/inward-life/site/collection-art.svg`), What Can Music Say?’s two departing line systems (`examples/music-and-feeling/site/cover.svg`), Learning to See’s outline and filled branch (`examples/learning-to-see/site/cover.svg`), and Beside the Bed’s window and empty chair (`examples/beside-the-bed/site/cover.svg`). These are contemporary compositions made with the coding assistant for these collections, under MIT. They are not historical book covers, music notation, documentary interiors or depictions of the authors meeting. No book passage, private reader image or external image service was used to create them.

The catalogue loads those exact mounted SVG files and adds live typography. Historical illustrations and facsimile leaves inside the readers retain their separate edition-specific notices and exact inventories. Cover reuse does not add permission for the underlying texts or historical pictures. See each collection’s source-rights receipt.

The five collection covers share their readers’ self-hosted fonts: [Newsreader](../examples/at-table/docs/FONTS.md), [Literata](../examples/inward-life/docs/FONTS.md), [Gentium Plus](../examples/music-and-feeling/docs/FONTS.md), [Alegreya](../examples/learning-to-see/docs/FONTS.md) and [Bitter](../examples/beside-the-bed/docs/FONTS.md). The coordinator chose these families under the owner’s brief for topic-fitting, legible, distinct editions. Exact font hashes, upstream revision, original metadata and full SIL OFL notices are recorded with each reader and in `publication.json.reviewedFontFiles`. The catalogue requests the mounted reader files rather than making another copy or using a remote font service. Full upright and real italic faces remain intact; Gentium also supplies real bold and bold italic in the reader. The WOFF2 conversion changes compression representation, not glyph designs, character coverage, names or license records; exact structural verification and browser legibility are separate evidence.

## Three reader jackets · 21 October 2026

The Alps jacket uses `/mountains/cover-plate.jpg`, the unchanged JPEG embedded as plate 53 in the reviewed 1904 illustrated edition: A. D. McCormick’s Kranzberg—Rotthalhorn—and Jungfrau: Sunset. War and Peace uses `/war-and-peace/plate-portrait.webp`, the reviewed reproduction of Ilya Repin’s portrait in the 1893 album. These assets are pinned with the reader editions and credited in their SOURCE-RIGHTS documents; they are not new showcase asset exceptions. The Nietzsche jacket reuses the reader’s original ochre circle and fine-line vector composition. The three titles and typography follow their reader entrances. The source paintings and portrait are not generated images.

## Four themed jackets · October 24, 2026

Ballads uses three original strokes; Shakespeare uses an original stage frame and crown; Rome uses an original inscription frame. Their vector compositions and lettering are new MIT artwork. Pictures after dark uses the exact 300×216 Hugo *Burg en ruines* reproduction already reviewed in its folio, within its native resolution. Paris Musées / Maisons de Victor Hugo, inv. 46, 1857; CC0. No new historical image or literary text is introduced by these covers. See [the folio source record](../examples/pictures-after-dark/docs/SOURCE-RIGHTS.md).

## How writers write — November 2, 2026

The library cover uses original bold system-sans lettering, a pale background and a red vector underline. `assets/social-writers.jpg` is a reviewed 1200×630 rendering of that cover and public catalog metadata, using this site's existing licensed fonts. It contains no author portrait, source-work image, source passage or reading record. Its exact bytes are pinned in social-previews.json and publication.json.

## The Awakening · November 4, 2026

The pale green jacket and curved lines are original code-drawn artwork matching the reader’s entrance. `assets/social-awakening.jpg` is the reviewed 1200 × 630 rendering of that jacket and the catalog title, author and feature, using the site’s existing licensed fonts. It contains no novel text, historical image or private reading data. The selected Sherwood page is credited separately in `examples/the-awakening/docs/SOURCE-RIGHTS.md`.

## The Little Clay Cart

`assets/social-clay-cart.jpg` is an original 1200 × 630 composition with a wheel motif and licensed IM Fell typeface. It contains no book excerpt or private material. The source artwork and article licenses are documented in `examples/little-clay-cart/docs/SOURCE-RIGHTS.md`. SHA-256 `466f1d9a209986ea6c24b9854beb674330a1d65d98c7835e1c17d4c72c29dd75`.

## Beowulf — November 9, 2026

The dark blue jacket uses Geni’s photograph of the reconstructed Sutton Hoo helmet, [source](https://commons.wikimedia.org/wiki/File:Sutton_Hoo_helmet_2016.JPG), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), resized and cropped into an original jacket composition. It depicts the companion’s historical object, not a known helmet owned by Beowulf. The cover adaptation and `assets/social-beowulf.jpg` are offered under CC BY-SA 4.0; existing typeface licenses remain separate. The 1200 × 630 card was visually reviewed and contains no book quotation or private records. SHA-256 `f9e8e034a794d059a4ffb2a4856f573fc671a5cbbe95fca06026785c99d5771d`. The other companion photographs and noncommercial platter restriction are documented in `examples/beowulf/docs/SOURCE-RIGHTS.md`; they are not site-wide stock artwork.

## Montaigne — November 11, 2026

`assets/montaigne-1551.jpg` is derived from the John Carter Brown Library's scan of the 1551 Rouen royal-entry book, [Internet Archive item and catalog record](https://archive.org/details/cestladeductiond00unkn), leaves K2 verso and K3 recto (PDF pages 90 and 91). The institution identifies these leaves as the *Figure des Brisilians* woodcut. The two scanned pages were joined, cropped and resized; the central gap is present in the scan. The direct-route page makes additional detail crops. Courtesy of the John Carter Brown Library; its [digital collection permissions](https://jcblibrary.org/permissions/) apply [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), including to its Internet Archive materials. No endorsement is implied. The scan PDF SHA-256 is `7fad7701718cdd8cbea7de2c3fea2f5e5bc291d51ec450ec5030992b38603b8f`; the exact derived image SHA-256 is `034ff61f4a32e28a5d46990373a3276e60164db7a2ac318875ee8cf993172eee`. The image appears in the standalone Montaigne study.

## Dickinson — November 13, 2026

The cream jacket and social preview use original typography, with the reader’s red period and the 1890 edition label. No historical image was reproduced.

`assets/social-bartleby.jpg` is an original 1200 × 630 typographic rendering of the Bartleby cover, using Georgia and the edition’s cream ledger rules. It contains no scanned artwork. The [source record](../examples/bartleby/docs/SOURCE-RIGHTS.md) identifies the edition.

`assets/social-yellow-wall-paper.jpg` combines the catalogue title with Jo. H. Hatfield’s 1892 engraving, sourced from the U.S. National Library of Medicine. [Source and reuse](../examples/the-yellow-wall-paper/docs/SOURCE-RIGHTS.md)

The Open Boat share image (`assets/social-open-boat.jpg`) uses the original sea-level illustration made for this edition, with a new title and author lockup. See [sources and reuse](../examples/the-open-boat/docs/SOURCE-RIGHTS.md).

The Woolf share image renders the edition’s original navy window jacket at 1200 × 630. It contains no scan, literary passage or personal reading data.

**Flatland.** The library jacket is an original warm-paper composition with a diamond, a sight line and an observer’s dot. `assets/social-flatland.jpg` is the 1200 × 630 JPEG of that jacket and its catalog details. The geometric artwork is separate from the historical figures in the reader. [Source and rights](../examples/flatland/docs/SOURCE-RIGHTS.md)

`assets/social-ancient-mariner.jpg` uses the New Reading jacket and the Mariner reader’s original bird-and-horizon emblem. [Artwork and source credits](../examples/ancient-mariner/docs/SOURCE-RIGHTS.md).

`assets/social-darwin-wallace.jpg` uses the Darwin–Wallace reader’s original branching emblem and jacket typography. [Artwork and source credits](../examples/darwin-wallace/docs/SOURCE-RIGHTS.md).

`assets/social-sor-juana.jpg` uses original jacket lettering and an emblem of two overlapping letters. [Artwork and source credits](../examples/sor-juana/docs/SOURCE-RIGHTS.md).

`assets/social-african-farm.jpg` uses the edition’s original moonlit Karoo drawing and jacket lettering. [Artwork and source credits](../examples/african-farm/docs/SOURCE-RIGHTS.md).

The reviewed scripture jackets and their `assets/social-bible.jpg`, `assets/social-quran.jpg`, and `assets/social-dhammapada.jpg` cards use the credited Genesis and Herat leaves and the original Dhammapada letterforms. [Genesis folio](https://www.clevelandart.org/art/2008.2.1.a) · [Herat folio](https://www.clevelandart.org/art/1924.746.1.b) · [Dhammapada source and artwork credits](../examples/dhammapada/docs/SOURCE-RIGHTS.md)

The Torah jacket and `assets/social-torah.jpg` use the exact Getty Open Content image of the Rothschild Pentateuch, folio 478r. [Folio and attribution](https://www.getty.edu/art/collection/object/109P6A) · [Edition sources and rights](../examples/torah/docs/SOURCE-RIGHTS.md)

The Kant jacket and `assets/social-kant.jpg` crop William Pether’s *A Philosopher Giving a Lecture on the Orrery*, after Joseph Wright. The National Gallery of Art marks the [object and image](https://www.nga.gov/artworks/119599-philosopher-giving-lecture-orrery) public domain.

The Candide jacket and `assets/social-candide.jpg` use original lettering and colors adapted from this reader’s entrance. The historical artwork inside the reader is credited in its [source record](../examples/candide/docs/SOURCE-RIGHTS.md).

The Aristotle jacket and `assets/social-aristotle.jpg` use original lettering and rules derived from the edition’s Greek and English title treatment.

The Christmas Carol jacket and `assets/social-christmas-carol.jpg` use original lettering, colors, and the candle emblem from the reviewed reader, alongside its historical book-object images. [Source and rights](../examples/christmas-carol/docs/SOURCE-RIGHTS.md).

The Notes from Underground jacket and `assets/social-notes-from-underground.jpg` use original staircase artwork, lettering and amber palette. [Source and rights](../examples/notes-from-underground/docs/SOURCE-RIGHTS.md).

The jacket for William Blake and `assets/social-blake.jpg` use the engraved title of *Songs of Innocence and of Experience*, copy Y, ca. 1825, The Metropolitan Museum of Art, Rogers Fund, 1917, 17.10.1. Open Access (CC0). [Title plate](https://www.metmuseum.org/art/collection/search/347832) · [Sources](../examples/blake/docs/SOURCE-RIGHTS.md).
