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
Whether the site renders light or dark. It follows the reader's Color Scheme Choice, or their OS setting when the choice is System. Dark is the default when the OS states no preference.
_Avoid_: Theme, mode, light version, dark mode

**Color Scheme Choice**:
The option a reader picked in the color scheme toggle: Light, Dark or System. It is remembered in the reader's browser.
_Avoid_: Mode, theme preference, setting

**System Color Scheme**:
The toggle option that leaves the choice to the reader's OS setting instead of fixing it to Light or Dark.
_Avoid_: Auto, default

**Snow Season**:
November through February, by the server's clock. Only then does the site show falling snow and the snow toggle. Readers who prefer reduced motion never see the snow or the toggle.
_Avoid_: Holiday mode, Christmas theme, winter theme

**Snow Choice**:
Whether a reader turned the snow on or off with the snow toggle. On unless they turned it off. It is remembered in the reader's browser.
_Avoid_: Snow setting, snow mode

**Card**:
A raised surface that holds one item, such as an article, a Learning Source, a project or an album, so it reads as separate from the page and from its neighbors. Every card shares the same look in both Color Schemes. Each kind of card sets its own content layout.
_Avoid_: Tile, box, panel

### Attribution

**Credit**:
A visible acknowledgement, on the site itself, of outside work that was copied or adapted and is currently in use, such as code, artwork or design. It names the source and links to it. Libraries belong to the Project Stack instead, and inspiration or feedback is mentioned where it is relevant.
_Avoid_: Attribution, thanks, acknowledgement
