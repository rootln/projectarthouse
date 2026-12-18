# Harsha Chaney & Aditya Rai | Wedding invitation, version 6

Open index.html in a browser. For GitHub Pages, place it at the published root with .nojekyll. No build step or installation is required. Everything except the streamed peacock film and outbound links is bundled in the HTML.

## Guest experience

Tap the envelope, or swipe it upwards, to reveal the invitation. Use the music button to play the optional instrumental, or the menu to jump between sections. Select a day, then tap an illustrated card for its tradition and calendar link. On phones, swipe across the cards. Drag the hanging prints, select one to centre it and tap again to enlarge. In the enlarged view, swipe sideways for the next photo or drag down to close. Keyboard users can focus the album, use left or right and press Enter. The footer replays the envelope.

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
- **Getting there:** the city name decodes and the travel note types out.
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
- **Throughout:** a gold progress line runs along the top, and a loading ring appears if the peacock film is slow.

With the phone's "Reduce motion" setting on, the page drops these movements and shows everything in place. Swipes and buttons still work.

## Before sharing

- The portraits and wedding detail photos are Pexels stand-ins. To personalise the portraits, replace the bride and groom entries in the embedded paint JSON with image data URLs. The portrait frames use a 4:5 ratio. Update the alt text too.
- Find window.WEDDING in index.html. Edit venue.name, venue.address and venue.map when the location is confirmed. Use a full Google Maps link. Until then, the travel section links to Jamshedpur and Tatanagar Junction.
- All times are in India Standard Time. The original title “Subhami Sagan” is retained. Bidai is listed as “After the wedding” with 6 to 7 pm IST reserved on 22 February in the calendar download.
- The wishes form opens a draft for +91 93046 19889. The guest sends it in WhatsApp. The page does not store messages or track delivery. Anyone with the HTML can see the destination number.
- Search for const REVEAL_AT = 6.0 to change when the travel details appear. The value is in seconds from the start of the film. FAN_OPEN = 7.0 begins fading out the large city name. The video plays when guests reach the travel section. It holds its final frame and can be replayed or skipped. If unavailable, the site falls back to the garden illustration and travel links.

## Credits


- Bride by Arfin Ovi, Pexels. https://www.pexels.com/photo/stunning-traditional-indian-bridal-portrait-30497750/
- Groom by Aman Ajimal Fashion Stylist, Pexels. https://www.pexels.com/photo/a-man-wearing-sherwani-looking-afar-12713393/
- Gallery from the supplied invitation, Pexels photo IDs 4105332, 14144664, 1911580, 29169311, 23716300 and 9314287.
- Original paper, silk, seal and nazar artwork from the supplied invitation. The garden, arch, lotuses, shagun envelope and ceremony illustrations were created for this invitation. The instrumental loop was composed programmatically for the invitation.
- Great Vibes, Cormorant Garamond, Jost, EB Garamond, Tiro Gurmukhi and Tiro Devanagari Hindi. The font licenses are embedded at the end of index.html.

- Peacock film streamed from the supplied URL https://thinkingods.com/demos/peacock-hero/hero.mp4
