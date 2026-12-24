import { type Document, isTag } from 'domhandler';
import { findAll, textContent } from 'domutils';
import { parseDocument } from 'htmlparser2';

/** Parses XML so tests can check its structure instead of searching its text. */
export function parseXml(xml: string): Document {
  return parseDocument(xml, { xmlMode: true, decodeEntities: true });
}

/** The text of every `name` element, in document order. */
export function textsOf(document: Document, name: string): string[] {
  return findAll((element) => element.name === name, document.children).map((element) => textContent(element));
}

/** Text lying directly between a `name` element's children, where only whitespace belongs. */
export function strayText(document: Document, name: string): string {
  const [parent] = findAll((element) => element.name === name, document.children);
  return parent.children
    .filter((child) => !isTag(child))
    .map((child) => textContent(child))
    .join('')
    .trim();
}

/** Every `&` that doesn't start an entity, which makes XML invalid but which lenient parsers accept. */
export function bareAmpersands(xml: string): string[] {
  return xml.match(/&(?!(?:amp|lt|gt|quot|apos|#\d+);)/g) ?? [];
}
