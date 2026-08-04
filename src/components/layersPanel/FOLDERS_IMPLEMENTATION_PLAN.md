# Layers folders implementation plan

## Goal

Add Photoshop-style folders to the Layers window without changing the existing
appearance or behavior of paint layers. The board remains the owner of the
layer data, the persisted representation remains a flat array, and the Layers
panel derives a nested DOM tree from `parentId` relationships.

The first version treats folders as organizational nodes. They do not own a
canvas, mask, blend mode, or opacity. This keeps the current rendering pipeline
intact and avoids pretending that a folder has group-compositing semantics
before the board has an offscreen group compositor.

## Current architecture and constraints

- `src/components/paintBoard/layersManager.js` owns each board's layer array and
  the canvas `<li>` elements inside the board's `<ol>`.
- `src/components/layersPanel/layersPanel.js` owns only a cloned UI view of that
  array. `src/app.openWindows.js` synchronizes changes in both directions.
- There is currently no explicit layer type. Normal layers and the Background
  are paint layers; `background: true` is a special flag. A mask is attached
  metadata, not a separate layer.
- `order-from-the-bottom` is used by the panel, board canvas stacking, merging,
  flattening, deletion, and project persistence. It cannot be replaced in the
  first folder change without a broad regression risk.
- The current drag/drop algorithm derives a single flat order from rendered
  `.layers-panel-row` elements. It must become hierarchy-aware.
- Project files are version 1. Loading currently rebuilds a count of canvases
  and copies properties by array index, so it cannot restore non-canvas folder
  nodes safely without a versioned restore path.
- `folders-sprite.png` is 96x32 and contains three 32x32 cells: collapsed arrow,
  expanded arrow, and folder. It is currently an untracked asset and should be
  added as part of the UI implementation.

## Data contract

Use `layerType` because it is explicit and consistent with the existing
camelCase metadata such as `blendMode`. Define constants in both participating
modules (or one shared helper if the project introduces shared layer-schema
code):

```js
var LAYER_TYPE_PAINT = "paint";
var LAYER_TYPE_FOLDER = "folder";
```

Every item in `board.layers` remains flat and receives these common fields:

```json
{
    "id": "board-1-layer-2",
    "layerType": "paint",
    "parentId": null,
    "label": "Layer 2",
    "order-from-the-bottom": 1,
    "visible": true,
    "blocked": false,
    "selected": false,
    "active": false,
    "createdAt": 1785862800000
}
```

A folder is represented as follows:

```json
{
    "id": "board-1-folder-1785862800000",
    "layerType": "folder",
    "parentId": null,
    "label": "Group 1",
    "order-from-the-bottom": 3,
    "visible": true,
    "blocked": false,
    "selected": false,
    "expanded": true,
    "createdAt": 1785862800000
}
```

Compatibility rules:

- Missing `layerType` normalizes to `"paint"`.
- Missing `parentId` normalizes to `null`.
- Existing IDs are never rewritten merely to add timestamps. New folder IDs use
  `board.id + "-folder-" + Date.now()` with a collision suffix when necessary.
- `createdAt` is the creation timestamp. A DOM `data-id` must be stable across
  re-renders and must not be regenerated from the current time.
- Background remains a paint layer, always has `parentId: null`, stays at the
  bottom of the root, and cannot be dropped into a folder.
- `order-from-the-bottom` remains the single global order for compatibility.
  A folder and all descendants form a contiguous block in that order. Sibling
  ordering is derived from it; no second persisted ordering field is added.
- Invalid input is repaired at the boundary: missing parents become root nodes,
  self-parenting and cycles are rejected, duplicate IDs are rejected, and the
  global order is normalized once.

The examples in this component should be updated and a new
`example-folder-layers.json` should demonstrate nested folders, legacy paint
layers without the new fields, and an empty folder.

## Derived DOM contract

The JSON is the source of truth. `data-*` attributes are useful diagnostics and
event hooks, but must never become a second state store.

