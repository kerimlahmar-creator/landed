# Credits

## The shoe

`shoe.glb` is adapted from **Materials Variants Shoe**, © 2021 Shopify, one of the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe).
License: [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Shopify's license leaves out logos and trademarks, so every mark is gone. Shopify did not make or approve this version.

What was changed:

- All pictures (textures) were left out, and with them the raised word on the sole and the mark on the heel. The slanted bars on the sides and the heel patch were removed.
- The one hollow sole was traced and rebuilt as two solid parts, a foam midsole and a 5 mm rubber outsole. A second outsole has an edge that climbs the side.
- The skin became an upper 1.9 mm thick with real eyelet holes. The lining, the tongue and a 5 mm insole are solid parts too.
- The loose lace pieces were joined into one lace. The straps and loops were made new.
- New colors, and new knit, plastic, leather, mesh, foam and rubber.

To make it again:

    uv run src/shoe/make/build_shoe.py
    node src/shoe/make/pictures.mjs

The first line downloads the original (7.8 MB), checks that it is the same file, and writes `src/shoe/shoe.glb` in one to three minutes. It uses numpy, scipy, Pillow, embreex and meshoptimizer. The second one takes the two photos that stand in for the 3D shoe.

## The letters

The letters on the boxes and in the name were drawn for this site, in `src/page/letters.ts`. Everything else is set in [Barlow Semi Condensed](https://github.com/jpt/barlow), © 2017 The Barlow Project Authors, SIL Open Font License 1.1, from the Fontsource package.

## The code

React, Base UI, three.js and Vite, all under the MIT license.
