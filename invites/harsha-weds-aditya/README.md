# Harsha Chaney & Aditya Rai | Wedding invitation, version 8

Open index.html in a browser. For GitHub Pages, place it at the published root with .nojekyll. No build step or installation is required. Everything except the streamed lovebird film, the song, Google Maps and outbound links is bundled in the HTML.

## Guest experience

Tap the envelope, or swipe it upwards, to reveal the invitation. Use the music button to play the song, or the menu to jump between sections. Select a day, then tap an illustrated card for its tradition and calendar link. On phones, swipe across the cards. Drag the hanging prints, select one to centre it and tap again to enlarge. In the enlarged view, swipe sideways for the next photo or drag down to close. Keyboard users can focus the album, use left or right and press Enter. The footer replays the envelope.

## Version 8

The envelope opens in 3.65 seconds. The portraits reveal over 2.55 seconds and settle over 3.6 seconds. Together follows the lovebirds film. Scroll entrances, hover and touch effects, the lotus favicon and the card animations honour reduced motion. Some browsers cache the first favicon frame.

The illustrations use separate crops from the embedded sheet, with their ivory matte removed in the browser. The original image and video sources are unchanged. The page applies a warm colour treatment during display.

The Google Maps JavaScript API loads near the travel card using the earlier browser key. The map shows the city centre and Tatanagar Junction. Neither pin represents a wedding venue. A Google Maps embed and direct location links provide fallback access. In Google Cloud, check that the key is limited to the intended website domains and the Maps JavaScript API before public sharing. The browser key is visible in the HTML. If you remove the key, the map uses the embed.

## Before sharing

- The portraits and wedding detail photos are Pexels stand-ins. To personalise the portraits, replace the bride and groom entries in the embedded script tags with data-key attributes with image data URLs. The portrait frames use a 4:5 ratio. Update the alt text too.
- Find window.WEDDING in index.html. Edit venue.name, venue.address and venue.map when the location is confirmed. Use a full Google Maps link. Until then, the travel section links to Jamshedpur and Tatanagar Junction.
- The wedding card, page title and link preview give the wedding date as 22 February 2027. The celebrations section still lists the pre-wedding functions on 19 February.
- The music button streams a placeholder song, Ed Sheeran's "Perfect", from Cloudinary. It starts loading only when a guest taps the button. To change it, search for <audio in index.html and replace the src link.
- All times are in India Standard Time. The original title “Subhami Sagan” is retained. Bidai is listed as “After the wedding” with 6 to 7 pm IST reserved on 22 February in the calendar download.
- The wishes form opens a draft for +91 93046 19889. The guest sends it in WhatsApp. The page does not store messages or track delivery. Anyone with the HTML can see the destination number.
- The lovebird film streams from Cloudinary and starts downloading about a screen before guests reach it. To change it, search for id="lovebirds" and replace the data-src link. Search for const MEET_AT=.5 to change when the words appear, as a share of the film's length. With "Reduce motion" on, the film does not autoplay. Guests see its last frame with a "Play the film" button. If the film cannot load, the section shows the words on the rose band.

## Credits

- Bride by Arfin Ovi, Pexels. https://www.pexels.com/photo/stunning-traditional-indian-bridal-portrait-30497750/
- Groom by Aman Ajimal Fashion Stylist, Pexels. https://www.pexels.com/photo/a-man-wearing-sherwani-looking-afar-12713393/
- Gallery from the supplied invitation, Pexels photo IDs 4105332, 14144664, 1911580, 29169311, 23716300 and 9314287.
- Original paper, silk, seal and nazar artwork from the supplied invitation. The garden, arch, lotuses, shagun envelope and ceremony illustrations were created for this invitation.
- Great Vibes, Cormorant Garamond, Jost, EB Garamond, Tiro Gurmukhi and Tiro Devanagari Hindi. The font licenses are embedded at the end of index.html.

- Song: "Perfect" by Ed Sheeran, streamed from the supplied URL https://res.cloudinary.com/vfzaqt3c/video/upload/v1786998324/Ed_Sheeran_-_Perfect.mp3
- Lovebird film streamed from the supplied URL https://res.cloudinary.com/dxrqlmgcz/video/upload/v1797600508/gemini_generated_video_b79b89a1_gwr_video_mvp_xorlm4.mp4
