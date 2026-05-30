import {Passage, Story} from '../../store/stories';
import {unusedName} from '../../util/unused-name';

/**
 * Tag used to mark a passage as an image asset. Image-asset passages have the
 * file name as their passage name and a data: URL as their text. This piggybacks
 * on the existing passage storage so we don't need to change the story schema
 * or persistence layer.
 */
export const IMAGE_ASSET_TAG = '_image';

export interface ImageAsset {
	dataUrl: string;
	id: string;
	name: string;
}

export function isImageAssetPassage(passage: Passage) {
	return passage.tags.includes(IMAGE_ASSET_TAG);
}

export function imageAssetsOf(story: Story): ImageAsset[] {
	return story.passages
		.filter(isImageAssetPassage)
		.map(passage => ({
			dataUrl: passage.text,
			id: passage.id,
			name: passage.name
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Approximate decoded byte size of a data URL. base64 encodes 3 bytes as 4
 * characters, so payloadChars * 3/4 minus padding gives the original size.
 */
export function byteSizeOfDataUrl(dataUrl: string): number {
	const commaIndex = dataUrl.indexOf(',');

	if (commaIndex === -1) {
		return 0;
	}

	const payload = dataUrl.slice(commaIndex + 1);
	const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;

	return Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
}

export function formatByteSize(bytes: number): string {
	if (bytes < 1024) {
		return `${bytes} B`;
	}

	if (bytes < 1024 * 1024) {
		return `${(bytes / 1024).toFixed(1)} KB`;
	}

	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Reads a File as a data URL (base64). Used for embedding imported images in
 * the story.
 */
export function readFileAsDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();

		reader.onerror = () => reject(reader.error);
		reader.onload = () => resolve(reader.result as string);
		reader.readAsDataURL(file);
	});
}

/**
 * Picks a unique name for an imported image, deduplicating against names
 * already used by other passages in the story.
 */
export function uniqueImageName(story: Story, fileName: string) {
	const existingNames = story.passages.map(passage => passage.name);

	return unusedName(fileName, existingNames);
}

/**
 * Returns a snippet of story-format-specific code that, when pasted into a
 * passage, will render the image referenced by `name`. We detect the format
 * from its name (case-insensitive) so the snippet works without any extra
 * setup on the user's part.
 */
export function imageSnippetFor(storyFormat: string, name: string) {
	const format = storyFormat.toLowerCase();

	if (format.includes('harlowe')) {
		// In Harlowe, HTML attributes are NOT macro-interpolated -- `{...}` only
		// collapses whitespace, it doesn't substitute values. To inject a passage's
		// text into an attribute we have to print the whole <img> tag as a string
		// concatenation with (print:).
		// Harlowe's (passage:) datamap uses "source" (not "text") for the body.
		return `(print: '<img src="' + (passage: "${name}")'s source + '">')`;
	}

	if (format.includes('sugarcube')) {
		// SugarCube's @attr shorthand evaluates a JS expression and uses it as the
		// attribute value, which works perfectly with Story.get().text.
		return `<img @src="Story.get('${name}').text">`;
	}

	if (format.includes('chapbook')) {
		// Chapbook inserts inside attribute values work: {embed passage:} expands
		// the passage's text in place, and our data URL is a plain string.
		return `<img src="{embed passage: '${name}'}">`;
	}

	// Generic fallback: just reference the passage name. Author can adapt to
	// their format.
	return `<img src="${name}">`;
}
