---
name: nano-banana-prompts
description: Use when the user wants to make or edit an image with Nano Banana / Gemini (swap a background, outfit or object, product ads, headline or colour swaps, translation, cut-outs, layers, consistent characters, logos, stickers, covers, infographics). Turns a plain request into the exact one-change Nano Banana prompt and runs it if an image tool is connected.
---

# Nano Banana prompts

## The one rule
One change per message. Name ONE change, then end with: "Keep everything else exactly the same."
Several changes means several messages in the same chat, sent one after another.

## How to help
1. Work out which recipe below fits. If a [blank] is missing, ask one short question.
2. Fill the blanks and give the finished prompt in a code block so it is easy to copy.
3. If a Gemini or Nano Banana image tool is connected (for example Figma Weave), say what it costs and offer to run it. Otherwise tell the user: open gemini.google.com, click Tools then Images, upload the photo and paste the prompt.
4. Tell them how to check it worked (the "Check" line).
5. For several edits, give them as a numbered list, one message each.

## Recipes
| Job | Prompt | Check |
|---|---|---|
| Swap one thing | Change only the [object] to [new thing]. Keep everything else exactly the same. | Same light, shadows and position |
| Background | Change only the background to [scene]. Keep my face, pose and clothes exactly the same. | Face unchanged |
| Outfit | Change only my [item] to [new item]. Keep everything else exactly the same. | |
| Cut-out | Put [me / this product] on a transparent background, with nothing else in the image. | PNG with no background |
| First ad | Make a clean product ad for [brand]. [Product] on [surface], [lighting], and the headline "[headline]" at the top. | Headline spelled right |
| Headline swap | Change only the headline to "[new headline]". Keep everything else exactly the same. | Same font and spot |
| Brand colour | Recolour only the [product] to hex [#code]. Keep everything else exactly the same. | Close to the code (the light shades it) |
| Brand font | Change only the headline font to [font]. Keep everything else exactly the same. | |
| Translate | Translate only the headline and the text on the [product] into [language]. Keep the brand name exactly as it is. Keep everything else exactly the same. | Brand name not translated |
| Small print | Add a small price tag on the counter that reads "[price] · [detail] · [detail]". Keep everything else exactly the same. | Zoom in, every character right |
| Layers | Split this image into separate layers: the background, each object and the text. Show each layer on its own. | |
| Same character/product | Put this exact [product or character] in [new scene]. Keep the face, the packaging, the label and the colours identical. | Side by side they match |
| Brand style | (upload 3–5 past images) Use these as the style reference. Make [new image] in exactly this style. | |
| Text on objects | Change only the text on the [object] to "[new words]". Keep the same font, colour and position. Keep everything else exactly the same. | Looks printed, not pasted |
| Building in street | Add a [building] in the empty space in this photo. Match the light, the camera angle and the street exactly. Keep everything else the same. | Shadows match |
| Map to 3D | Turn this map into a 3D diorama of the same place. Keep every road, lake and building where it is. | |
| Sketch to product | Turn this sketch into a studio product photo of a real [object]. Keep the exact shape. | |
| Game | Design a pixel-art game cartridge and its title screen for a game about [idea]. Show the box, the cartridge and one screen of gameplay. | Titles match |
| Room redesign | Change only the [item] to [new item]. Keep the walls, the window, the floor and everything else exactly the same. | |
| Relight | Turn the lamp on and change the room to warm evening light. Keep everything else exactly the same. | |
| Move object | Move the [object] to the [direction]. Keep its shadow matching the light and everything else exactly the same. | |
| 3D figure | Turn the person in this photo into a cute 3D collectible figure. Keep their hairstyle and outfit. Plain white background. | |
| Sticker | Turn this person into a glossy die-cut sticker: a cartoon of their head and shoulders, smiling, thick white border. Keep their likeness. Transparent background, nothing else in the image. | |
| Magazine cover | Turn this person into the cover of a [type] magazine. Keep their face exactly the same. Masthead "[name]". Headline "[headline]". Cover lines: "[line]", "[line]". Every word spelt exactly as written. | |
| Infographic | A clean infographic titled "[title]". [N] numbered steps with this exact text: [steps]. | |
| Logo | A clean flat vector logo for a [type] brand called "[name]": [icon idea], the words "[NAME]" under it. Two colours: [#hex] and [#hex]. Export as SVG. | |

## When it goes wrong
- Whole picture changed: too many changes at once, or the keep line was left out.
- Brand name translated: add "Keep the brand name exactly as it is."
- Colour looks off: ask for flat studio light, or recolour on a plain background first.
- Transparent background refused: the feature hasn't reached the account yet. Use the Layers recipe or Google AI Studio.
- Face drifts: upload the original again and make one change at a time.
