# Chef Showdown Blender pilot

[Editable Blender catalog](./chef-showdown-pilot.blend) · [Chef closeups](./chef-closeups.png) · [Buyer closeups](./buyer-closeups.png) · [Full catalog](./pilot-catalog.png) · [Appliance closeups](./station-closeups.png)

The campaign uses the fitted chefs and buyers across all ten restaurants. The catalog includes a grill, a fryer with a moving basket, a rice cooker with a hinged lid, a three-flavor soda fountain with a drip tray, a glazed tea urn with a brass tap, a chopping board and knife, an ingredient tray, 12 food models, two playable chef outfits, and two buyers. The buyers wear a camp shirt or a belted coat with a crossbody bag. Their jointed shoulders, elbows, hips and necks drive the walking, waving and waiting poses.

Open the **Campaign wardrobe** scene for the bib apron, striped towel, tied neckerchief and shopper tote. The game attaches these pieces to the chef's torso or the buyer's left forearm and selects fabric and room colors by restaurant. Each restaurant keeps its wardrobe throughout World Tour, Pro Circuit and Master Gauntlet.

## Rebuild the catalog and game library

Run this from the repository with Blender 4.5 or newer, Node.js, and the project's npm dependencies installed. In the Blender file, select the **Kitchen worktops** scene to edit the Diner Opening, Bamboo Counter, Lantern Night Market, and Sunset Grill surfaces. Each island has a continuous top, edge band, fascia, and toe kick.

```sh
blender --background --factory-startup --python-exit-code 1 --python art/pilot/build_assets.py
npm run build
```

The script writes the editable scene and four review renders here and exports `client/src/assets/chef-pilot.glb`. Chef and buyer geometry is in `chef_figures.py` and `buyer_figures.py`. Save hand-edited variants to a separate Blender file before rebuilding.

Station nodes use the center of a kitchen tile as their origin. Food nodes use the bottom of the item. The game animates the basket, cooker lid, board knife, and chef limbs using named pivots. Each trouser leg has two bend shapes for walking. A loaded Discord portrait sits in a round bezel under the player's hat. Guests without a portrait use the modeled face. The sash carries the player's color. The renderer builds each continuous worktop from the occupied cells and keeps a separate click target for each station.
