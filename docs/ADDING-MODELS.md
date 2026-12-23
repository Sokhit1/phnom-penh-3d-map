# Adding a Blender model

1. **Model in metres** with the real size. Put the ground centre of the building at the origin. In Blender, +Y is north and Z is up.
2. **Use plain material colours** (Principled BSDF, Base Color). Pictures are not supported yet; only the plain colour is used. Below 20,000 triangles is a good size, 60,000 is heavy for phones.
3. **Apply everything**: select all, Ctrl+A, All Transforms. Check that face normals point outward.
4. **Export**: File, Export, glTF 2.0, format *glTF Binary (.glb)*, +Y Up on, Apply Modifiers on, **Compression off**. Save it in `models/`.
5. **Give the position** in `models/models.json`:

```json
[
  { "id": "my-building", "file": "my-building.glb", "lat": 11.5564, "lon": 104.9285, "heading": 30 }
]
```

`heading` turns the model clockwise in degrees. Optional: `scale` (1) and `base`, the height of its floor in metres (0). Take the position from the coordinates at the bottom of the map.

6. **Add it to the map**: in `tools`, run `npm install` once, then `node build/7_models.mjs`. Only the tiles around the model are rewritten.
7. **Look**: `npm run serve`, open http://127.0.0.1:8080 and fly there. Then commit and push to `v5-dev`.

To move a model, change its line and run step 6 again. To remove it, delete its line and run step 6 again.

- **Name and search:** add a line to `landmarks` in `data/places.json`: `id`, `en`, `km`, `kind`, `rank` (1 is most important), `p` [X, Y, height] and `v` [X, Y, Z, view width, heading, tilt]. Copy a nearby landmark and adjust it.
- **Limit:** an existing simple building at the same place is not removed yet. That belongs to the building phase.
- The 2D map pictures are updated with `node build/6_flat.mjs`.
- Add only models you made or may use, and credit the author.
