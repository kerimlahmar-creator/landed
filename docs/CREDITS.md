# Credits

## The shoe

The shoe is adapted from **Materials Variants Shoe**, © 2021 Shopify, one of the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe).
License: [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Shopify's license leaves out logos and trademarks, so every mark is gone. Shopify did not make or approve this version.

What was changed:

- All pictures (textures) were left out, and with them the raised word on the sole and the mark on the heel. The slanted bars on the sides and the heel patch were removed.
- The one hollow sole was traced and rebuilt as two solid parts, a foam midsole and a 5 mm rubber outsole. A second outsole has an edge that climbs the side.
- The skin became an upper 1.9 mm thick with real eyelet holes. The lining, the tongue and a 5 mm insole are solid parts too.
- The loose lace pieces were joined into one lace. The straps and loops were made new.
- New colors, and new knit, plastic, leather, mesh, foam and rubber.

The page shows that shoe cast in glass: its outside made as smooth as a bottle's, its laces thickened, and a space for the liquid cut out 6.5 mm inside.

To make it again:

    uv run src/glass/make/build_shoe.py
    uv run src/glass/make/cast.py

The first line downloads the original (7.8 MB), checks that it is the same file, and writes `src/glass/make/shoe.glb` in one to three minutes. It uses numpy, scipy, Pillow, embreex and meshoptimizer. The second one writes `src/glass/shoe.bin`, the file that the page loads, in about half a minute.

## The letters

[Funnel Display](https://github.com/Dicotype/Funnel), © 2023 The Funnel Project Authors, SIL Open Font License 1.1, from the Fontsource package.

## The code

The page uses no library. The glass, the liquid and their light are worked out by the shaders in `src/glass/shaders.js`, written for this site. [Vite](https://vite.dev) (MIT license) puts the files together.
