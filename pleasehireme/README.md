# pleasehireme

A page built entirely from `data/data.json`. Edit the data; the page follows.

## Run it locally

Browsers won't load JSON from a page opened as a file, so serve the folder:

```
cd 22thomas22.github.io
python3 -m http.server
```

then open http://localhost:8000/pleasehireme/ (add `?drafts` to see empty fields).

## How it fits together

```
data/data.json        your content + METADATA/FORMAT rules
engine/preprocess.js  applies the FORMAT rules (sigils, types, UNIT flags)
engine/tree.js        turns that into nodes: type, dates, terms, parent links
engine/colors.js      gives every node a color (OKLCH, golden-angle hues)
engine/render.js      draws the dropdowns, rails, boxes and the detailed view
engine/text.js        {term} popouts, ^{term}, [links](url), AGE
engine/timeline.js    the timeline: row packing, bundles, hover, jump
engine/main.js        loads everything and wires up filters and the dock
types/                one file per data type
css/site.css          all the styling
```

## Adding a type

1. Make `types/yourtype.js` exporting `{ name: "YOURTYPE", render(value, ctx), text(value) }`.
   `render` returns a DOM element (use `h()` from `engine/dom.js`).
2. Import it in `types/index.js` and add it to the list.
3. Use it in the data as `"key:YOURTYPE": "..."`.

## Colors

A filter's hue comes from its `METADATA.color.main` if set, otherwise it is picked
automatically. Children fan out around their parent's hue and get lighter with depth.
Tweak the numbers in `palette()` and `colorChildren()` in `engine/colors.js`.

## Reserved for later

`.margin-art.left` / `.margin-art.right` in `index.html` are empty fixed layers in the
side margins, ready for the gear/mineshaft art.
