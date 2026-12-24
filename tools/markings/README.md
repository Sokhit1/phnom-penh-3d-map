# Road markings of the pilot area

The markings round Independence Monument come from a plan, not from paint traced on the image. The plan is drawn by rule from the kerbs and was edited by the owner.

- `plan.json`: the plan. `edits.json`: the owner's own changes, applied on top of it.
- `marks.mjs`: turns one marking into flat shapes, with the standard sizes (`SIZES`). The sizes are common practice, not official MPWT figures.
- `junctions.py`: stop line before each zebra, and a yellow box from corner to corner at the junctions with traffic lights. Already applied to `plan.json`.

To build again, with the map data from before this change (commit f99bf19) in `OLD` and an empty folder `WORK`, from `tools/`:

    node markings/0_final.mjs WORK
    node markings/1_ground.mjs WORK OLD
    python3 markings/2_bake.py WORK
    node markings/3_pack.mjs WORK OLD

Step 2 also removes the asphalt of service lanes that do not exist as streets, and closes the kerb and footpath there. It needs numpy and shapely 2.1. The new marking chunks carry `plan:1`, so `src/map/junctions.js` leaves them as they are.

The still 2D pictures in `data/2d` were made earlier and still show the old markings.

## Streets outside the pilot area

`streets.mjs` redraws single streets from their middle line and width, with the same standard sizes. Zebras, yellow boxes and kerb lines stay as they are. From `tools/`: `node markings/streets.mjs`. It writes `tools/roads/handData.js`; the steps in `tools/roads/README.md` then put it into the tiles, together with all other main streets. Lane counts and arrows are estimates from the road width, not a survey.

Done so far: Street 182 × Street 161.
