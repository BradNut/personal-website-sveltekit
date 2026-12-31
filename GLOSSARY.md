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

### Writing

**Post**:
A finished piece Bradley wrote that explains or argues something. It always has a description written for it.
_Avoid_: Article (those are saved from other authors), blog, entry

**Note**:
A short piece Bradley wrote that records one thing learned, published with little polish. What makes it a Note is that purpose, not its length. A Note that grows into an explanation becomes a Post.
_Avoid_: TIL, snippet, short post

**Writing Tag**:
A topic Bradley assigns to a Post or a Note, chosen from a fixed list. Optional, and a piece may have several. Unrelated to the tags on Articles, which come from Wallabag. Readers just see "Tags".
_Avoid_: Allowed Tag, Tag Slug, category, subject

### Reading

**Currently Reading**:
The books Bradley has started and neither finished nor dropped, as recorded in Jelu. It names one section, not the page; the page is Reading.
_Avoid_: In progress, bookshelf, reading list

**Series**:
An ordered set of books, as recorded in Jelu. A book can be in several, and its number in one can be missing or a fraction, such as 2.5 for a novella.
_Avoid_: Collection, saga

**Universe**:
Several Series and standalone books that share a setting, such as the Cosmere. A tag in Jelu says which books belong to it. A Universe is not a Series.
_Avoid_: Series, world, franchise

**Favorite**:
A Series or a Universe that Bradley picked by hand for the Reading page. Never a single book, and never derived from ratings. Unrelated to Favorite Articles.
_Avoid_: Top Series, best rated, recommendation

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

**Seasonal Effect**:
A decoration that falls down the page: Autumn leaves, in season August and September, Pumpkins, in season October, or Snow, in season November through February. The server's clock decides which one is in season, and no two seasons overlap. Readers who prefer reduced motion never see any effect or the effects menu.
_Avoid_: Snow Season, holiday mode, theme, animation

**Effect Choice**:
The one option a reader picked in the effects menu: Seasonal (whichever effect is in season, the default), Snow or Autumn leaves whatever the date, Halloween (the Pumpkins and the Halloween Accent whatever the date), or Off. It is remembered in the reader's browser.
_Avoid_: Snow Choice, snow setting, effect toggle

**Halloween Accent**:
The orange accent color that replaces the usual yellow and amber. On October 31, by the server's clock, every reader sees it, whatever their Effect Choice. On other days only readers whose Effect Choice is Halloween see it, unless they prefer reduced motion. It is a color, not a Seasonal Effect: in October the Pumpkins fall without it until the 31st.
_Avoid_: Halloween theme, Halloween mode

**Card**:
A raised surface that holds one item, such as an article, a Learning Source, a project, an album or a Favorite, so it reads as separate from the page and from its neighbors. Every card shares the same look in both Color Schemes. Each kind of card sets its own content layout.
_Avoid_: Tile, box, panel

### Attribution

**Credit**:
A visible acknowledgement, on the site itself, of outside work that was copied or adapted and is currently in use, such as code, artwork or design. It names the source and links to it. Libraries belong to the Project Stack instead, and inspiration or feedback is mentioned where it is relevant.
_Avoid_: Attribution, thanks, acknowledgement
