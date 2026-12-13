# Product photography

All photos are from Wikimedia Commons. We cropped the originals to 4:5, resized them to 1280 × 1600 and encoded them as WebP. Each edited version carries the same Creative Commons Attribution-ShareAlike license as its original. The photos illustrate categories and do not depict a maker’s actual stock.

| Sample product       | Author              | Original on Wikimedia Commons                                                                                              | License for original and crop                                   |
| -------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Sample Perfume Oil 1 | Christopher J. Fynn | [Bottles of essential oils and perfume](https://commons.wikimedia.org/wiki/File:Bottles_of_essential_oils_and_perfume.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Sample Attar         | চিত্রকথক             | [Attar (2)](https://commons.wikimedia.org/wiki/File:Attar%282%29.jpg)                                                      | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Sample Bakhoor 1     | بدر السنيد          | [مدخنة بخور](https://commons.wikimedia.org/wiki/File:مدخنة_بخور.jpg)                                                       | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Sample Dukhoon       | بدر السنيد          | [مدخنة بخور](https://commons.wikimedia.org/wiki/File:مدخنة_بخور.jpg)                                                       | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Sample Perfume Oil 2 | Christopher J. Fynn | [Bottles of essential oils and perfume](https://commons.wikimedia.org/wiki/File:Bottles_of_essential_oils_and_perfume.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Sample Bakhoor 2     | بدر السنيد          | [مدخنة بخور](https://commons.wikimedia.org/wiki/File:مدخنة_بخور.jpg)                                                       | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

Sample Mukhammariyya and Sample Craft Item use typographic placeholders. The public credits page at `/credits` lists photos of approved products only. Sample Perfume Oil 2 starts unpublished.

## Local installation

With the sample catalog, migrations and API environment in place, run `pnpm --filter @shada/api exec node scripts/sample-photos.mjs` from the repository root. The script requires curl. It verifies the original files by SHA-256 before processing, saves the crops to the local `product-images` bucket and updates the matching sample rows without changing approval. It skips installed photos. Inspect any existing sample photos before adding `--replace-sample` to replace them.