```html
<ul class="layers-panel-list layers-panel-level"
    data-level="1"
    data-name="Layers"
    data-id="app-layers-panel-root">
    <li class="layers-panel-node layers-panel-folder-node"
        data-layer-id="board-1-folder-1785862800000"
        data-layer-type="folder">
        <div class="layers-panel-row layers-panel-folder-row">...</div>
        <ul class="layers-panel-level"
            data-level="2"
            data-name="Group 1"
            data-id="board-1-folder-1785862800000-children"
            data-parent-id="board-1-folder-1785862800000">
            <li class="layers-panel-node layers-panel-paint-node"
                data-layer-id="board-1-layer-2"
                data-layer-type="paint">
                <div class="layers-panel-row">...</div>
            </li>
        </ul>
    </li>
</ul>
```

- Root is level 1; each nested folder increments the derived level.
- `data-name` mirrors the current label for inspection only.
- Root `data-id` is derived from the stable panel ID. A child list ID is derived
  from its folder ID.
- Put row styling on the inner row `<div>`, not the containing `<li>`, so the
  folder's child `<ul>` does not inherit the row grid or selection background.
- Add `role="tree"`, `role="treeitem"`, `role="group"`, `aria-level`,
  `aria-expanded`, and roving keyboard focus. Preserve existing button labels.
- Render recursively from a validated `childrenByParentId` index. Do not perform
  repeated full-array searches during recursion.

## Interaction rules

### Creating folders and layers

- Add an `Add folder` button beside the existing `Add layer` and remove buttons.
- `addFolder(options)` creates an empty, expanded folder above the active node,
  using the active node's parent. If there is no active node, it is created at
  root above Background.
- Adding a paint layer while a folder is active creates it at the top inside the
  folder and expands that folder. Adding above a paint layer uses that paint
  layer's current parent. This preserves today's “add above active layer” rule.
- Generate labels independently: `Layer N` for paint nodes and `Group N` for
  folders.
- Folder rows are exactly 32px high. Use the three 32px cells in
  `folders-sprite.png` for collapsed, expanded, and folder icons. Existing paint
  row sizes, thumbnails, visibility, lock, mask, and selected colors remain
  unchanged.

### Selection and paint target

Folders need to be selectable for move, rename, visibility, lock, and delete,
but they cannot become a canvas paint target.

- Keep `board.activeLayerId` pointing to the last active paint layer so current
  drawing code continues to receive a canvas and context.
- Add a separate `board.activeNodeId` (mirrored by the panel) for the focused
  paint-or-folder row.
- `selectedLayerIds` may contain paint and folder IDs, but any operation that
  needs canvases filters to paint nodes explicitly.
- Add `getActiveNode()` to the panel. Keep `getActiveLayer()` backward-compatible
  by returning the active paint layer.
- Disable opacity, mask, duplicate, and merge actions when their target is a
  folder. Change the target label to `Active Target: Folder` while a folder row
  is focused. Painting continues on `activeLayerId` but keyboard/tool commands
  that mutate pixels should not run from a folder-only selection.
- Collapsing a folder only changes `expanded`; it does not change selection or
  canvas visibility.

### Visibility and locking

- Preserve each child's own `visible` and `blocked` values.
- Folder visibility and locking are inherited at runtime. Effective visibility
  is the node's visibility AND every ancestor's visibility. Effective blocking
  is the node's blocked flag OR any ancestor's blocked flag.
- Toggling a folder therefore does not overwrite descendant flags. Restoring the
  folder reveals/unlocks only descendants whose own flags permit it.
- Centralize `isEffectivelyVisible()` and `isEffectivelyBlocked()` in the board
  manager and use them in DOM display, drawing guards, flatten, copy merged,
  export, hit testing, and merge rendering.
- Folder opacity, masks, and blend modes are explicitly out of scope for the
  first implementation because correct group opacity requires compositing the
  subtree into an offscreen canvas before applying opacity once.

### Drag and drop

Replace the current flat index calculation with a model-first move operation:

```js
moveLayerNode(board, nodeId, targetParentId, targetBeforeId)
```

- Dropping before or after a row reorders within that row's parent.
- Dropping on the center of an expanded or collapsed folder moves the node into
  that folder at the top and expands it.
- Moving a folder moves its complete subtree as one contiguous block.
- Reject dropping a folder into itself or any descendant.
- Reject any attempt to move Background or use it as a parent.
- A multi-selection move uses only top-level selected nodes (a selected child is
  omitted if an ancestor is already selected) and preserves relative order.
