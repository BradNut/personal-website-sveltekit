# Personal Website

Bradley Shellnut's personal site. Among other things, it shows a curated list of articles saved in Wallabag.

## Language

### Articles

**Tag Slug**:
The lowercase, URL-safe key that identifies a Wallabag tag, with any host-specific prefix (such as `t:`) removed. It is the key used to match a tag to an Allowed Tag.
_Avoid_: Tag ID, raw tag

**Tag Label**:
The text a person typed when creating a Wallabag tag. It is for display only and is never used as a matching key.
_Avoid_: Tag name

**Allowed Tag**:
A Tag Slug the site chooses to publish (the `ArticleTag` values). An article is published only if it has at least one Allowed Tag.
_Avoid_: Valid tag, article tag

**Current Page**:
The page of the article list a reader is viewing. It is the only pagination item that looks selected. Hovering over or clicking any other item, including Previous and Next, never makes that item look like the Current Page.
_Avoid_: Selected page, active page

### Appearance

**Color Scheme**:
Whether the site renders light or dark. Dark is the default. The reader's OS setting chooses it, unless the reader has picked one with the color scheme toggle.
_Avoid_: Theme, mode, light version, dark mode

**System Color Scheme**:
The toggle option that leaves the choice to the reader's OS setting instead of fixing it to Light or Dark.
_Avoid_: Auto, default
