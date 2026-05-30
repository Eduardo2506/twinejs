import {fakePassage, fakeStory} from '../../../test-util/fakes';
import {storyVariables} from '../getters';

describe('storyVariables', () => {
	it('returns variables found in passage text with usage counts', () => {
		const story = fakeStory();

		story.passages = [
			{...fakePassage(), text: 'Set $health to 10. $health is $health.'},
			{...fakePassage(), text: 'Use _temp and $health here.'}
		];

		const result = storyVariables(story);
		const byName = Object.fromEntries(result.map(({count, name}) => [name, count]));

		expect(byName).toEqual({$health: 4, _temp: 1});
	});

	it('detects both $ and _ prefixed variables', () => {
		const story = fakeStory();

		story.passages = [{...fakePassage(), text: '$global and _local'}];

		expect(storyVariables(story).map(({name}) => name).sort()).toEqual([
			'$global',
			'_local'
		]);
	});

	it('does not include trailing punctuation in variable names', () => {
		const story = fakeStory();

		story.passages = [{...fakePassage(), text: 'The end is $here.'}];

		expect(storyVariables(story)).toEqual([{count: 1, name: '$here'}]);
	});

	it('sorts variables that share a prefix by name', () => {
		const story = fakeStory();

		story.passages = [{...fakePassage(), text: '$zebra $apple $mango'}];

		expect(storyVariables(story).map(({name}) => name)).toEqual([
			'$apple',
			'$mango',
			'$zebra'
		]);
	});

	it('returns an empty array when no variables are present', () => {
		const story = fakeStory();

		story.passages = [{...fakePassage(), text: 'No variables here.'}];

		expect(storyVariables(story)).toEqual([]);
	});
});