- Render indented drop indicators for before, inside, and after targets. Apply
  the validated model change first, then re-render and emit one hierarchy change
  callback. Do not infer the final model by reading DOM row order.
- Normalize the global `order-from-the-bottom` after each accepted move and pass
  the complete flat array to the board manager.

### Deletion and other commands

- Deleting a folder deletes its subtree after a confirmation that states the
  number of contained paint layers. Never allow the document to end with zero
  paint layers.
- Add an `Ungroup` context action that removes only the folder and reparents its
  direct children into the folder's parent at the same position.
- Duplicate is initially paint-only. A later `Duplicate Folder` can deep-clone
  the subtree only after IDs, masks, canvas pixels, and parent references are
  remapped together.
- Merge Selected Layers accepts paint nodes only and requires them to share a
  parent. The merged result retains that `parentId`. Mixed folder/paint or
  cross-folder selections disable the command.
- Flatten ignores folder nodes as canvases, respects effective visibility, and
  replaces the structure with one root paint layer as it does today.
- Context-menu enablement, remove-button enablement, and keyboard deletion must
  use the same command predicates instead of duplicating slightly different
  rules in the panel and app wiring.

## Board and rendering changes

Implement hierarchy rules in `layersManager.js`; the panel must not become the
owner of document mutations.

1. Add schema normalization and hierarchy helpers: type checks, parent lookup,
   ancestor lookup, cycle detection, subtree collection, ordered children,
   effective visibility/blocking, and invariant validation.
2. Add `addFolder`, `moveLayerNode`, `ungroupFolder`, and subtree-aware removal.
   Expose thin delegates from `paintBoard.js`.
3. Keep board canvas DOM flat. Folder nodes do not create `<li>` or `<canvas>` in
   `board.layersElement`; only paint nodes do. Canvas z-index is calculated from
   paint nodes in their global order.
4. Update add, duplicate, merge, flatten, selection, visibility, locking, hit
   testing, export/composite, and deletion code to filter by `layerType` and to
   preserve or validate `parentId`.
5. Emit one board change after an atomic hierarchy mutation, then let
   `syncLayersPanelLayers()` refresh the view and thumbnails as it does today.

## Panel and app wiring changes

1. Normalize incoming legacy data in `layersPanel.js`, build the parent index,
   and replace flat `renderLayers()` with recursive tree rendering.
2. Split paint-row and folder-row factories while reusing the existing row
   selection, visibility, label, lock, and selected-state CSS tokens.
3. Add collapse/expand state and keyboard behavior. The disclosure button must
   not start a drag or change the paint target.
4. Replace flat drag/drop with target descriptors `{ parentId, beforeId, mode }`
   and a single callback such as `onLayerHierarchyChange`.
5. In `app.openWindows.js`, route add-folder, move, delete, ungroup, visibility,
   lock, and active-node changes to the active board. Keep thumbnail updates paint
   only and make footer/context states type-aware.
6. Keep the public names `getLayers`, `setLayers`, `addLayer`, and
   `onLayersReorder` working during migration. Deprecate the old reorder callback
   only after every caller uses the hierarchy callback.

## Project persistence and migration

There must be exactly one loading code path, not one per version. `version`
is metadata that says which optional fields to expect; it is never a branch
in control flow. This retires the current `rebuildLayers()` in
`src/io/projectIo.js`, which restores by array index (`board.layers[i]` matched
to `savedLayers[i]`) and does not read `project.version` at all.

- Bump `.brushproj` to version 2 when folders are written.
- Serialize common fields for all nodes. Serialize `canvasData`, mask data,
  opacity, and blend mode only for paint nodes. Serialize `expanded` for folders.
- On load, first normalize every saved node regardless of source version:
  default missing `layerType` to `"paint"` and missing `parentId` to `null`.
  A version 1 file is simply a file where every node normalizes this way.
- Then run the single restoration algorithm against the normalized array,
  matched by ID (never by array index):
  1. validate/normalize all metadata and construct folders plus paint nodes while
     preserving saved IDs (or build one explicit old-to-new ID map);
  2. restore paint canvases and masks, then apply parent relationships, order,
     effective state, selection, active node, and active paint layer.
- A project remains version 1 until it is saved again; loading never depends
  on that number to choose a different code path.
