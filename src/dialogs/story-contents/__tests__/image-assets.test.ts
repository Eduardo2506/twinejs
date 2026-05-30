import {fakePassage, fakeStory} from '../../../test-util';
import {
	IMAGE_ASSET_TAG,
	byteSizeOfDataUrl,
	formatByteSize,
	imageAssetsOf,
	imageSnippetFor,
	isImageAssetPassage,
	readFileAsDataUrl,
	uniqueImageName
} from '../image-assets';

describe('isImageAssetPassage', () => {
	it('returns true when the passage carries the image-asset tag', () => {
		const passage = fakePassage();

		passage.tags = [IMAGE_ASSET_TAG];
		expect(isImageAssetPassage(passage)).toBe(true);
	});

	it('returns false when the passage does not carry the image-asset tag', () => {
		const passage = fakePassage();

		passage.tags = ['something-else'];
		expect(isImageAssetPassage(passage)).toBe(false);
	});
});

describe('imageAssetsOf', () => {
	it('returns only image-asset passages, sorted alphabetically by name', () => {
		const story = fakeStory(3);

		story.passages[0].name = 'zebra.png';
		story.passages[0].text = 'data:image/png;base64,ZEBRA';
		story.passages[0].tags = [IMAGE_ASSET_TAG];
		story.passages[1].name = 'apple.png';
		story.passages[1].text = 'data:image/png;base64,APPLE';
		story.passages[1].tags = [IMAGE_ASSET_TAG];
		story.passages[2].name = 'not-an-image';
		story.passages[2].text = 'plain text';
		story.passages[2].tags = [];

		const assets = imageAssetsOf(story);

		expect(assets).toEqual([
			{dataUrl: 'data:image/png;base64,APPLE', id: story.passages[1].id, name: 'apple.png'},
			{dataUrl: 'data:image/png;base64,ZEBRA', id: story.passages[0].id, name: 'zebra.png'}
		]);
	});

	it('returns an empty array when no image-asset passages exist', () => {
		expect(imageAssetsOf(fakeStory(2))).toEqual([]);
	});
});

describe('readFileAsDataUrl', () => {
	it('resolves with the data URL of the file', async () => {
		const file = new File(['hello'], 'hello.txt', {type: 'text/plain'});
		const result = await readFileAsDataUrl(file);

		expect(result.startsWith('data:text/plain')).toBe(true);
	});
});

describe('uniqueImageName', () => {
	it('returns the original name when no conflict exists', () => {
		const story = fakeStory(1);

		story.passages[0].name = 'something-else.png';
		expect(uniqueImageName(story, 'new-image.png')).toBe('new-image.png');
	});

	it('returns a deduplicated name when a passage already uses it', () => {
		const story = fakeStory(1);

		story.passages[0].name = 'image.png';
		expect(uniqueImageName(story, 'image.png')).not.toBe('image.png');
	});
});

describe('byteSizeOfDataUrl', () => {
	it('returns 0 for a value without a comma separator', () => {
		expect(byteSizeOfDataUrl('not-a-data-url')).toBe(0);
	});

	it('decodes the payload size from a base64 data URL', () => {
		// "hello" base64-encodes to "aGVsbG8=" (8 chars, 1 byte of padding => 5 bytes).
		expect(byteSizeOfDataUrl('data:text/plain;base64,aGVsbG8=')).toBe(5);
	});

	it('handles payloads with two bytes of padding', () => {
		// "hi" base64-encodes to "aGk=" (4 chars, 1 byte of padding => 2 bytes).
		expect(byteSizeOfDataUrl('data:text/plain;base64,aGk=')).toBe(2);
	});
});

describe('formatByteSize', () => {
	it('formats bytes under 1 KB with a B suffix', () => {
		expect(formatByteSize(512)).toBe('512 B');
	});

	it('formats values under 1 MB with a KB suffix', () => {
		expect(formatByteSize(2048)).toBe('2.0 KB');
	});

	it('formats values 1 MB or larger with a MB suffix', () => {
		expect(formatByteSize(3 * 1024 * 1024)).toBe('3.0 MB');
	});
});

describe('imageSnippetFor', () => {
	it('returns a Harlowe-compatible snippet for Harlowe story formats', () => {
		const snippet = imageSnippetFor('Harlowe', 'pic.png');

		expect(snippet).toContain('(print:');
		expect(snippet).toContain('"pic.png"');
	});

	it('returns a SugarCube-compatible snippet for SugarCube story formats', () => {
		expect(imageSnippetFor('SugarCube', 'pic.png')).toBe(
			`<img @src="Story.get('pic.png').text">`
		);
	});

	it('returns a Chapbook-compatible snippet for Chapbook story formats', () => {
		expect(imageSnippetFor('Chapbook', 'pic.png')).toBe(
			`<img src="{embed passage: 'pic.png'}">`
		);
	});

	it('returns a generic fallback for unknown story formats', () => {
		expect(imageSnippetFor('Unknown Format', 'pic.png')).toBe(
			`<img src="pic.png">`
		);
	});

	it('matches story formats case-insensitively', () => {
		expect(imageSnippetFor('harlowe', 'x.png')).toEqual(
			imageSnippetFor('Harlowe', 'x.png')
		);
	});
});
