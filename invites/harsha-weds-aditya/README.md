# Harsha Chaney & Aditya Rai | Wedding invitation, version 7.1

Open index.html in a browser. For GitHub Pages, place it at the published root with .nojekyll. No build step or installation is required. Everything except the streamed lovebird film, the song and outbound links is bundled in the HTML.

## Guest experience

Tap the envelope, or swipe it upwards, to reveal the invitation. Use the music button to play the song, or the menu to jump between sections. Select a day, then tap an illustrated card for its tradition and calendar link. On phones, swipe across the cards. Drag the hanging prints, select one to centre it and tap again to enlarge. In the enlarged view, swipe sideways for the next photo or drag down to close. Keyboard users can focus the album, use left or right and press Enter. The footer replays the envelope.

## Loading

The page is a single 5 MB file. Browsers start drawing it as soon as the fonts arrive, while the paintings and the script at the end are still downloading. Without a hold, guests briefly see a plain green screen, an envelope without its artwork and a bare "HA" before the real design appears. Version 7 shows an opening screen with the couple's names and a gold progress line instead. It lifts once the envelope, coin, garden and fonts are ready, and only then do the welcome animations start. If something goes wrong after the file has arrived, the opening screen still lifts within six seconds.

## Motion

Version 6 reworks the animation throughout. Every effect is tied to a moment:

- **Opening**
  - The names are written in by hand.
  - The flourishes draw themselves.
  - The envelope opens with a tap, or follows your finger when swiped up and springs back if released early.
  - On the card, the dates decode and the small capitals tighten into place.
- **Menu**
  - It grows out of its own button and folds back into it.
  - It marks the section you are in and offers one "Continue to" step.
  - The rows are taller, so they are easier to tap.
- **Invitation**
  - The Gurdwara and the portraits rise through a mask, and the photos settle from a slight zoom.
  - The names and signature appear as if written.
  - The transliteration types out, and the other lines come into focus word by word.
- **Celebrations**
  - A gold pill slides between the two days.
  - The cards gather into a deck and fan back out.
  - Opening one card dims and softens the others.
  - On phones, the card rail has depth and stretches at its ends.
  - The countdown rolls in like an odometer and ticks down digit by digit.
- **Lovebird film:** straight after the verse "one light in two bodies", two lovebirds land on one branch and meet. The film plays when most of it is on screen and pauses if you scroll away. Once the birds meet, "One light in two bodies" is written in above them. The film holds its last frame and offers "Watch again".
- **Getting there:** the arch card rises over the garden painting, the city name decodes and the travel note types out.
- **Gallery**
  - The prints drop onto the string and swing.
  - Prints away from the centre recede, tilt and blur.
  - The counter rolls.
  - The rubber band past the first and last print stiffens the further you pull.
- **Buttons**
  - Confirming buttons pulse.
  - Their icon crossfades to a tick with a blur, and the words change to say what happened.
  - Examples: the calendar buttons, the WhatsApp button and the blessing chips.
- **Wishes**
  - The letter unfolds and the wax seal stamps down.
  - Writing in the letter fades the rest of the section back.
- **Throughout:** a gold progress line runs along the top, and a loading ring appears if the lovebird film is slow.

With the phone's "Reduce motion" setting on, the page drops these movements and shows everything in place. Swipes and buttons still work.

## Before sharing

- The portraits and wedding detail photos are Pexels stand-ins. To personalise the portraits, replace the bride and groom entries in the embedded paint JSON with image data URLs. The portrait frames use a 4:5 ratio. Update the alt text too.
- Find window.WEDDING in index.html. Edit venue.name, venue.address and venue.map when the location is confirmed. Use a full Google Maps link. Until then, the travel section links to Jamshedpur and Tatanagar Junction.
- The wedding card, page title and link preview give the wedding date as 22 February 2027. The celebrations section still lists the pre-wedding functions on 19 February.
- The music button streams a placeholder song, Ed Sheeran's "Perfect", from Cloudinary. It starts loading only when a guest taps the button. To change it, search for <audio in index.html and replace the src link.
- All times are in India Standard Time. The original title “Subhami Sagan” is retained. Bidai is listed as “After the wedding” with 6 to 7 pm IST reserved on 22 February in the calendar download.
- The wishes form opens a draft for +91 93046 19889. The guest sends it in WhatsApp. The page does not store messages or track delivery. Anyone with the HTML can see the destination number.
- The lovebird film streams from Cloudinary and starts downloading about a screen before guests reach it. To change it, search for id="lovebirds" and replace the data-src link. Search for const MEET_AT=.5 to change when the words appear, as a share of the film's length. With "Reduce motion" on, the film does not autoplay: guests see its last frame with a "Play the film" button. If the film cannot load, the section shows the words on the sage band.

## Credits

- Bride by Arfin Ovi, Pexels. https://www.pexels.com/photo/stunning-traditional-indian-bridal-portrait-30497750/
- Groom by Aman Ajimal Fashion Stylist, Pexels. https://www.pexels.com/photo/a-man-wearing-sherwani-looking-afar-12713393/
- Gallery from the supplied invitation, Pexels photo IDs 4105332, 14144664, 1911580, 29169311, 23716300 and 9314287.
- Original paper, silk, seal and nazar artwork from the supplied invitation. The garden, arch, lotuses, shagun envelope and ceremony illustrations were created for this invitation.
- Great Vibes, Cormorant Garamond, Jost, EB Garamond, Tiro Gurmukhi and Tiro Devanagari Hindi. The font licenses are embedded at the end of index.html.

- Song: "Perfect" by Ed Sheeran, streamed from the supplied URL https://res.cloudinary.com/vfzaqt3c/video/upload/v1786998324/Ed_Sheeran_-_Perfect.mp3
- Lovebird film streamed from the supplied URL https://res.cloudinary.com/dxrqlmgcz/video/upload/v1797600508/gemini_generated_video_b79b89a1_gwr_video_mvp_xorlm4.mp4