- Reject cycles, duplicate IDs, folder canvas payloads, and paint nodes whose
  resolved parent is not a folder. Recover an unknown parent by moving the node
  to root and report a non-fatal load warning.
- Store both `activeNodeId` and `activeLayerId` in version 2 instead of relying
  solely on per-node `active` booleans. Read the old booleans for version 1.

## Delivery sequence

These are ordered phases of work, not a required Git commit boundary. Group or
split commits however makes sense as the work proceeds.

1. **Add layer hierarchy schema** — normalization, validation, tree helpers,
   legacy defaults, and folder example JSON. No UI change. No automated test
   harness is introduced (see Verification checklist); rely on the runtime
   invariant check described there plus manual verification.
2. **Add folder mutations to Paint Board** — folder creation, move/reparent,
   effective visibility/blocking, ungroup, subtree delete, and canvas-only
   filtering in existing operations. Fix `removeLayer`/`removeLayers` in
   `layersManager.js`, whose current guard (`board.layers.length <= 1`) counts
   every node including folders; it must count remaining paint nodes instead,
   or an empty folder can make the last paint layer look "safe" to delete.
3. **Render nested folders in Layers panel** — recursive DOM, ARIA tree,
   32px folder rows, sprite states, indentation, selection, and collapse.
4. **Add hierarchy-aware drag and drop** — before/inside/after targets, cycle and
   Background guards, multi-selection move, and app synchronization. All order
   changes must go through one shared "flatten tree in canonical order, then
   assign `order-from-the-bottom`" function so no code path can leave a folder's
   block non-contiguous.
5. **Persist folder hierarchies in project files** — single normalize-then-restore
   loader (see Project persistence and migration), version 2 serializer,
   version 1 compatibility, IDs, active node, and error recovery.
6. **Harden all commands and regressions** — context/footer predicates
   (including the `activeLayerId`/`activeNodeId` split, scoped to
   `app.openWindows.js` and `layersPanel.js`; tool modules keep reading
   `activeLayerId` unchanged), add, delete, merge, duplicate, flatten, export,
   clipboard composites, resize, thumbnails, and multiple-board switching.

## Verification checklist

No automated test harness is introduced for this project. Instead, add a
`validateHierarchyInvariants(board)` runtime check (dev-only, `console.error`
on violation) that runs after every hierarchy mutation and checks for cycles,
duplicate IDs, non-contiguous folder blocks, and orphaned `parentId`
references. This is the only safety net for the tree logic below, so treat any
violation it logs as a bug to fix immediately. Everything else here is manual,
browser-level verification of the integrated canvas and panel behavior.

- A legacy all-paint stack renders and behaves identically.
- Root, nested, and empty folders render with correct `data-level`, `data-name`,
  stable `data-id`, ARIA attributes, sprite cells, indentation, and 32px header.
- Create a paint layer with a root paint active, a nested paint active, and a
  folder active; verify parent and order in every case.
- Move paint nodes into/out of folders and move a nested folder subtree. Verify
  before/inside/after drops, collapsed targets, multi-selection, and cycle
  rejection.
- Background remains visible at root bottom and cannot be moved or parented.
- Folder visibility/lock affects descendants without changing their own flags.
- Selecting a folder never redirects `board.canvas` to a missing canvas.
- Masks, opacity, thumbnails, duplicate, merge, flatten, copy merged, PDF/image
  export, hit testing, resize, and paint tools still work on paint nodes.
- Deleting and ungrouping nested folders preserve all invariants and never leave
  the document without a paint layer.
- Save and reopen nested and empty folders. Open an existing version 1 project.
  Verify IDs, parents, order, pixels, masks, selection, active paint layer,
  active node, visibility, lock state, and expanded state.
- Switch between multiple boards with different hierarchies while the Layers
  window remains open.
- Run `npm run build` and inspect the Layers window at its minimum width and with
  enough nested content to require vertical scrolling.

## Explicit non-goals for the first release

- Folder opacity, masks, blend modes, or offscreen group compositing.
- Folder duplication.
- Renaming by inline editing, unless a separate rename feature is requested.
- Persisting UI state in DOM attributes or generating new timestamps on render.
- Replacing the flat JSON array with nested JSON.
